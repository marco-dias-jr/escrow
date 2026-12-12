import { Injectable, NotFoundException } from '@nestjs/common';
import { UnauthorizedTransitionActorError } from '../../domain/errors/domain.error.js';
import { ContractRepository } from '../../domain/repositories/contract.repository.js';
import type {
  AuditableCommandInput,
  EscrowCommand,
} from '../commands/escrow-command.js';

export interface SubmitMilestoneInput extends AuditableCommandInput {
  milestoneId: string;
  deliverableUrl?: string;
  deliverableNotes?: string;
}

@Injectable()
export class SubmitMilestoneUseCase
  implements EscrowCommand<SubmitMilestoneInput, void>
{
  readonly commandName = 'SUBMIT_MILESTONE';

  constructor(private readonly contractRepo: ContractRepository) {}

  async execute(input: SubmitMilestoneInput): Promise<void> {
    const contract = await this.contractRepo.findById(input.contractId);
    if (!contract) {
      throw new NotFoundException(`Contract "${input.contractId}" not found`);
    }
    if (input.actorId !== contract.providerId) {
      throw new UnauthorizedTransitionActorError('CLIENT', 'SUBMIT');
    }

    contract.submitMilestone(input.milestoneId, 'PROVIDER', {
      url: input.deliverableUrl,
      notes: input.deliverableNotes,
    });
    await this.contractRepo.save(contract);
  }
}
