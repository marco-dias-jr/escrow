import type { Contract } from '../entities/contract.entity.js';

export abstract class ContractRepository {
  abstract save(contract: Contract): Promise<void>;
  abstract findById(id: string): Promise<Contract | null>;
  abstract findAllByActor(actorId: string): Promise<Contract[]>;
  abstract findAll(): Promise<Contract[]>;
}
