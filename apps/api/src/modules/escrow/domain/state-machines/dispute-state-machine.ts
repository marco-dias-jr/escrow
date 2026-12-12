import {
  InvalidStateTransitionError,
  UnauthorizedTransitionActorError,
} from '../errors/domain.error.js';
import type { ActorRole } from './milestone-state-machine.js';

export type DisputeStatus = 'OPEN' | 'UNDER_MEDIATION' | 'RESOLVED';

export type DisputeAction = 'START_MEDIATION' | 'RESOLVE';

interface DisputeTransitionRule {
  nextStatus: DisputeStatus;
  allowedRoles: ActorRole[];
}

const DISPUTE_TRANSITION_TABLE: Record<
  DisputeStatus,
  Partial<Record<DisputeAction, DisputeTransitionRule>>
> = {
  OPEN: {
    START_MEDIATION: { nextStatus: 'UNDER_MEDIATION', allowedRoles: ['MEDIATOR'] },
  },
  UNDER_MEDIATION: {
    RESOLVE: { nextStatus: 'RESOLVED', allowedRoles: ['MEDIATOR'] },
  },
  RESOLVED: {},
};

export class DisputeStateMachine {
  static canTransition(
    currentStatus: DisputeStatus,
    action: DisputeAction,
    role: ActorRole,
  ): boolean {
    const rule = DISPUTE_TRANSITION_TABLE[currentStatus]?.[action];
    if (!rule) return false;
    return rule.allowedRoles.includes(role);
  }

  static transition(
    currentStatus: DisputeStatus,
    action: DisputeAction,
    role: ActorRole,
  ): DisputeStatus {
    const rule = DISPUTE_TRANSITION_TABLE[currentStatus]?.[action];
    if (!rule) {
      throw new InvalidStateTransitionError('Dispute', currentStatus, action);
    }
    if (!rule.allowedRoles.includes(role)) {
      throw new UnauthorizedTransitionActorError(role, action);
    }
    return rule.nextStatus;
  }
}
