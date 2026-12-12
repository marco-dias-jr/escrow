import { Money } from '../value-objects/money.vo.js';
import { Contract } from './contract.entity.js';
import { Milestone } from './milestone.entity.js';

describe('Contract Aggregate', () => {
  it('should transition to ACTIVE on first fund and COMPLETED when all milestones are settled', () => {
    const m1 = Milestone.create({
      id: 'm1',
      contractId: 'c1',
      title: 'Phase 1',
      sequence: 1,
      amount: Money.fromCents(50000, 'BRL'),
      dueDate: new Date('2026-12-31'),
    });

    const contract = Contract.create({
      id: 'c1',
      title: 'Escrow Dev',
      clientId: 'client-1',
      providerId: 'provider-1',
      currency: 'BRL',
      feePlan: 'STANDARD',
      milestones: [m1],
    });

    expect(contract.status).toBe('DRAFT');
    expect(contract.totalAmount.amountInCents).toBe(50000);

    contract.fundMilestone('m1', 'CLIENT');
    expect(contract.status).toBe('ACTIVE');

    contract.startMilestone('m1', 'PROVIDER');
    contract.submitMilestone('m1', 'PROVIDER', { url: 'https://repo.example/pr/1' });
    contract.approveMilestone('m1', 'CLIENT');

    expect(contract.status).toBe('COMPLETED');
    expect(contract.pullDomainEvents().map((e) => e.type)).toEqual([
      'CONTRACT_CREATED',
      'MILESTONE_FUNDED',
      'MILESTONE_STARTED',
      'MILESTONE_SUBMITTED',
      'MILESTONE_APPROVED',
    ]);
  });
});
