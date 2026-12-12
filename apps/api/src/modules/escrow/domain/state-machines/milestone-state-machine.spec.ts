import {
  InvalidStateTransitionError,
  UnauthorizedTransitionActorError,
} from '../errors/domain.error.js';
import {
  MilestoneStateMachine,
  type ActorRole,
  type MilestoneAction,
  type MilestoneStatus,
} from './milestone-state-machine.js';

describe('MilestoneStateMachine', () => {
  it('should complete the happy path DRAFT -> FUNDED -> IN_PROGRESS -> SUBMITTED -> APPROVED', () => {
    let status: MilestoneStatus = 'DRAFT';
    status = MilestoneStateMachine.transition(status, 'FUND', 'CLIENT');
    expect(status).toBe('FUNDED');

    status = MilestoneStateMachine.transition(status, 'START', 'PROVIDER');
    expect(status).toBe('IN_PROGRESS');

    status = MilestoneStateMachine.transition(status, 'SUBMIT', 'PROVIDER');
    expect(status).toBe('SUBMITTED');

    status = MilestoneStateMachine.transition(status, 'APPROVE', 'CLIENT');
    expect(status).toBe('APPROVED');
  });

  it.each<[MilestoneStatus, MilestoneAction, ActorRole]>([
    ['DRAFT', 'SUBMIT', 'PROVIDER'],
    ['DRAFT', 'APPROVE', 'CLIENT'],
    ['FUNDED', 'APPROVE', 'CLIENT'],
    ['APPROVED', 'OPEN_DISPUTE', 'CLIENT'],
    ['RESOLVED_RELEASE', 'FUND', 'CLIENT'],
    ['RESOLVED_REFUND', 'START', 'PROVIDER'],
    ['RESOLVED_SPLIT', 'APPROVE', 'CLIENT'],
  ])(
    'should throw InvalidStateTransitionError for illegal jump %s -> %s',
    (status, action, role) => {
      expect(() => MilestoneStateMachine.transition(status, action, role)).toThrow(
        InvalidStateTransitionError,
      );
    },
  );

  it.each<[MilestoneStatus, MilestoneAction, ActorRole]>([
    ['DRAFT', 'FUND', 'PROVIDER'],
    ['FUNDED', 'START', 'CLIENT'],
    ['IN_PROGRESS', 'SUBMIT', 'CLIENT'],
    ['SUBMITTED', 'APPROVE', 'PROVIDER'],
    ['IN_DISPUTE', 'RESOLVE_RELEASE', 'CLIENT'],
    ['IN_DISPUTE', 'RESOLVE_SPLIT', 'PROVIDER'],
  ])(
    'should throw UnauthorizedTransitionActorError when %s receives %s from %s',
    (status, action, role) => {
      expect(() => MilestoneStateMachine.transition(status, action, role)).toThrow(
        UnauthorizedTransitionActorError,
      );
    },
  );
});
