import { randomUUID } from 'node:crypto';
import type { Contract } from '../entities/contract.entity.js';
import { Dispute } from '../entities/dispute.entity.js';
import { UnauthorizedTransitionActorError } from '../errors/domain.error.js';
import type { ActorRole } from '../state-machines/milestone-state-machine.js';

export interface OpenDisputeInput {
  contract: Contract;
  milestoneId: string;
  actorId: string;
  reason: string;
  evidenceUrls?: string[];
}

export class DisputeFactory {
  static open(input: OpenDisputeInput): Dispute {
    const role = DisputeFactory.resolveActorRole(input.contract, input.actorId);
    input.contract.openMilestoneDispute(input.milestoneId, role);

    return Dispute.create({
      id: randomUUID(),
      contractId: input.contract.id,
      milestoneId: input.milestoneId,
      openedByActorId: input.actorId,
      reason: input.reason,
      evidenceUrls: input.evidenceUrls ?? [],
    });
  }

  private static resolveActorRole(contract: Contract, actorId: string): ActorRole {
    if (actorId === contract.clientId) return 'CLIENT';
    if (actorId === contract.providerId) return 'PROVIDER';
    throw new UnauthorizedTransitionActorError('OUTSIDER', 'OPEN_DISPUTE');
  }
}
