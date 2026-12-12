import {
  Contract,
  type ContractStatus,
  type FeePlan,
} from '../../domain/entities/contract.entity.js';
import { Milestone } from '../../domain/entities/milestone.entity.js';
import type { MilestoneStatus } from '../../domain/state-machines/milestone-state-machine.js';
import { Money, type Currency } from '../../domain/value-objects/money.vo.js';

export interface MilestoneRow {
  id: string;
  contractId: string;
  title: string;
  sequence: number;
  amountInCents: number;
  currency: string;
  dueDate: Date;
  status: string;
  deliverableUrl: string | null;
  deliverableNotes: string | null;
  fundedAt: Date | null;
  submittedAt: Date | null;
  settledAt: Date | null;
}

export interface ContractRow {
  id: string;
  title: string;
  clientId: string;
  providerId: string;
  currency: string;
  feePlan: string;
  status: string;
  autoApproveDays: number | null;
  latePenaltyBps: number | null;
  taxRetentionBps: number | null;
  milestones: MilestoneRow[];
}

export class ContractMapper {
  static toDomain(row: ContractRow): Contract {
    const milestones = row.milestones
      .slice()
      .sort((a, b) => a.sequence - b.sequence)
      .map((m) =>
        Milestone.reconstitute({
          id: m.id,
          contractId: m.contractId,
          title: m.title,
          sequence: m.sequence,
          amount: Money.fromCents(m.amountInCents, m.currency as Currency),
          dueDate: m.dueDate,
          status: m.status as MilestoneStatus,
          deliverableUrl: m.deliverableUrl,
          deliverableNotes: m.deliverableNotes,
          fundedAt: m.fundedAt,
          submittedAt: m.submittedAt,
          settledAt: m.settledAt,
        }),
      );

    return Contract.reconstitute({
      id: row.id,
      title: row.title,
      clientId: row.clientId,
      providerId: row.providerId,
      currency: row.currency as Currency,
      feePlan: row.feePlan as FeePlan,
      status: row.status as ContractStatus,
      milestones,
      governance: {
        autoApproveAfterDays: row.autoApproveDays ?? undefined,
        latePenaltyBasisPoints: row.latePenaltyBps ?? undefined,
        taxRetentionBasisPoints: row.taxRetentionBps ?? undefined,
      },
    });
  }
}
