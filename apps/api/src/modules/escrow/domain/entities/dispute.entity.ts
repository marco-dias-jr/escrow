import { InvalidDisputeResolutionError } from '../errors/domain.error.js';
import {
  DisputeStateMachine,
  type DisputeStatus,
} from '../state-machines/dispute-state-machine.js';
import type { ActorRole } from '../state-machines/milestone-state-machine.js';
import type { Percentage } from '../value-objects/percentage.vo.js';

export type DisputeResolutionType = 'RELEASE' | 'REFUND' | 'SPLIT';

export interface DisputeDecision {
  type: DisputeResolutionType;
  providerPercentage?: Percentage;
  notes?: string;
}

export interface DisputeProps {
  id: string;
  contractId: string;
  milestoneId: string;
  openedByActorId: string;
  reason: string;
  evidenceUrls: string[];
  status: DisputeStatus;
  decision?: DisputeDecision | null;
  resolvedAt?: Date | null;
}

export class Dispute {
  private _status: DisputeStatus;
  private _decision: DisputeDecision | null;
  private _resolvedAt: Date | null;

  readonly id: string;
  readonly contractId: string;
  readonly milestoneId: string;
  readonly openedByActorId: string;
  readonly reason: string;
  readonly evidenceUrls: readonly string[];

  private constructor(props: DisputeProps) {
    this.id = props.id;
    this.contractId = props.contractId;
    this.milestoneId = props.milestoneId;
    this.openedByActorId = props.openedByActorId;
    this.reason = props.reason;
    this.evidenceUrls = [...props.evidenceUrls];
    this._status = props.status;
    this._decision = props.decision ?? null;
    this._resolvedAt = props.resolvedAt ?? null;
  }

  static create(
    props: Omit<DisputeProps, 'status' | 'decision' | 'resolvedAt'>,
  ): Dispute {
    return new Dispute({
      ...props,
      status: 'OPEN',
    });
  }

  static reconstitute(props: DisputeProps): Dispute {
    return new Dispute(props);
  }

  get status(): DisputeStatus {
    return this._status;
  }

  get decision(): DisputeDecision | null {
    return this._decision;
  }

  get resolvedAt(): Date | null {
    return this._resolvedAt;
  }

  startMediation(role: ActorRole): void {
    this._status = DisputeStateMachine.transition(this._status, 'START_MEDIATION', role);
  }

  resolve(role: ActorRole, decision: DisputeDecision, now: Date = new Date()): void {
    if (decision.type === 'SPLIT' && !decision.providerPercentage) {
      throw new InvalidDisputeResolutionError(
        'Split resolution requires providerPercentage',
      );
    }
    this._status = DisputeStateMachine.transition(this._status, 'RESOLVE', role);
    this._decision = decision;
    this._resolvedAt = now;
  }
}
