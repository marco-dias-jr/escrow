import { DeliverableRequiredError } from '../errors/domain.error.js';
import {
  MilestoneStateMachine,
  type ActorRole,
  type MilestoneAction,
  type MilestoneStatus,
} from '../state-machines/milestone-state-machine.js';
import type { Money } from '../value-objects/money.vo.js';

export interface MilestoneProps {
  id: string;
  contractId: string;
  title: string;
  sequence: number;
  amount: Money;
  dueDate: Date;
  status: MilestoneStatus;
  deliverableUrl?: string | null;
  deliverableNotes?: string | null;
  fundedAt?: Date | null;
  submittedAt?: Date | null;
  settledAt?: Date | null;
}

const SETTLED_STATUSES: ReadonlySet<MilestoneStatus> = new Set([
  'APPROVED',
  'RESOLVED_RELEASE',
  'RESOLVED_REFUND',
  'RESOLVED_SPLIT',
]);

export class Milestone {
  private _status: MilestoneStatus;
  private _deliverableUrl: string | null;
  private _deliverableNotes: string | null;
  private _fundedAt: Date | null;
  private _submittedAt: Date | null;
  private _settledAt: Date | null;

  readonly id: string;
  readonly contractId: string;
  readonly title: string;
  readonly sequence: number;
  readonly amount: Money;
  readonly dueDate: Date;

  private constructor(props: MilestoneProps) {
    this.id = props.id;
    this.contractId = props.contractId;
    this.title = props.title;
    this.sequence = props.sequence;
    this.amount = props.amount;
    this.dueDate = props.dueDate;
    this._status = props.status;
    this._deliverableUrl = props.deliverableUrl ?? null;
    this._deliverableNotes = props.deliverableNotes ?? null;
    this._fundedAt = props.fundedAt ?? null;
    this._submittedAt = props.submittedAt ?? null;
    this._settledAt = props.settledAt ?? null;
  }

  static create(
    props: Omit<
      MilestoneProps,
      'status' | 'deliverableUrl' | 'deliverableNotes' | 'fundedAt' | 'submittedAt' | 'settledAt'
    >,
  ): Milestone {
    return new Milestone({
      ...props,
      status: 'DRAFT',
    });
  }

  static reconstitute(props: MilestoneProps): Milestone {
    return new Milestone(props);
  }

  get status(): MilestoneStatus {
    return this._status;
  }

  get deliverableUrl(): string | null {
    return this._deliverableUrl;
  }

  get deliverableNotes(): string | null {
    return this._deliverableNotes;
  }

  get fundedAt(): Date | null {
    return this._fundedAt;
  }

  get submittedAt(): Date | null {
    return this._submittedAt;
  }

  get settledAt(): Date | null {
    return this._settledAt;
  }

  isSettled(): boolean {
    return SETTLED_STATUSES.has(this._status);
  }

  canPerform(action: MilestoneAction, role: ActorRole): boolean {
    return MilestoneStateMachine.canTransition(this._status, action, role);
  }

  fund(role: ActorRole, now: Date = new Date()): void {
    this._status = MilestoneStateMachine.transition(this._status, 'FUND', role);
    this._fundedAt = now;
  }

  start(role: ActorRole): void {
    this._status = MilestoneStateMachine.transition(this._status, 'START', role);
  }

  submitDeliverable(
    role: ActorRole,
    deliverable: { url?: string | null; notes?: string | null },
    now: Date = new Date(),
  ): void {
    const hasUrl = Boolean(deliverable.url?.trim());
    const hasNotes = Boolean(deliverable.notes?.trim());
    if (!hasUrl && !hasNotes) {
      throw new DeliverableRequiredError();
    }
    this._status = MilestoneStateMachine.transition(this._status, 'SUBMIT', role);
    this._deliverableUrl = deliverable.url?.trim() ?? null;
    this._deliverableNotes = deliverable.notes?.trim() ?? null;
    this._submittedAt = now;
  }

  approve(role: ActorRole, now: Date = new Date()): void {
    this._status = MilestoneStateMachine.transition(this._status, 'APPROVE', role);
    this._settledAt = now;
  }

  openDispute(role: ActorRole): void {
    this._status = MilestoneStateMachine.transition(this._status, 'OPEN_DISPUTE', role);
  }

  resolve(
    action: 'RESOLVE_RELEASE' | 'RESOLVE_REFUND' | 'RESOLVE_SPLIT',
    role: ActorRole,
    now: Date = new Date(),
  ): void {
    this._status = MilestoneStateMachine.transition(this._status, action, role);
    this._settledAt = now;
  }
}
