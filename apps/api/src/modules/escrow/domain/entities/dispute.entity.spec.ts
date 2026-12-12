import {
  InvalidDisputeResolutionError,
  UnauthorizedTransitionActorError,
} from '../errors/domain.error.js';
import { Percentage } from '../value-objects/percentage.vo.js';
import { Dispute } from './dispute.entity.js';

describe('Dispute Entity', () => {
  it('should allow only MEDIATOR to start mediation and resolve', () => {
    const dispute = Dispute.create({
      id: 'd1',
      contractId: 'c1',
      milestoneId: 'm1',
      openedByActorId: 'client-1',
      reason: 'Deliverable incomplete',
      evidenceUrls: [],
    });

    expect(() => dispute.startMediation('CLIENT')).toThrow(
      UnauthorizedTransitionActorError,
    );

    dispute.startMediation('MEDIATOR');
    expect(dispute.status).toBe('UNDER_MEDIATION');

    expect(() => dispute.resolve('MEDIATOR', { type: 'SPLIT' })).toThrow(
      InvalidDisputeResolutionError,
    );

    dispute.resolve('MEDIATOR', {
      type: 'SPLIT',
      providerPercentage: Percentage.fromPercent(60),
      notes: 'Partial delivery accepted',
    });

    expect(dispute.status).toBe('RESOLVED');
    expect(dispute.decision?.providerPercentage?.toPercent()).toBe(60);
  });
});
