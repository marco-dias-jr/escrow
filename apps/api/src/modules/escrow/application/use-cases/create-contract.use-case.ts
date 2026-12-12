import { Injectable } from '@nestjs/common';
import type { Contract, FeePlan, GovernanceClauses } from '../../domain/entities/contract.entity.js';
import { InvalidContractError } from '../../domain/errors/domain.error.js';
import {
  ContractFactory,
  type CreateContractMilestoneInput,
} from '../../domain/factories/contract.factory.js';
import { ContractRepository } from '../../domain/repositories/contract.repository.js';
import { UserRepository } from '../../domain/repositories/user.repository.js';
import type { Currency } from '../../domain/value-objects/money.vo.js';

export interface CreateContractUseCaseInput {
  title: string;
  clientId: string;
  providerEmail: string;
  currency: Currency;
  feePlan: FeePlan;
  milestones: CreateContractMilestoneInput[];
  governance?: GovernanceClauses;
}

@Injectable()
export class CreateContractUseCase {
  constructor(
    private readonly contractRepo: ContractRepository,
    private readonly userRepo: UserRepository,
  ) {}

  async execute(input: CreateContractUseCaseInput): Promise<Contract> {
    const provider = await this.userRepo.findByEmail(input.providerEmail);
    if (!provider || provider.role !== 'PROVIDER') {
      throw new InvalidContractError(
        `Provider with email "${input.providerEmail}" not found`,
      );
    }

    const contract = ContractFactory.create({
      title: input.title,
      clientId: input.clientId,
      providerId: provider.id,
      currency: input.currency,
      feePlan: input.feePlan,
      milestones: input.milestones,
      governance: input.governance,
    });
    await this.contractRepo.save(contract);
    return contract;
  }
}
