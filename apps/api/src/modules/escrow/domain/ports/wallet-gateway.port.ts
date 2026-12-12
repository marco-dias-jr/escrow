import type { Money } from '../value-objects/money.vo.js';

export interface DepositIntentResult {
  externalDepositId: string;
  checkoutUrl: string;
  status: 'PENDING' | 'CONFIRMED';
}

export interface WithdrawResult {
  externalWithdrawId: string;
  status: 'PROCESSING' | 'SETTLED';
  processedAt: Date;
}

export abstract class DepositGatewayPort {
  abstract createDepositIntent(input: {
    userId: string;
    amount: Money;
    referenceId: string;
  }): Promise<DepositIntentResult>;
}

export abstract class WithdrawGatewayPort {
  abstract requestWithdrawal(input: {
    userId: string;
    amount: Money;
    destinationKey: string;
  }): Promise<WithdrawResult>;
}
