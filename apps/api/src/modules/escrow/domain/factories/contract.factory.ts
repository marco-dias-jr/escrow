import { randomUUID } from 'node:crypto';
import {
  Contract,
  type FeePlan,
  type GovernanceClauses,
} from '../entities/contract.entity.js';
import { Milestone } from '../entities/milestone.entity.js';
import {
  CurrencyMismatchError,
  InvalidContractError,
} from '../errors/domain.error.js';
import { Money, type Currency } from '../value-objects/money.vo.js';

export interface CreateContractMilestoneInput {
  title: string;
  amountInCents: number;
  dueDate: Date;
}

export interface CreateContractInput {
  id?: string;
  title: string;
  clientId: string;
  providerId: string;
  currency: Currency;
  feePlan: FeePlan;
  milestones: CreateContractMilestoneInput[];
  governance?: GovernanceClauses;
}

export class ContractFactory {
  static create(input: CreateContractInput): Contract {
    if (input.clientId === input.providerId) {
      throw new InvalidContractError('Client and provider must be different');
    }
    if (input.milestones.length === 0) {
      throw new InvalidContractError('Contract must have at least one milestone');
    }

    const contractId = input.id ?? randomUUID();

    const milestones = input.milestones.map((m, idx) => {
      const amount = Money.fromCents(m.amountInCents, input.currency);
      if (amount.isZero()) {
        throw new InvalidContractError(
          `Milestone "${m.title}" amount must be greater than zero`,
        );
      }
      if (amount.currency !== input.currency) {
        throw new CurrencyMismatchError(input.currency, amount.currency);
      }
      return Milestone.create({
        id: randomUUID(),
        contractId,
        title: m.title,
        sequence: idx + 1,
        amount,
        dueDate: m.dueDate,
      });
    });

    return Contract.create({
      id: contractId,
      title: input.title,
      clientId: input.clientId,
      providerId: input.providerId,
      currency: input.currency,
      feePlan: input.feePlan,
      milestones,
      governance: input.governance,
    });
  }
}
