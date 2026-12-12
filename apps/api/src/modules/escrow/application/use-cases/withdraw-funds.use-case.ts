import { Injectable } from '@nestjs/common';
import { UnauthorizedTransitionActorError } from '../../domain/errors/domain.error.js';
import { WithdrawGatewayPort } from '../../domain/ports/wallet-gateway.port.js';
import { WalletRepository } from '../../domain/repositories/wallet.repository.js';
import type { ActorRole } from '../../domain/state-machines/milestone-state-machine.js';
import { Money, type Currency } from '../../domain/value-objects/money.vo.js';

@Injectable()
export class WithdrawFundsUseCase {
  constructor(
    private readonly withdrawGateway: WithdrawGatewayPort,
    private readonly walletRepo: WalletRepository,
  ) {}

  async execute(input: {
    userId: string;
    role: ActorRole;
    amountInCents: number;
    currency: Currency;
    destinationKey: string;
  }) {
    if (input.role !== 'PROVIDER') {
      throw new UnauthorizedTransitionActorError(input.role, 'WITHDRAW_FUNDS');
    }

    const amount = Money.fromCents(input.amountInCents, input.currency);
    const newBalanceCents = await this.walletRepo.debit(
      input.userId,
      amount.amountInCents,
    );

    const result = await this.withdrawGateway.requestWithdrawal({
      userId: input.userId,
      amount,
      destinationKey: input.destinationKey,
    });

    return {
      ...result,
      amountInCents: amount.amountInCents,
      currency: amount.currency,
      walletBalanceCents: newBalanceCents,
    };
  }
}
