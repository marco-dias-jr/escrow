import { MilestoneNotFoundError } from '../errors/domain.error.js';
import type { ActorRole } from '../state-machines/milestone-state-machine.js';
import { Money, type Currency } from '../value-objects/money.vo.js';
import type { Milestone } from './milestone.entity.js';

export type ContractStatus = 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'DISPUTED' | 'CANCELLED';

export type FeePlan = 'STANDARD' | 'ENTERPRISE' | 'CUSTOM';

export interface GovernanceClauses {
  autoApproveAfterDays?: number;
  latePenaltyBasisPoints?: number;
  taxRetentionBasisPoints?: number;
}

export interface DomainEvent {
  type: string;
  occurredAt: Date;
  payload: Record<string, unknown>;
}

export interface ContractProps {
  id: string;
  title: string;
  clientId: string;
  providerId: string;
  currency: Currency;
  feePlan: FeePlan;
  status: ContractStatus;
  milestones: Milestone[];
  governance?: GovernanceClauses;
}

export class Contract {
  private _status: ContractStatus;
  private readonly _milestones: Milestone[];
  private _domainEvents: DomainEvent[] = [];

  readonly id: string;
  readonly title: string;
  readonly clientId: string;
  readonly providerId: string;
  readonly currency: Currency;
  readonly feePlan: FeePlan;
  readonly governance: GovernanceClauses;

  private constructor(props: ContractProps) {
    this.id = props.id;
    this.title = props.title;
    this.clientId = props.clientId;
    this.providerId = props.providerId;
    this.currency = props.currency;
    this.feePlan = props.feePlan;
    this._status = props.status;
    this._milestones = [...props.milestones];
    this.governance = props.governance ?? {};
  }

  static create(props: Omit<ContractProps, 'status'>): Contract {
    const contract = new Contract({
      ...props,
      status: 'DRAFT',
    });
    contract.recordEvent('CONTRACT_CREATED', {
      contractId: contract.id,
      clientId: contract.clientId,
      providerId: contract.providerId,
    });
    return contract;
  }

  static reconstitute(props: ContractProps): Contract {
    return new Contract(props);
  }

  get status(): ContractStatus {
    return this._status;
  }

  get milestones(): readonly Milestone[] {
    return this._milestones;
  }

  get totalAmount(): Money {
    return this._milestones.reduce(
      (sum, m) => sum.add(m.amount),
      Money.zero(this.currency),
    );
  }

  pullDomainEvents(): DomainEvent[] {
    const events = [...this._domainEvents];
    this._domainEvents = [];
    return events;
  }

  fundMilestone(milestoneId: string, role: ActorRole, now: Date = new Date()): void {
    const milestone = this.findMilestoneOrThrow(milestoneId);
    milestone.fund(role, now);
    if (this._status === 'DRAFT') {
      this._status = 'ACTIVE';
    }
    this.recordEvent('MILESTONE_FUNDED', { contractId: this.id, milestoneId }, now);
  }

  startMilestone(milestoneId: string, role: ActorRole): void {
    const milestone = this.findMilestoneOrThrow(milestoneId);
    milestone.start(role);
    this.recordEvent('MILESTONE_STARTED', { contractId: this.id, milestoneId });
  }

  submitMilestone(
    milestoneId: string,
    role: ActorRole,
    deliverable: { url?: string | null; notes?: string | null },
    now: Date = new Date(),
  ): void {
    const milestone = this.findMilestoneOrThrow(milestoneId);
    milestone.submitDeliverable(role, deliverable, now);
    this.recordEvent('MILESTONE_SUBMITTED', { contractId: this.id, milestoneId }, now);
  }

  approveMilestone(milestoneId: string, role: ActorRole, now: Date = new Date()): void {
    const milestone = this.findMilestoneOrThrow(milestoneId);
    milestone.approve(role, now);
    this.syncCompletionStatus();
    this.recordEvent('MILESTONE_APPROVED', { contractId: this.id, milestoneId }, now);
  }

  openMilestoneDispute(milestoneId: string, role: ActorRole): void {
    const milestone = this.findMilestoneOrThrow(milestoneId);
    milestone.openDispute(role);
    this._status = 'DISPUTED';
    this.recordEvent('DISPUTE_OPENED', { contractId: this.id, milestoneId });
  }

  resolveMilestoneDispute(
    milestoneId: string,
    action: 'RESOLVE_RELEASE' | 'RESOLVE_REFUND' | 'RESOLVE_SPLIT',
    role: ActorRole,
    now: Date = new Date(),
  ): void {
    const milestone = this.findMilestoneOrThrow(milestoneId);
    milestone.resolve(action, role, now);
    this.syncCompletionStatus();
    this.recordEvent('DISPUTE_RESOLVED', { contractId: this.id, milestoneId, action }, now);
  }

  private findMilestoneOrThrow(milestoneId: string): Milestone {
    const milestone = this._milestones.find((m) => m.id === milestoneId);
    if (!milestone) {
      throw new MilestoneNotFoundError(milestoneId);
    }
    return milestone;
  }

  private syncCompletionStatus(): void {
    if (this._milestones.length > 0 && this._milestones.every((m) => m.isSettled())) {
      this._status = 'COMPLETED';
      return;
    }
    const hasDispute = this._milestones.some((m) => m.status === 'IN_DISPUTE');
    this._status = hasDispute ? 'DISPUTED' : 'ACTIVE';
  }

  private recordEvent(
    type: string,
    payload: Record<string, unknown>,
    occurredAt: Date = new Date(),
  ): void {
    this._domainEvents.push({ type, occurredAt, payload });
  }
}
