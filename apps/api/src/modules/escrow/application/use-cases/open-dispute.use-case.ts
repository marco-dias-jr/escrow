import { Injectable, NotFoundException } from '@nestjs/common';
import type { Dispute } from '../../domain/entities/dispute.entity.js';
import { DisputeFactory } from '../../domain/factories/dispute.factory.js';
import { ContractRepository } from '../../domain/repositories/contract.repository.js';
import { DisputeRepository } from '../../domain/repositories/dispute.repository.js';
import type {
  AuditableCommandInput,
  EscrowCommand,
} from '../commands/escrow-command.js';

export interface OpenDisputeInput extends AuditableCommandInput {
  milestoneId: string;
  reason: string;
  evidenceUrls?: string[];
}

@Injectable()
export class OpenDisputeUseCase
  implements EscrowCommand<OpenDisputeInput, Dispute>
{
  readonly commandName = 'OPEN_DISPUTE';

  constructor(
    private readonly contractRepo: ContractRepository,
    private readonly disputeRepo: DisputeRepository,
  ) {}

  async execute(input: OpenDisputeInput): Promise<Dispute> {
    const contract = await this.contractRepo.findById(input.contractId);
    if (!contract) {
      throw new NotFoundException(`Contract "${input.contractId}" not found`);
    }

    const dispute = DisputeFactory.open({
      contract,
      milestoneId: input.milestoneId,
      actorId: input.actorId,
      reason: input.reason,
      evidenceUrls: input.evidenceUrls,
    });

    await this.contractRepo.save(contract);
    await this.disputeRepo.save(dispute);
    return dispute;
  }
}
