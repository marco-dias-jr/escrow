import {
  InvalidStateTransitionError,
  UnauthorizedTransitionActorError,
} from '../errors/domain.error.js';

export type ActorRole = 'CLIENT' | 'PROVIDER' | 'MEDIATOR';

export type MilestoneStatus =
  | 'DRAFT'
  | 'FUNDED'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'IN_DISPUTE'
  | 'RESOLVED_RELEASE'
  | 'RESOLVED_REFUND'
  | 'RESOLVED_SPLIT';

export type MilestoneAction =
  | 'FUND'
  | 'START'
  | 'SUBMIT'
  | 'APPROVE'
  | 'OPEN_DISPUTE'
  | 'RESOLVE_RELEASE'
  | 'RESOLVE_REFUND'
  | 'RESOLVE_SPLIT';

interface TransitionRule {
  nextStatus: MilestoneStatus;
  allowedRoles: ActorRole[];
}

const TRANSITION_TABLE: Record<
  MilestoneStatus,
  Partial<Record<MilestoneAction, TransitionRule>>
> = {
  DRAFT: {
    FUND: { nextStatus: 'FUNDED', allowedRoles: ['CLIENT'] },
  },
  FUNDED: {
    START: { nextStatus: 'IN_PROGRESS', allowedRoles: ['PROVIDER'] },
    SUBMIT: { nextStatus: 'SUBMITTED', allowedRoles: ['PROVIDER'] },
    OPEN_DISPUTE: { nextStatus: 'IN_DISPUTE', allowedRoles: ['CLIENT', 'PROVIDER'] },
  },
  IN_PROGRESS: {
    SUBMIT: { nextStatus: 'SUBMITTED', allowedRoles: ['PROVIDER'] },
    OPEN_DISPUTE: { nextStatus: 'IN_DISPUTE', allowedRoles: ['CLIENT', 'PROVIDER'] },
  },
  SUBMITTED: {
    APPROVE: { nextStatus: 'APPROVED', allowedRoles: ['CLIENT'] },
    OPEN_DISPUTE: { nextStatus: 'IN_DISPUTE', allowedRoles: ['CLIENT', 'PROVIDER'] },
  },
  IN_DISPUTE: {
    RESOLVE_RELEASE: { nextStatus: 'RESOLVED_RELEASE', allowedRoles: ['MEDIATOR'] },
    RESOLVE_REFUND: { nextStatus: 'RESOLVED_REFUND', allowedRoles: ['MEDIATOR'] },
    RESOLVE_SPLIT: { nextStatus: 'RESOLVED_SPLIT', allowedRoles: ['MEDIATOR'] },
  },
  APPROVED: {},
  RESOLVED_RELEASE: {},
  RESOLVED_REFUND: {},
  RESOLVED_SPLIT: {},
};

export class MilestoneStateMachine {
  static canTransition(
    currentStatus: MilestoneStatus,
    action: MilestoneAction,
    role: ActorRole,
  ): boolean {
    const rule = TRANSITION_TABLE[currentStatus]?.[action];
    if (!rule) return false;
    return rule.allowedRoles.includes(role);
  }

  static transition(
    currentStatus: MilestoneStatus,
    action: MilestoneAction,
    role: ActorRole,
  ): MilestoneStatus {
    const rule = TRANSITION_TABLE[currentStatus]?.[action];
    if (!rule) {
      throw new InvalidStateTransitionError('Milestone', currentStatus, action);
    }
    if (!rule.allowedRoles.includes(role)) {
      throw new UnauthorizedTransitionActorError(role, action);
    }
    return rule.nextStatus;
  }
}
