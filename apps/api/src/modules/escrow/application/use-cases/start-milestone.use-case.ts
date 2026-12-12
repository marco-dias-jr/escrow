import { Injectable, NotFoundException } from '@nestjs/common';
import { UnauthorizedTransitionActorError } from '../../domain/errors/domain.error.js';
import { ContractRepository } from '../../domain/repositories/contract.repository.js';
import type {
  AuditableCommandInput,
  EscrowCommand,
} from '../commands/escrow-command.js';

export interface StartMilestoneInput extends AuditableCommandInput {
  milestoneId: string;
}

@Injectable()
export class StartMilestoneUseCase
  implements EscrowCommand<StartMilestoneInput, void>
{
  readonly commandName = 'START_MILESTONE';

  constructor(private readonly contractRepo: ContractRepository) {}

  async execute(input: StartMilestoneInput): Promise<void> {
    const contract = await this.contractRepo.findById(input.contractId);
    if (!contract) {
      throw new NotFoundException(`Contract "${input.contractId}" not found`);
    }
    if (input.actorId !== contract.providerId) {
      throw new UnauthorizedTransitionActorError('CLIENT', 'START');
    }

    contract.startMilestone(input.milestoneId, 'PROVIDER');
    await this.contractRepo.save(contract);
  }
}
