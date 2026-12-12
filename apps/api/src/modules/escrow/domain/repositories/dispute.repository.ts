import type { Dispute } from '../entities/dispute.entity.js';

export abstract class DisputeRepository {
  abstract save(dispute: Dispute): Promise<void>;
  abstract findById(id: string): Promise<Dispute | null>;
  abstract findByMilestoneId(milestoneId: string): Promise<Dispute | null>;
  abstract findByContractId(contractId: string): Promise<Dispute[]>;
  abstract findAll(): Promise<Dispute[]>;
}
