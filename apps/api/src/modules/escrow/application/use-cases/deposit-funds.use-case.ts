import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { UnauthorizedTransitionActorError } from '../../domain/errors/domain.error.js';
import { DepositGatewayPort } from '../../domain/ports/wallet-gateway.port.js';
import { WalletRepository } from '../../domain/repositories/wallet.repository.js';
import type { ActorRole } from '../../domain/state-machines/milestone-state-machine.js';
import { Money, type Currency } from '../../domain/value-objects/money.vo.js';

@Injectable()
export class DepositFundsUseCase {
  constructor(
    private readonly depositGateway: DepositGatewayPort,
    private readonly walletRepo: WalletRepository,
  ) {}

  async execute(input: {
    userId: string;
    role: ActorRole;
    amountInCents: number;
    currency: Currency;
  }) {
    if (input.role !== 'CLIENT') {
      throw new UnauthorizedTransitionActorError(input.role, 'DEPOSIT_FUNDS');
    }

    const amount = Money.fromCents(input.amountInCents, input.currency);
    const referenceId = randomUUID();

    const intent = await this.depositGateway.createDepositIntent({
      userId: input.userId,
      amount,
      referenceId,
    });

    const newBalanceCents = await this.walletRepo.credit(
      input.userId,
      amount.amountInCents,
    );

    return {
      ...intent,
      amountInCents: amount.amountInCents,
      currency: amount.currency,
      walletBalanceCents: newBalanceCents,
    };
  }
}
