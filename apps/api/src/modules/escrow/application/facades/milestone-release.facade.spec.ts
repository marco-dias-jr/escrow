import { ContractFactory } from '../../domain/factories/contract.factory.js';
import type { EmailProvider } from '../../domain/ports/notification.port.js';
import type { PayoutProvider } from '../../domain/ports/payment-gateway.port.js';
import type {
  AuditLogRecord,
  AuditLogRepository,
} from '../../domain/repositories/audit-log.repository.js';
import type { ContractRepository } from '../../domain/repositories/contract.repository.js';
import type { DisputeRepository } from '../../domain/repositories/dispute.repository.js';
import type {
  LedgerEntryRecord,
  LedgerRepository,
} from '../../domain/repositories/ledger.repository.js';
import type { WalletRepository } from '../../domain/repositories/wallet.repository.js';
import { MilestoneReleaseFacade } from './milestone-release.facade.js';

describe('MilestoneReleaseFacade', () => {
  it('should approve milestone, split fees, and persist ledger & audit entries', async () => {
    const contract = ContractFactory.create({
      title: 'Facade Test',
      clientId: 'client-1',
      providerId: 'provider-1',
      currency: 'BRL',
      feePlan: 'STANDARD',
      milestones: [
        { title: 'M1', amountInCents: 100_000, dueDate: new Date('2026-12-31') },
      ],
    });

    const mId = contract.milestones[0].id;
    contract.fundMilestone(mId, 'CLIENT');
    contract.startMilestone(mId, 'PROVIDER');
    contract.submitMilestone(mId, 'PROVIDER', { url: 'https://example.com/pr/1' });

    const ledgerEntries: LedgerEntryRecord[] = [];
    const auditLogs: AuditLogRecord[] = [];

    const contractRepo: ContractRepository = {
      findById: vi.fn().mockResolvedValue(contract),
      save: vi.fn().mockResolvedValue(undefined),
      findAllByActor: vi.fn().mockResolvedValue([contract]),
      findAll: vi.fn().mockResolvedValue([contract]),
    };

    const disputeRepo: DisputeRepository = {
      findById: vi.fn().mockResolvedValue(null),
      findByMilestoneId: vi.fn().mockResolvedValue(null),
      findByContractId: vi.fn().mockResolvedValue([]),
      findAll: vi.fn().mockResolvedValue([]),
      save: vi.fn().mockResolvedValue(undefined),
    };

    const ledgerRepo: LedgerRepository = {
      append: vi.fn(async (entry: LedgerEntryRecord) => {
        ledgerEntries.push(entry);
      }),
      findByContractId: vi.fn(async () => ledgerEntries),
      findAll: vi.fn(async () => ledgerEntries),
    };

    const auditLogRepo: AuditLogRepository = {
      append: vi.fn(async (log: AuditLogRecord) => {
        auditLogs.push(log);
      }),
      findByContractId: vi.fn(async () => auditLogs),
    };

    const payoutProvider: PayoutProvider = {
      releasePayout: vi.fn().mockResolvedValue({
        externalPayoutId: 'pay_test_123',
        paidAt: new Date(),
      }),
      refundDeposit: vi.fn().mockResolvedValue({
        externalPayoutId: 'ref_test_123',
        paidAt: new Date(),
      }),
    };

    const emailProvider: EmailProvider = {
      sendEmail: vi.fn().mockResolvedValue(undefined),
    };

    const walletRepo: WalletRepository = {
      getBalanceCents: vi.fn().mockResolvedValue(0),
      credit: vi.fn().mockResolvedValue(95_000),
      debit: vi.fn().mockResolvedValue(0),
    };

    const facade = new MilestoneReleaseFacade(
      contractRepo,
      disputeRepo,
      ledgerRepo,
      auditLogRepo,
      walletRepo,
      payoutProvider,
      emailProvider,
    );

    const result = await facade.approveAndRelease({
      contractId: contract.id,
      milestoneId: mId,
      actorId: 'client-1',
    });

    expect(result.platformFeeCents + result.providerNetCents).toBe(100_000);
    expect(contract.status).toBe('COMPLETED');
    expect(contractRepo.save).toHaveBeenCalledWith(contract);
    expect(ledgerEntries.map((l) => l.type)).toEqual(['RELEASE', 'PLATFORM_FEE']);
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].commandName).toBe('APPROVE_AND_RELEASE_MILESTONE');
    expect(emailProvider.sendEmail).toHaveBeenCalledTimes(1);
  });
});
