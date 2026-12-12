import { randomUUID } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { UnauthorizedTransitionActorError } from '../../domain/errors/domain.error.js';
import { ChargeProvider } from '../../domain/ports/payment-gateway.port.js';
import { ContractRepository } from '../../domain/repositories/contract.repository.js';
import { LedgerRepository } from '../../domain/repositories/ledger.repository.js';
import { WalletRepository } from '../../domain/repositories/wallet.repository.js';
import type {
  AuditableCommandInput,
  EscrowCommand,
} from '../commands/escrow-command.js';

export interface FundMilestoneInput extends AuditableCommandInput {
  milestoneId: string;
}

@Injectable()
export class FundMilestoneUseCase
  implements EscrowCommand<FundMilestoneInput, { externalChargeId: string }>
{
  readonly commandName = 'FUND_MILESTONE';

  constructor(
    private readonly contractRepo: ContractRepository,
    private readonly ledgerRepo: LedgerRepository,
    private readonly walletRepo: WalletRepository,
    private readonly chargeProvider: ChargeProvider,
  ) {}

  async execute(input: FundMilestoneInput): Promise<{ externalChargeId: string }> {
    const contract = await this.contractRepo.findById(input.contractId);
    if (!contract) {
      throw new NotFoundException(`Contract "${input.contractId}" not found`);
    }
    if (input.actorId !== contract.clientId) {
      throw new UnauthorizedTransitionActorError('PROVIDER', 'FUND');
    }

    const milestone = contract.milestones.find((m) => m.id === input.milestoneId);
    if (!milestone) {
      throw new NotFoundException(`Milestone "${input.milestoneId}" not found`);
    }

    await this.walletRepo.debit(contract.clientId, milestone.amount.amountInCents);

    const charge = await this.chargeProvider.chargeEscrowDeposit({
      contractId: contract.id,
      milestoneId: milestone.id,
      clientId: contract.clientId,
      amount: milestone.amount,
    });

    contract.fundMilestone(milestone.id, 'CLIENT', charge.chargedAt);
    await this.contractRepo.save(contract);

    await this.ledgerRepo.append({
      id: randomUUID(),
      contractId: contract.id,
      milestoneId: milestone.id,
      type: 'DEPOSIT',
      amountInCents: milestone.amount.amountInCents,
      currency: milestone.amount.currency,
      referenceId: charge.externalChargeId,
      createdAt: charge.chargedAt,
    });

    return { externalChargeId: charge.externalChargeId };
  }
}
