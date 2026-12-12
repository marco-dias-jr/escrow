import { Injectable } from '@nestjs/common';
import type { Dispute as PrismaDispute } from '@prisma/client';
import { PrismaService } from '../../../../../infrastructure/database/prisma.service.js';
import {
  Dispute,
  type DisputeResolutionType,
} from '../../../domain/entities/dispute.entity.js';
import { DisputeRepository } from '../../../domain/repositories/dispute.repository.js';
import type { DisputeStatus } from '../../../domain/state-machines/dispute-state-machine.js';
import { Percentage } from '../../../domain/value-objects/percentage.vo.js';

@Injectable()
export class PostgresDisputeRepository extends DisputeRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async save(dispute: Dispute): Promise<void> {
    await this.prisma.dispute.upsert({
      where: { id: dispute.id },
      update: {
        status: dispute.status,
        resolutionType: dispute.decision?.type ?? null,
        providerPercentBps:
          dispute.decision?.providerPercentage?.basisPoints ?? null,
        resolutionNotes: dispute.decision?.notes ?? null,
        resolvedAt: dispute.resolvedAt,
      },
      create: {
        id: dispute.id,
        contractId: dispute.contractId,
        milestoneId: dispute.milestoneId,
        openedByActorId: dispute.openedByActorId,
        reason: dispute.reason,
        evidenceUrls: [...dispute.evidenceUrls],
        status: dispute.status,
        resolutionType: dispute.decision?.type ?? null,
        providerPercentBps:
          dispute.decision?.providerPercentage?.basisPoints ?? null,
        resolutionNotes: dispute.decision?.notes ?? null,
        resolvedAt: dispute.resolvedAt,
      },
    });
  }

  async findById(id: string): Promise<Dispute | null> {
    const row = await this.prisma.dispute.findUnique({ where: { id } });
    return row ? this.toDomain(row) : null;
  }

  async findByMilestoneId(milestoneId: string): Promise<Dispute | null> {
    const row = await this.prisma.dispute.findFirst({
      where: { milestoneId },
      orderBy: { createdAt: 'desc' },
    });
    return row ? this.toDomain(row) : null;
  }

  async findByContractId(contractId: string): Promise<Dispute[]> {
    const rows = await this.prisma.dispute.findMany({
      where: { contractId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  async findAll(): Promise<Dispute[]> {
    const rows = await this.prisma.dispute.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => this.toDomain(r));
  }

  private toDomain(row: PrismaDispute): Dispute {
    return Dispute.reconstitute({
      id: row.id,
      contractId: row.contractId,
      milestoneId: row.milestoneId,
      openedByActorId: row.openedByActorId,
      reason: row.reason,
      evidenceUrls: row.evidenceUrls ?? [],
      status: row.status as DisputeStatus,
      decision: row.resolutionType
        ? {
            type: row.resolutionType as DisputeResolutionType,
            providerPercentage:
              row.providerPercentBps !== null
                ? Percentage.fromBasisPoints(row.providerPercentBps)
                : undefined,
            notes: row.resolutionNotes ?? undefined,
          }
        : null,
      resolvedAt: row.resolvedAt,
    });
  }
}
