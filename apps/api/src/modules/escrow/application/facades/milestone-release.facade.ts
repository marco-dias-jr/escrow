import { randomUUID } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { DisputeDecision } from '../../domain/entities/dispute.entity.js';
import { UnauthorizedTransitionActorError } from '../../domain/errors/domain.error.js';
import type { ActorRole } from '../../domain/state-machines/milestone-state-machine.js';
import { EmailProvider } from '../../domain/ports/notification.port.js';
import { PayoutProvider } from '../../domain/ports/payment-gateway.port.js';
import { AuditLogRepository } from '../../domain/repositories/audit-log.repository.js';
import { ContractRepository } from '../../domain/repositories/contract.repository.js';
import { DisputeRepository } from '../../domain/repositories/dispute.repository.js';
import { LedgerRepository } from '../../domain/repositories/ledger.repository.js';
import { WalletRepository } from '../../domain/repositories/wallet.repository.js';
import { FeeStrategyResolver } from '../../domain/strategies/fee-calculation.strategy.js';

@Injectable()
export class MilestoneReleaseFacade {
  constructor(
    private readonly contractRepo: ContractRepository,
    private readonly disputeRepo: DisputeRepository,
    private readonly ledgerRepo: LedgerRepository,
    private readonly auditLogRepo: AuditLogRepository,
    private readonly walletRepo: WalletRepository,
    private readonly payoutProvider: PayoutProvider,
    private readonly emailProvider: EmailProvider,
  ) {}

  async approveAndRelease(input: {
    contractId: string;
    milestoneId: string;
    actorId: string;
  }): Promise<{ payoutId: string; providerNetCents: number; platformFeeCents: number }> {
    const contract = await this.contractRepo.findById(input.contractId);
    if (!contract) {
      throw new NotFoundException(`Contract "${input.contractId}" not found`);
    }
    if (input.actorId !== contract.clientId) {
      throw new UnauthorizedTransitionActorError('PROVIDER', 'APPROVE');
    }

    const milestone = contract.milestones.find((m) => m.id === input.milestoneId);
    if (!milestone) {
      throw new NotFoundException(`Milestone "${input.milestoneId}" not found`);
    }

    const now = new Date();
    contract.approveMilestone(milestone.id, 'CLIENT', now);

    const strategy = FeeStrategyResolver.resolve(contract.feePlan);
    const split = strategy.calculate(milestone.amount);

    const payout = await this.payoutProvider.releasePayout({
      contractId: contract.id,
      milestoneId: milestone.id,
      recipientId: contract.providerId,
      amount: split.providerNetAmount,
    });

    await this.contractRepo.save(contract);
    await this.walletRepo.credit(
      contract.providerId,
      split.providerNetAmount.amountInCents,
    );

    await this.ledgerRepo.append({
      id: randomUUID(),
      contractId: contract.id,
      milestoneId: milestone.id,
      type: 'RELEASE',
      amountInCents: split.providerNetAmount.amountInCents,
      currency: split.providerNetAmount.currency,
      referenceId: payout.externalPayoutId,
      createdAt: now,
    });

    if (!split.platformFee.isZero()) {
      await this.ledgerRepo.append({
        id: randomUUID(),
        contractId: contract.id,
        milestoneId: milestone.id,
        type: 'PLATFORM_FEE',
        amountInCents: split.platformFee.amountInCents,
        currency: split.platformFee.currency,
        referenceId: payout.externalPayoutId,
        createdAt: now,
      });
    }

    await this.auditLogRepo.append({
      id: randomUUID(),
      contractId: contract.id,
      actorId: input.actorId,
      commandName: 'APPROVE_AND_RELEASE_MILESTONE',
      payload: input,
      createdAt: now,
    });

    await this.emailProvider.sendEmail({
      to: contract.providerId,
      subject: `Milestone "${milestone.title}" approved & released`,
      body: `Net payout: ${split.providerNetAmount.amountInCents} ${split.providerNetAmount.currency}`,
    });

    return {
      payoutId: payout.externalPayoutId,
      providerNetCents: split.providerNetAmount.amountInCents,
      platformFeeCents: split.platformFee.amountInCents,
    };
  }

