import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  ChargeProvider,
  PayoutProvider,
  type ChargeResult,
  type PayoutResult,
} from '../../domain/ports/payment-gateway.port.js';
import type { Money } from '../../domain/value-objects/money.vo.js';

@Injectable()
export class MockChargeProvider extends ChargeProvider {
  async chargeEscrowDeposit(_input: {
    contractId: string;
    milestoneId: string;
    clientId: string;
    amount: Money;
  }): Promise<ChargeResult> {
    return {
      externalChargeId: `chg_${randomUUID().slice(0, 8)}`,
      chargedAt: new Date(),
    };
  }
}

@Injectable()
export class MockPayoutProvider extends PayoutProvider {
  async releasePayout(_input: {
    contractId: string;
    milestoneId: string;
    recipientId: string;
    amount: Money;
  }): Promise<PayoutResult> {
    return {
      externalPayoutId: `pay_${randomUUID().slice(0, 8)}`,
      paidAt: new Date(),
    };
  }

  async refundDeposit(_input: {
    contractId: string;
    milestoneId: string;
    clientId: string;
    amount: Money;
  }): Promise<PayoutResult> {
    return {
      externalPayoutId: `ref_${randomUUID().slice(0, 8)}`,
      paidAt: new Date(),
    };
  }
}
