import { ContractFactory } from '../factories/contract.factory.js';
import { AuditReportBuilder } from './audit-report.builder.js';

describe('AuditReportBuilder', () => {
  it('should reconcile deposited, released, fees, and current escrow balance', () => {
    const contract = ContractFactory.create({
      title: 'Audit Test',
      clientId: 'c1',
      providerId: 'p1',
      currency: 'BRL',
      feePlan: 'STANDARD',
      milestones: [{ title: 'M1', amountInCents: 100_000, dueDate: new Date() }],
    });

    const report = new AuditReportBuilder()
      .forContract(contract)
      .withFinancialTotals({
        depositedCents: 100_000,
        releasedCents: 40_000,
        feesRetainedCents: 5_000,
      })
      .withDisputes([])
      .build();

    expect(report.totalContracted.amountInCents).toBe(100_000);
    expect(report.currentEscrowBalance.amountInCents).toBe(55_000);
    expect(report.disputeCount).toBe(0);
  });
});
