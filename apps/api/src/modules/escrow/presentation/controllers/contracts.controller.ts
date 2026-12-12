import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../../../auth/jwt-auth.guard.js';
import { CommandBus } from '../../application/commands/escrow-command.js';
import { MilestoneReleaseFacade } from '../../application/facades/milestone-release.facade.js';
import { CreateContractUseCase } from '../../application/use-cases/create-contract.use-case.js';
import { FundMilestoneUseCase } from '../../application/use-cases/fund-milestone.use-case.js';
import { OpenDisputeUseCase } from '../../application/use-cases/open-dispute.use-case.js';
import { StartMilestoneUseCase } from '../../application/use-cases/start-milestone.use-case.js';
import { SubmitMilestoneUseCase } from '../../application/use-cases/submit-milestone.use-case.js';
import { AuditReportBuilder } from '../../domain/builders/audit-report.builder.js';
import { AuditLogRepository } from '../../domain/repositories/audit-log.repository.js';
import { ContractRepository } from '../../domain/repositories/contract.repository.js';
import { DisputeRepository } from '../../domain/repositories/dispute.repository.js';
import { LedgerRepository } from '../../domain/repositories/ledger.repository.js';
import { RedisEventBusService } from '../../infrastructure/events/redis-event-bus.service.js';

const createContractSchema = z.object({
  title: z.string().min(3),
  providerEmail: z.email(),
  currency: z.enum(['BRL', 'USD']).default('BRL'),
  feePlan: z.enum(['STANDARD', 'ENTERPRISE', 'CUSTOM']).default('STANDARD'),
  governance: z
    .object({
      autoApproveAfterDays: z.number().int().positive().optional(),
      latePenaltyBasisPoints: z.number().int().min(0).max(10000).optional(),
      taxRetentionBasisPoints: z.number().int().min(0).max(10000).optional(),
    })
    .optional(),
  milestones: z
    .array(
      z.object({
        title: z.string().min(1),
        amountInCents: z.number().int().positive(),
        dueDate: z.coerce.date(),
      }),
    )
    .min(1),
});

const submitMilestoneSchema = z.object({
  deliverableUrl: z.url().optional(),
  deliverableNotes: z.string().optional(),
});

const openDisputeSchema = z.object({
  reason: z.string().min(5),
  evidenceUrls: z.array(z.url()).optional(),
});

