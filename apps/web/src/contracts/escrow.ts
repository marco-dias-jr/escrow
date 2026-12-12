import { z } from 'zod';

export type ActorRole = 'CLIENT' | 'PROVIDER' | 'MEDIATOR';
export type Currency = 'BRL' | 'USD';
export type FeePlan = 'STANDARD' | 'ENTERPRISE' | 'CUSTOM';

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

export type ContractStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'DISPUTED'
  | 'CANCELLED';

export type DisputeStatus = 'OPEN' | 'UNDER_MEDIATION' | 'RESOLVED';

export interface Persona {
  id: string;
  name: string;
  email: string;
  role: ActorRole;
  taxId: string;
}

export const DEMO_PERSONAS: Persona[] = [
  {
    id: 'client-acme',
    name: 'Acme Corp (Client)',
    email: 'finance@acme.com.br',
    role: 'CLIENT',
    taxId: '11222333000181',
  },
  {
    id: 'provider-studio',
    name: 'DevStudio LLC (Provider)',
    email: 'ops@devstudio.com.br',
    role: 'PROVIDER',
    taxId: '22333444000172',
  },
  {
    id: 'mediator-escrow',
    name: 'Escrow Mediation Desk (Mediator)',
    email: 'mediation@escrowb2b.com.br',
    role: 'MEDIATOR',
    taxId: '33444555000163',
  },
];

export const createContractFormSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  providerEmail: z.email('Valid provider email is required'),
  currency: z.enum(['BRL', 'USD']),
  feePlan: z.enum(['STANDARD', 'ENTERPRISE', 'CUSTOM']),
  autoApproveAfterDays: z.number().int().positive().optional(),
  milestones: z
    .array(
      z.object({
        title: z.string().min(1, 'Milestone title is required'),
        amountInCents: z.number().int().positive('Amount must be greater than 0'),
        dueDate: z.string().min(1, 'Due date is required'),
      }),
    )
    .min(1, 'Add at least 1 milestone'),
});

export interface ContractSummary {
  id: string;
  title: string;
  clientId: string;
  providerId: string;
  feePlan: FeePlan;
  status: ContractStatus;
  totalAmountCents: number;
  currency: Currency;
  milestonesCount: number;
}

export interface MilestoneDetail {
  id: string;
  title: string;
  sequence: number;
  status: MilestoneStatus;
  amountInCents: number;
  dueDate: string;
  deliverableUrl: string | null;
  deliverableNotes: string | null;
  fundedAt: string | null;
  submittedAt: string | null;
  settledAt: string | null;
}

export interface DisputeDetail {
  id: string;
  milestoneId: string;
  openedByActorId: string;
  reason: string;
  status: DisputeStatus;
  decision: {
    type: 'RELEASE' | 'REFUND' | 'SPLIT';
    providerPercent?: number;
    notes?: string;
  } | null;
  resolvedAt: string | null;
}

export interface ContractDetail {
  id: string;
  title: string;
  clientId: string;
  providerId: string;
  feePlan: FeePlan;
  status: ContractStatus;
  governance: {
    autoApproveAfterDays?: number;
    latePenaltyBasisPoints?: number;
    taxRetentionBasisPoints?: number;
  };
  totalAmountCents: number;
  currency: Currency;
  milestones: MilestoneDetail[];
  disputes: DisputeDetail[];
}

export interface DashboardSummary {
  totalContracts: number;
  activeContracts: number;
  completedContracts: number;
  disputedContracts: number;
  openDisputes: number;
  totalContractedCents: number;
  totalDepositedCents: number;
  totalReleasedCents: number;
  totalPlatformFeesCents: number;
  currentEscrowBalanceCents: number;
  cacheHit: boolean;
}

export interface AuditResponse {
  report: {
    contractId: string;
    contractTitle: string;
    totalContractedCents: number;
    totalDepositedCents: number;
    totalReleasedCents: number;
    totalFeesRetainedCents: number;
    currentEscrowBalanceCents: number;
    currency: Currency;
    disputeCount: number;
    generatedAt: string;
  };
  ledger: Array<{
    id: string;
    milestoneId: string | null;
    type: string;
    amountInCents: number;
    currency: Currency;
    referenceId: string;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    actorId: string;
    commandName: string;
    payload: Record<string, unknown>;
    createdAt: string;
  }>;
}

export function formatCents(cents: number, currency: Currency = 'BRL'): string {
  return new Intl.NumberFormat(currency === 'BRL' ? 'pt-BR' : 'en-US', {
    style: 'currency',
    currency,
  }).format(cents / 100);
}
