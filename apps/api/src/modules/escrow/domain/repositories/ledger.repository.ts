import type { Currency } from '../value-objects/money.vo.js';

export type LedgerEntryType =
  | 'DEPOSIT'
  | 'RELEASE'
  | 'PLATFORM_FEE'
  | 'REFUND'
  | 'SPLIT_PAYOUT';

export interface LedgerEntryRecord {
  id: string;
  contractId: string;
  milestoneId: string | null;
  type: LedgerEntryType;
  amountInCents: number;
  currency: Currency;
  referenceId: string;
  createdAt: Date;
}

export abstract class LedgerRepository {
  abstract append(entry: LedgerEntryRecord): Promise<void>;
  abstract findByContractId(contractId: string): Promise<LedgerEntryRecord[]>;
  abstract findAll(): Promise<LedgerEntryRecord[]>;
}
