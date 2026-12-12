import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../infrastructure/database/prisma.service.js';
import type { Contract } from '../../../domain/entities/contract.entity.js';
import { ContractRepository } from '../../../domain/repositories/contract.repository.js';
import { ContractMapper } from '../../mappers/contract.mapper.js';

@Injectable()
export class PostgresContractRepository extends ContractRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async save(contract: Contract): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.contract.upsert({
        where: { id: contract.id },
        update: {
          title: contract.title,
          status: contract.status,
          feePlan: contract.feePlan,
          autoApproveDays: contract.governance.autoApproveAfterDays ?? null,
          latePenaltyBps: contract.governance.latePenaltyBasisPoints ?? null,
          taxRetentionBps: contract.governance.taxRetentionBasisPoints ?? null,
        },
        create: {
          id: contract.id,
          title: contract.title,
          clientId: contract.clientId,
          providerId: contract.providerId,
          currency: contract.currency,
          feePlan: contract.feePlan,
          status: contract.status,
          autoApproveDays: contract.governance.autoApproveAfterDays ?? null,
          latePenaltyBps: contract.governance.latePenaltyBasisPoints ?? null,
          taxRetentionBps: contract.governance.taxRetentionBasisPoints ?? null,
        },
      });

      for (const m of contract.milestones) {
        await tx.milestone.upsert({
          where: { id: m.id },
          update: {
            status: m.status,
            deliverableUrl: m.deliverableUrl,
            deliverableNotes: m.deliverableNotes,
            fundedAt: m.fundedAt,
            submittedAt: m.submittedAt,
            settledAt: m.settledAt,
          },
          create: {
            id: m.id,
            contractId: m.contractId,
            title: m.title,
            sequence: m.sequence,
            amountInCents: m.amount.amountInCents,
            currency: m.amount.currency,
            dueDate: m.dueDate,
            status: m.status,
            deliverableUrl: m.deliverableUrl,
            deliverableNotes: m.deliverableNotes,
            fundedAt: m.fundedAt,
            submittedAt: m.submittedAt,
            settledAt: m.settledAt,
          },
        });
      }
    });
  }

  async findById(id: string): Promise<Contract | null> {
    const row = await this.prisma.contract.findUnique({
      where: { id },
      include: { milestones: { orderBy: { sequence: 'asc' } } },
    });
    return row ? ContractMapper.toDomain(row) : null;
  }

  async findAllByActor(actorId: string): Promise<Contract[]> {
    const rows = await this.prisma.contract.findMany({
      where: { OR: [{ clientId: actorId }, { providerId: actorId }] },
      include: { milestones: { orderBy: { sequence: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ContractMapper.toDomain(r));
  }

  async findAll(): Promise<Contract[]> {
    const rows = await this.prisma.contract.findMany({
      include: { milestones: { orderBy: { sequence: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ContractMapper.toDomain(r));
  }
}
