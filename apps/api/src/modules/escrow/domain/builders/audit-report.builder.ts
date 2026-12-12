import type { Contract } from '../entities/contract.entity.js';
import type { Dispute } from '../entities/dispute.entity.js';
import { Money } from '../value-objects/money.vo.js';

export interface AuditReport {
  readonly contractId: string;
  readonly contractTitle: string;
  readonly totalContracted: Money;
  readonly totalDeposited: Money;
  readonly totalReleased: Money;
  readonly totalFeesRetained: Money;
  readonly currentEscrowBalance: Money;
  readonly disputeCount: number;
  readonly generatedAt: Date;
}

export class AuditReportBuilder {
  private contract!: Contract;
  private depositedCents = 0;
  private releasedCents = 0;
  private feesRetainedCents = 0;
  private disputes: Dispute[] = [];

  forContract(contract: Contract): this {
    this.contract = contract;
    return this;
  }

  withFinancialTotals(totals: {
    depositedCents: number;
    releasedCents: number;
    feesRetainedCents: number;
  }): this {
    this.depositedCents = totals.depositedCents;
    this.releasedCents = totals.releasedCents;
    this.feesRetainedCents = totals.feesRetainedCents;
    return this;
  }

  withDisputes(disputes: Dispute[]): this {
    this.disputes = [...disputes];
    return this;
  }

  build(now: Date = new Date()): AuditReport {
    const currency = this.contract.currency;
    const totalDeposited = Money.fromCents(this.depositedCents, currency);
    const totalReleased = Money.fromCents(this.releasedCents, currency);
    const totalFeesRetained = Money.fromCents(this.feesRetainedCents, currency);
    const currentEscrowBalance = totalDeposited
      .subtract(totalReleased)
      .subtract(totalFeesRetained);

    return {
      contractId: this.contract.id,
      contractTitle: this.contract.title,
      totalContracted: this.contract.totalAmount,
      totalDeposited,
      totalReleased,
      totalFeesRetained,
      currentEscrowBalance,
      disputeCount: this.disputes.length,
      generatedAt: now,
    };
  }
}
