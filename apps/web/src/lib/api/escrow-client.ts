import { publicEnv } from '@/src/config/env';
import type {
  AuditResponse,
  ContractDetail,
  ContractSummary,
  Currency,
  DashboardSummary,
  FeePlan,
  Persona,
} from '@/src/contracts/escrow';

const BASE_URL = publicEnv.NEXT_PUBLIC_API_URL;

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const escrowApi = {
  health: () => apiRequest<{ status: string; db?: string; redis?: string }>('/health'),

  login: (email: string, password: string) =>
    apiRequest<{ accessToken: string; user: Persona }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getDashboard: (token: string) =>
    apiRequest<DashboardSummary>('/dashboard/summary', {}, token),

  listContracts: (token: string) =>
    apiRequest<ContractSummary[]>('/contracts', {}, token),

  getContract: (token: string, id: string) =>
    apiRequest<ContractDetail>(`/contracts/${id}`, {}, token),

  getAudit: (token: string, id: string) =>
    apiRequest<AuditResponse>(`/contracts/${id}/audit`, {}, token),

  createContract: (
    token: string,
    payload: {
      title: string;
      providerEmail: string;
      currency: Currency;
      feePlan: FeePlan;
      governance?: { autoApproveAfterDays?: number };
      milestones: Array<{ title: string; amountInCents: number; dueDate: string }>;
    },
  ) =>
    apiRequest<ContractDetail>(
      '/contracts',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  getWalletBalance: (token: string) =>
    apiRequest<{ balanceCents: number }>('/wallet/balance', {}, token),

  depositFunds: (
    token: string,
    payload: { amountInCents: number; currency: Currency },
  ) =>
    apiRequest<{ externalDepositId: string; checkoutUrl: string; status: string; walletBalanceCents: number }>(
      '/wallet/deposit',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  withdrawFunds: (
    token: string,
    payload: { amountInCents: number; currency: Currency; destinationKey: string },
  ) =>
    apiRequest<{ externalWithdrawId: string; status: string; walletBalanceCents: number }>(
      '/wallet/withdraw',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  fundMilestone: (token: string, contractId: string, milestoneId: string) =>
    apiRequest<{ externalChargeId: string }>(
      `/contracts/${contractId}/milestones/${milestoneId}/fund`,
      { method: 'POST' },
      token,
    ),

  startMilestone: (token: string, contractId: string, milestoneId: string) =>
    apiRequest<{ ok: boolean }>(
      `/contracts/${contractId}/milestones/${milestoneId}/start`,
      { method: 'POST' },
      token,
    ),

  submitMilestone: (
    token: string,
    contractId: string,
    milestoneId: string,
    payload: { deliverableUrl?: string; deliverableNotes?: string },
  ) =>
    apiRequest<{ ok: boolean }>(
      `/contracts/${contractId}/milestones/${milestoneId}/submit`,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  approveMilestone: (token: string, contractId: string, milestoneId: string) =>
    apiRequest<{
      payoutId: string;
      providerNetCents: number;
      platformFeeCents: number;
    }>(
      `/contracts/${contractId}/milestones/${milestoneId}/approve`,
      { method: 'POST' },
      token,
    ),

  openDispute: (
    token: string,
    contractId: string,
    milestoneId: string,
    payload: { reason: string; evidenceUrls?: string[] },
  ) =>
    apiRequest<{ id: string; status: string }>(
      `/contracts/${contractId}/milestones/${milestoneId}/disputes`,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),

  startMediation: (token: string, disputeId: string) =>
    apiRequest<{ id: string; status: string }>(
      `/disputes/${disputeId}/start-mediation`,
      { method: 'POST' },
      token,
    ),

  resolveDispute: (
    token: string,
    disputeId: string,
    payload: {
      type: 'RELEASE' | 'REFUND' | 'SPLIT';
      providerPercent?: number;
      notes?: string;
    },
  ) =>
    apiRequest<{ ok: boolean }>(
      `/disputes/${disputeId}/resolve`,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    ),
};
