import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AuditLogRepository } from '../../domain/repositories/audit-log.repository.js';

export interface AuditableCommandInput {
  contractId: string;
  actorId: string;
  [key: string]: unknown;
}

export interface EscrowCommand<TInput extends AuditableCommandInput, TOutput> {
  readonly commandName: string;
  execute(input: TInput): Promise<TOutput>;
}

@Injectable()
export class CommandBus {
  constructor(private readonly auditLogRepo: AuditLogRepository) {}

  async dispatch<TInput extends AuditableCommandInput, TOutput>(
    command: EscrowCommand<TInput, TOutput>,
    input: TInput,
  ): Promise<TOutput> {
    const result = await command.execute(input);

    await this.auditLogRepo.append({
      id: randomUUID(),
      contractId: input.contractId,
      actorId: input.actorId,
      commandName: command.commandName,
      payload: input,
      createdAt: new Date(),
    });

    return result;
  }
}