  async resolveDisputeAndSettle(input: {
    disputeId: string;
    actorId: string;
    actorRole: ActorRole;
    decision: DisputeDecision;
  }): Promise<void> {
    const dispute = await this.disputeRepo.findById(input.disputeId);
    if (!dispute) {
      throw new NotFoundException(`Dispute "${input.disputeId}" not found`);
    }

    const contract = await this.contractRepo.findById(dispute.contractId);
    if (!contract) {
      throw new NotFoundException(`Contract "${dispute.contractId}" not found`);
    }

    const milestone = contract.milestones.find((m) => m.id === dispute.milestoneId);
    if (!milestone) {
      throw new NotFoundException(`Milestone "${dispute.milestoneId}" not found`);
    }

    const now = new Date();
    dispute.resolve(input.actorRole, input.decision, now);

    const action =
      input.decision.type === 'RELEASE'
        ? 'RESOLVE_RELEASE'
        : input.decision.type === 'REFUND'
          ? 'RESOLVE_REFUND'
          : 'RESOLVE_SPLIT';

    contract.resolveMilestoneDispute(milestone.id, action, input.actorRole, now);

    if (input.decision.type === 'RELEASE') {
      const payout = await this.payoutProvider.releasePayout({
        contractId: contract.id,
        milestoneId: milestone.id,
        recipientId: contract.providerId,
        amount: milestone.amount,
      });
      await this.walletRepo.credit(contract.providerId, milestone.amount.amountInCents);
      await this.ledgerRepo.append({
        id: randomUUID(),
        contractId: contract.id,
        milestoneId: milestone.id,
        type: 'RELEASE',
        amountInCents: milestone.amount.amountInCents,
        currency: milestone.amount.currency,
        referenceId: payout.externalPayoutId,
        createdAt: now,
      });
    } else if (input.decision.type === 'REFUND') {
      const refund = await this.payoutProvider.refundDeposit({
        contractId: contract.id,
        milestoneId: milestone.id,
        clientId: contract.clientId,
        amount: milestone.amount,
      });
      await this.walletRepo.credit(contract.clientId, milestone.amount.amountInCents);
      await this.ledgerRepo.append({
        id: randomUUID(),
        contractId: contract.id,
        milestoneId: milestone.id,
        type: 'REFUND',
        amountInCents: milestone.amount.amountInCents,
        currency: milestone.amount.currency,
        referenceId: refund.externalPayoutId,
        createdAt: now,
      });
    } else if (input.decision.providerPercentage) {
      const [providerPart, clientPart] = milestone.amount.splitByPercentage(
        input.decision.providerPercentage,
      );
      if (!providerPart.isZero()) {
        const payout = await this.payoutProvider.releasePayout({
          contractId: contract.id,
          milestoneId: milestone.id,
          recipientId: contract.providerId,
          amount: providerPart,
        });
        await this.walletRepo.credit(contract.providerId, providerPart.amountInCents);
        await this.ledgerRepo.append({
          id: randomUUID(),
          contractId: contract.id,
          milestoneId: milestone.id,
          type: 'SPLIT_PAYOUT',
          amountInCents: providerPart.amountInCents,
          currency: providerPart.currency,
          referenceId: payout.externalPayoutId,
          createdAt: now,
        });
      }
      if (!clientPart.isZero()) {
        const refund = await this.payoutProvider.refundDeposit({
          contractId: contract.id,
          milestoneId: milestone.id,
          clientId: contract.clientId,
          amount: clientPart,
        });
        await this.walletRepo.credit(contract.clientId, clientPart.amountInCents);
        await this.ledgerRepo.append({
          id: randomUUID(),
          contractId: contract.id,
          milestoneId: milestone.id,
          type: 'REFUND',
          amountInCents: clientPart.amountInCents,
          currency: clientPart.currency,
          referenceId: refund.externalPayoutId,
          createdAt: now,
        });
      }
    }

    await this.disputeRepo.save(dispute);
    await this.contractRepo.save(contract);
    await this.auditLogRepo.append({
      id: randomUUID(),
      contractId: contract.id,
      actorId: input.actorId,
      commandName: 'RESOLVE_DISPUTE_AND_SETTLE',
      payload: input,
      createdAt: now,
    });
  }
}