@ApiTags('Contracts')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller('contracts')
export class ContractsController {
  constructor(
    private readonly contractRepo: ContractRepository,
    private readonly disputeRepo: DisputeRepository,
    private readonly ledgerRepo: LedgerRepository,
    private readonly auditLogRepo: AuditLogRepository,
    private readonly eventBus: RedisEventBusService,
    private readonly commandBus: CommandBus,
    private readonly createContract: CreateContractUseCase,
    private readonly fundMilestone: FundMilestoneUseCase,
    private readonly startMilestone: StartMilestoneUseCase,
    private readonly submitMilestone: SubmitMilestoneUseCase,
    private readonly openDispute: OpenDisputeUseCase,
    private readonly releaseFacade: MilestoneReleaseFacade,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new B2B escrow contract with milestones' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title', 'providerEmail', 'milestones'],
      properties: {
        title: { type: 'string', example: 'SaaS ERP Development Q4' },
        providerEmail: { type: 'string', example: 'provider@escrow.com' },
        currency: { type: 'string', enum: ['BRL', 'USD'], example: 'BRL' },
        feePlan: { type: 'string', enum: ['STANDARD', 'ENTERPRISE', 'CUSTOM'], example: 'STANDARD' },
        milestones: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string', example: 'Phase 1 — Architecture' },
              amountInCents: { type: 'number', example: 250000 },
              dueDate: { type: 'string', format: 'date', example: '2026-12-31' },
            },
          },
        },
      },
    },
  })
  async create(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = createContractSchema.parse(body);
    const contract = await this.createContract.execute({
      ...parsed,
      clientId: req.user.sub,
    });
    await this.eventBus.publish({
      type: 'CONTRACT_CREATED',
      contractId: contract.id,
    });
    return {
      id: contract.id,
      title: contract.title,
      clientId: contract.clientId,
      providerId: contract.providerId,
      feePlan: contract.feePlan,
      status: contract.status,
      totalAmountCents: contract.totalAmount.amountInCents,
      currency: contract.currency,
      milestones: contract.milestones.map((m) => ({
        id: m.id,
        title: m.title,
        sequence: m.sequence,
        status: m.status,
        amountInCents: m.amount.amountInCents,
        dueDate: m.dueDate,
      })),
    };
  }

  @Get()
  @ApiOperation({ summary: 'List contracts for the authenticated actor (all for MEDIATOR)' })
  async list(@Req() req: AuthenticatedRequest) {
    const contracts =
      req.user.role === 'MEDIATOR'
        ? await this.contractRepo.findAll()
        : await this.contractRepo.findAllByActor(req.user.sub);

    return contracts.map((c) => ({
      id: c.id,
      title: c.title,
      clientId: c.clientId,
      providerId: c.providerId,
      feePlan: c.feePlan,
      status: c.status,
      totalAmountCents: c.totalAmount.amountInCents,
      currency: c.currency,
      milestonesCount: c.milestones.length,
    }));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get contract details by ID' })
  async getById(@Param('id') id: string) {
    const contract = await this.contractRepo.findById(id);
    if (!contract) {
      throw new NotFoundException(`Contract "${id}" not found`);
    }
    const disputes = await this.disputeRepo.findByContractId(id);

    return {
      id: contract.id,
      title: contract.title,
      clientId: contract.clientId,
      providerId: contract.providerId,
      feePlan: contract.feePlan,
      status: contract.status,
      governance: contract.governance,
      totalAmountCents: contract.totalAmount.amountInCents,
      currency: contract.currency,
      milestones: contract.milestones.map((m) => ({
        id: m.id,
        title: m.title,
        sequence: m.sequence,
        status: m.status,
        amountInCents: m.amount.amountInCents,
        dueDate: m.dueDate,
        deliverableUrl: m.deliverableUrl,
        deliverableNotes: m.deliverableNotes,
        fundedAt: m.fundedAt,
        submittedAt: m.submittedAt,
        settledAt: m.settledAt,
      })),
      disputes: disputes.map((d) => ({
        id: d.id,
        milestoneId: d.milestoneId,
        openedByActorId: d.openedByActorId,
        reason: d.reason,
        status: d.status,
        decision: d.decision
          ? {
              type: d.decision.type,
              providerPercent: d.decision.providerPercentage?.toPercent(),
              notes: d.decision.notes,
            }
          : null,
        resolvedAt: d.resolvedAt,
      })),
    };
  }

  @Get(':id/audit')
  @ApiOperation({ summary: 'Get full audit report, ledger entries, and command timeline' })
  async getAudit(@Param('id') id: string) {
    const contract = await this.contractRepo.findById(id);
    if (!contract) {
      throw new NotFoundException(`Contract "${id}" not found`);
    }
    const [ledger, auditLogs, disputes] = await Promise.all([
      this.ledgerRepo.findByContractId(id),
      this.auditLogRepo.findByContractId(id),
      this.disputeRepo.findByContractId(id),
    ]);

    const depositedCents = ledger
      .filter((e) => e.type === 'DEPOSIT')
      .reduce((s, e) => s + e.amountInCents, 0);
    const releasedCents = ledger
      .filter((e) => e.type === 'RELEASE' || e.type === 'SPLIT_PAYOUT' || e.type === 'REFUND')
      .reduce((s, e) => s + e.amountInCents, 0);
    const feesRetainedCents = ledger
      .filter((e) => e.type === 'PLATFORM_FEE')
      .reduce((s, e) => s + e.amountInCents, 0);

    const report = new AuditReportBuilder()
      .forContract(contract)
      .withFinancialTotals({ depositedCents, releasedCents, feesRetainedCents })
      .withDisputes(disputes)
      .build();

    return {
      report: {
        contractId: report.contractId,
        contractTitle: report.contractTitle,
        totalContractedCents: report.totalContracted.amountInCents,
        totalDepositedCents: report.totalDeposited.amountInCents,
        totalReleasedCents: report.totalReleased.amountInCents,
        totalFeesRetainedCents: report.totalFeesRetained.amountInCents,
        currentEscrowBalanceCents: report.currentEscrowBalance.amountInCents,
        currency: report.totalContracted.currency,
        disputeCount: report.disputeCount,
        generatedAt: report.generatedAt,
      },
      ledger,
      auditLogs,
    };
  }

  @Post(':id/milestones/:milestoneId/fund')
  @ApiOperation({ summary: 'Fund a milestone in escrow' })
  async fund(
    @Req() req: AuthenticatedRequest,
    @Param('id') contractId: string,
    @Param('milestoneId') milestoneId: string,
  ) {
    const res = await this.commandBus.dispatch(this.fundMilestone, {
      contractId,
      milestoneId,
      actorId: req.user.sub,
    });
    await this.eventBus.publish({
      type: 'MILESTONE_FUNDED',
      contractId,
      payload: { milestoneId },
    });
    return res;
  }

  @Post(':id/milestones/:milestoneId/start')
  @ApiOperation({ summary: 'Start work on a funded milestone' })
  async start(
    @Req() req: AuthenticatedRequest,
    @Param('id') contractId: string,
    @Param('milestoneId') milestoneId: string,
  ) {
    await this.commandBus.dispatch(this.startMilestone, {
      contractId,
      milestoneId,
      actorId: req.user.sub,
    });
    await this.eventBus.publish({
      type: 'MILESTONE_STARTED',
      contractId,
      payload: { milestoneId },
    });
    return { ok: true };
  }

  @Post(':id/milestones/:milestoneId/submit')
  @ApiOperation({ summary: 'Submit milestone deliverable' })
  async submit(
    @Req() req: AuthenticatedRequest,
    @Param('id') contractId: string,
    @Param('milestoneId') milestoneId: string,
    @Body() body: unknown,
  ) {
    const parsed = submitMilestoneSchema.parse(body);
    await this.commandBus.dispatch(this.submitMilestone, {
      contractId,
      milestoneId,
      actorId: req.user.sub,
      ...parsed,
    });
    await this.eventBus.publish({
      type: 'MILESTONE_SUBMITTED',
      contractId,
      payload: { milestoneId },
    });
    return { ok: true };
  }

  @Post(':id/milestones/:milestoneId/approve')
  @ApiOperation({ summary: 'Approve milestone and release escrow payout' })
  async approve(
    @Req() req: AuthenticatedRequest,
    @Param('id') contractId: string,
    @Param('milestoneId') milestoneId: string,
  ) {
    const res = await this.releaseFacade.approveAndRelease({
      contractId,
      milestoneId,
      actorId: req.user.sub,
    });
    await this.eventBus.publish({
      type: 'MILESTONE_APPROVED',
      contractId,
      payload: { milestoneId, ...res },
    });
    return res;
  }

  @Post(':id/milestones/:milestoneId/disputes')
  @ApiOperation({ summary: 'Open a dispute on a milestone' })
  async dispute(
    @Req() req: AuthenticatedRequest,
    @Param('id') contractId: string,
    @Param('milestoneId') milestoneId: string,
    @Body() body: unknown,
  ) {
    const parsed = openDisputeSchema.parse(body);
    const dispute = await this.commandBus.dispatch(this.openDispute, {
      contractId,
      milestoneId,
      actorId: req.user.sub,
      ...parsed,
    });
    await this.eventBus.publish({
      type: 'DISPUTE_OPENED',
      contractId,
      payload: { milestoneId, disputeId: dispute.id },
    });
    return { id: dispute.id, status: dispute.status };
  }
}
