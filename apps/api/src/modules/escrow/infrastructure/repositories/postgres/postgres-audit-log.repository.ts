import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../../infrastructure/database/prisma.service.js';
import {
  AuditLogRepository,
  type AuditLogRecord,
} from '../../../domain/repositories/audit-log.repository.js';

@Injectable()
export class PostgresAuditLogRepository extends AuditLogRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async append(log: AuditLogRecord): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        id: log.id,
        contractId: log.contractId,
        actorId: log.actorId,
        commandName: log.commandName,
        payload: log.payload as Prisma.InputJsonValue,
        createdAt: log.createdAt,
      },
    });
  }

  async findByContractId(contractId: string): Promise<AuditLogRecord[]> {
    const rows = await this.prisma.auditLog.findMany({
      where: { contractId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      ...r,
      payload: r.payload as Record<string, unknown>,
    }));
  }
}
