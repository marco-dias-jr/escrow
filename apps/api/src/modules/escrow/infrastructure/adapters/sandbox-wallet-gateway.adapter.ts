import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  DepositGatewayPort,
  WithdrawGatewayPort,
  type DepositIntentResult,
  type WithdrawResult,
} from '../../domain/ports/wallet-gateway.port.js';
import type { Money } from '../../domain/value-objects/money.vo.js';

/**
 * Fake Sandbox Adapter for external payment intermediaries (e.g. Stripe / Asaas / MercadoPago).
 * Replace this adapter in EscrowModule when integrating a real provider.
 */
@Injectable()
export class SandboxDepositGatewayAdapter extends DepositGatewayPort {
  async createDepositIntent(input: {
    userId: string;
    amount: Money;
    referenceId: string;
  }): Promise<DepositIntentResult> {
    const id = `sbx_dep_${randomUUID().slice(0, 8)}`;
    return {
      externalDepositId: id,
      checkoutUrl: `https://sandbox.payments.example/checkout/${id}?ref=${input.referenceId}`,
      status: 'CONFIRMED',
    };
  }
}

@Injectable()
export class SandboxWithdrawGatewayAdapter extends WithdrawGatewayPort {
  async requestWithdrawal(_input: {
    userId: string;
    amount: Money;
    destinationKey: string;
  }): Promise<WithdrawResult> {
    return {
      externalWithdrawId: `sbx_wd_${randomUUID().slice(0, 8)}`,
      status: 'PROCESSING',
      processedAt: new Date(),
    };
  }
}
