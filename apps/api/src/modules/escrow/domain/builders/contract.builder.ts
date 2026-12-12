import type {
  Contract,
  FeePlan,
  GovernanceClauses,
} from '../entities/contract.entity.js';
import {
  ContractFactory,
  type CreateContractMilestoneInput,
} from '../factories/contract.factory.js';
import type { Currency } from '../value-objects/money.vo.js';

export class ContractBuilder {
  private title = '';
  private clientId = '';
  private providerId = '';
  private currency: Currency = 'BRL';
  private feePlan: FeePlan = 'STANDARD';
  private milestones: CreateContractMilestoneInput[] = [];
  private governance: GovernanceClauses = {};

  withTitle(title: string): this {
    this.title = title;
    return this;
  }

  withClient(clientId: string): this {
    this.clientId = clientId;
    return this;
  }

  withProvider(providerId: string): this {
    this.providerId = providerId;
    return this;
  }

  withCurrency(currency: Currency): this {
    this.currency = currency;
    return this;
  }

  withFeePlan(feePlan: FeePlan): this {
    this.feePlan = feePlan;
    return this;
  }

  withAutoApproveDays(days: number): this {
    this.governance.autoApproveAfterDays = days;
    return this;
  }

  withLatePenaltyBasisPoints(bps: number): this {
    this.governance.latePenaltyBasisPoints = bps;
    return this;
  }

  withTaxRetentionBasisPoints(bps: number): this {
    this.governance.taxRetentionBasisPoints = bps;
    return this;
  }

  addMilestone(title: string, amountInCents: number, dueDate: Date): this {
    this.milestones.push({ title, amountInCents, dueDate });
    return this;
  }

  build(): Contract {
    return ContractFactory.create({
      title: this.title,
      clientId: this.clientId,
      providerId: this.providerId,
      currency: this.currency,
      feePlan: this.feePlan,
      milestones: this.milestones,
      governance: this.governance,
    });
  }
}
