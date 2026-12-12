import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../infrastructure/database/prisma.service.js';
import {
  LedgerRepository,
  type LedgerEntryRecord,
  type LedgerEntryType,
} from '../../../domain/repositories/ledger.repository.js';
import type { Currency } from '../../../domain/value-objects/money.vo.js';

@Injectable()
export class PostgresLedgerRepository extends LedgerRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async append(entry: LedgerEntryRecord): Promise<void> {
    await this.prisma.ledgerEntry.create({
      data: {
        id: entry.id,
        contractId: entry.contractId,
        milestoneId: entry.milestoneId,
        type: entry.type,
        amountInCents: entry.amountInCents,
        currency: entry.currency,
        referenceId: entry.referenceId,
        createdAt: entry.createdAt,
      },
    });
  }

  async findByContractId(contractId: string): Promise<LedgerEntryRecord[]> {
    const rows = await this.prisma.ledgerEntry.findMany({
      where: { contractId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({
      ...r,
      type: r.type as LedgerEntryType,
      currency: r.currency as Currency,
    }));
  }

  async findAll(): Promise<LedgerEntryRecord[]> {
    const rows = await this.prisma.ledgerEntry.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      ...r,
      type: r.type as LedgerEntryType,
      currency: r.currency as Currency,
    }));
  }
}
