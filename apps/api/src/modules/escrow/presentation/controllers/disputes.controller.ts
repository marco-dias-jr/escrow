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
import { MilestoneReleaseFacade } from '../../application/facades/milestone-release.facade.js';
import { DisputeRepository } from '../../domain/repositories/dispute.repository.js';
import { Percentage } from '../../domain/value-objects/percentage.vo.js';
import { RedisEventBusService } from '../../infrastructure/events/redis-event-bus.service.js';

const resolveDisputeSchema = z.object({
  type: z.enum(['RELEASE', 'REFUND', 'SPLIT']),
  providerPercent: z.number().min(0).max(100).optional(),
  notes: z.string().optional(),
});

@ApiTags('Disputes')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller('disputes')
export class DisputesController {
  constructor(
    private readonly disputeRepo: DisputeRepository,
    private readonly releaseFacade: MilestoneReleaseFacade,
    private readonly eventBus: RedisEventBusService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all disputes' })
  async list() {
    const disputes = await this.disputeRepo.findAll();
    return disputes.map((d) => ({
      id: d.id,
      contractId: d.contractId,
      milestoneId: d.milestoneId,
      openedByActorId: d.openedByActorId,
      reason: d.reason,
      evidenceUrls: d.evidenceUrls,
      status: d.status,
      decision: d.decision
        ? {
            type: d.decision.type,
            providerPercent: d.decision.providerPercentage?.toPercent(),
            notes: d.decision.notes,
          }
        : null,
      resolvedAt: d.resolvedAt,
    }));
  }

  @Post(':id/start-mediation')
  @ApiOperation({ summary: 'Mediator starts reviewing an open dispute' })
  async startMediation(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    const dispute = await this.disputeRepo.findById(id);
    if (!dispute) {
      throw new NotFoundException(`Dispute "${id}" not found`);
    }
    dispute.startMediation(req.user.role);
    await this.disputeRepo.save(dispute);
    await this.eventBus.publish({
      type: 'DISPUTE_MEDIATION_STARTED',
      contractId: dispute.contractId,
      payload: { disputeId: dispute.id },
    });
    return { id: dispute.id, status: dispute.status };
  }

  @Post(':id/resolve')
  @ApiOperation({
    summary: 'Mediator resolves a dispute with release, refund, or split',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['type'],
      properties: {
        type: { type: 'string', enum: ['RELEASE', 'REFUND', 'SPLIT'], example: 'SPLIT' },
        providerPercent: { type: 'number', example: 60 },
        notes: { type: 'string', example: 'Partial settlement approved by mediator' },
      },
    },
  })
  async resolve(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = resolveDisputeSchema.parse(body);
    const dispute = await this.disputeRepo.findById(id);
    if (!dispute) {
      throw new NotFoundException(`Dispute "${id}" not found`);
    }

    await this.releaseFacade.resolveDisputeAndSettle({
      disputeId: id,
      actorId: req.user.sub,
      actorRole: req.user.role,
      decision: {
        type: parsed.type,
        providerPercentage:
          parsed.providerPercent !== undefined
            ? Percentage.fromPercent(parsed.providerPercent)
            : undefined,
        notes: parsed.notes,
      },
    });

    await this.eventBus.publish({
      type: 'DISPUTE_RESOLVED',
      contractId: dispute.contractId,
      payload: { disputeId: id, type: parsed.type },
    });

    return { ok: true, id, resolution: parsed.type };
  }
}
