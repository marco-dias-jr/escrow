import { ContractBuilder } from './contract.builder.js';

describe('ContractBuilder', () => {
  it('should build a contract with 3 milestones and optional governance clauses', () => {
    const due = new Date('2026-12-31');
    const contract = new ContractBuilder()
      .withTitle('Platform Build')
      .withClient('client-1')
      .withProvider('provider-1')
      .withCurrency('BRL')
      .withFeePlan('ENTERPRISE')
      .withAutoApproveDays(5)
      .withLatePenaltyBasisPoints(200)
      .addMilestone('Setup', 100_000, due)
      .addMilestone('Core', 250_000, due)
      .addMilestone('Launch', 150_000, due)
      .build();

    expect(contract.totalAmount.amountInCents).toBe(500_000);
    expect(contract.milestones).toHaveLength(3);
    expect(contract.governance.autoApproveAfterDays).toBe(5);
    expect(contract.governance.latePenaltyBasisPoints).toBe(200);
  });
});
