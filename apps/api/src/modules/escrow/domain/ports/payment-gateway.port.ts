import type { Money } from '../value-objects/money.vo.js';

export interface ChargeResult {
  externalChargeId: string;
  chargedAt: Date;
}

export interface PayoutResult {
  externalPayoutId: string;
  paidAt: Date;
}

export abstract class ChargeProvider {
  abstract chargeEscrowDeposit(input: {
    contractId: string;
    milestoneId: string;
    clientId: string;
    amount: Money;
  }): Promise<ChargeResult>;
}

export abstract class PayoutProvider {
  abstract releasePayout(input: {
    contractId: string;
    milestoneId: string;
    recipientId: string;
    amount: Money;
  }): Promise<PayoutResult>;

  abstract refundDeposit(input: {
    contractId: string;
    milestoneId: string;
    clientId: string;
    amount: Money;
  }): Promise<PayoutResult>;
}
