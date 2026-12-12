'use client';

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, StatusBadge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Drawer } from '@/src/components/ui/drawer';
import {
  createContractFormSchema,
  formatCents,
  type AuditResponse,
  type ContractDetail,
  type ContractSummary,
  type DashboardSummary,
} from '@/src/contracts/escrow';
import { escrowApi } from '@/src/lib/api/escrow-client';
import { useEscrowStore } from '@/src/stores/escrow.store';

type NavTab = 'overview' | 'contracts' | 'treasury';

export default function EscrowPlatformPage() {
  const {
    user,
    token,
    setSession,
    logout,
    wizardOpen,
    wizardTitle,
    wizardProviderEmail,
    wizardCurrency,
    wizardFeePlan,
    wizardAutoApproveDays,
    wizardMilestones,
    setWizardOpen,
    updateWizardField,
    addWizardMilestone,
    updateWizardMilestone,
    removeWizardMilestone,
    resetWizard,
    auditContractId,
    openAuditDrawer,
    closeAuditDrawer,
    toasts,
    pushToast,
    dismissToast,
  } = useEscrowStore();

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [walletBalanceCents, setWalletBalanceCents] = useState<number>(0);
  const [contracts, setContracts] = useState<ContractSummary[]>([]);
  const [selectedContract, setSelectedContract] = useState<ContractDetail | null>(null);
  const [auditData, setAuditData] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  // Inline action inputs
  const [walletAmount, setWalletAmount] = useState('1000.00');
  const [withdrawKey, setWithdrawKey] = useState('pix-key@devstudio.com');
  const [deliverableUrl, setDeliverableUrl] = useState('https://github.com/acme/escrow/pull/1');
  const [deliverableNotes, setDeliverableNotes] = useState('Full delivery completed according to scope.');
  const [disputeReason, setDisputeReason] = useState('Deliverable does not match agreed scope.');
  const [splitPercent, setSplitPercent] = useState('60');
  const [mediationNotes, setMediationNotes] = useState('Partial settlement validated by mediation desk.');

  const loadData = useCallback(
    async (activeToken: string, keepContractId?: string | null) => {
      setLoading(true);
      try {
        const [dash, list, wallet] = await Promise.all([
          escrowApi.getDashboard(activeToken),
          escrowApi.listContracts(activeToken),
          escrowApi.getWalletBalance(activeToken),
        ]);
        setDashboard(dash);
        setContracts(list);
        setWalletBalanceCents(wallet.balanceCents);
        setLastSyncedAt(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));

        const targetId = keepContractId ?? list[0]?.id ?? null;
        if (targetId) {
          const detail = await escrowApi.getContract(activeToken, targetId);
          setSelectedContract(detail);
        } else {
          setSelectedContract(null);
        }
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to load data');
      } finally {
        setLoading(false);
      }
    },
    [pushToast],
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    try {
      const res = await escrowApi.login(loginEmail.trim(), loginPassword);
      setSession(res.user, res.accessToken);
      setLoginPassword('');
      pushToast('success', `Signed in as ${res.user.name} (${res.user.role})`);
      await loadData(res.accessToken);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Invalid credentials');
    } finally {
      setLoggingIn(false);
    }
  };

  useEffect(() => {
    if (!auditContractId || !token) {
      setAuditData(null);
      return;
    }
    escrowApi
      .getAudit(token, auditContractId)
      .then(setAuditData)
      .catch((err) =>
        pushToast('error', err instanceof Error ? err.message : 'Failed to load audit report'),
      );
  }, [auditContractId, token, pushToast]);

  const handleSelectContract = async (id: string) => {
    if (!token) return;
    try {
      const detail = await escrowApi.getContract(token, id);
      setSelectedContract(detail);
      setActiveTab('contracts');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to open contract');
    }
  };

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const payload = {
      title: wizardTitle.trim(),
      providerEmail: wizardProviderEmail.trim(),
      currency: wizardCurrency,
      feePlan: wizardFeePlan,
      autoApproveAfterDays: wizardAutoApproveDays
        ? Number(wizardAutoApproveDays)
        : undefined,
      milestones: wizardMilestones.map((m) => ({
        title: m.title.trim(),
        amountInCents: Math.round(Number(m.amountReais.replace(',', '.')) * 100),
        dueDate: m.dueDate,
      })),
    };

    const parsed = createContractFormSchema.safeParse(payload);
    if (!parsed.success) {
      pushToast('error', parsed.error.issues[0]?.message ?? 'Please check the contract fields');
      return;
    }

    try {
      const created = await escrowApi.createContract(token, {
        title: parsed.data.title,
        providerEmail: parsed.data.providerEmail,
        currency: parsed.data.currency,
        feePlan: parsed.data.feePlan,
        governance: parsed.data.autoApproveAfterDays
          ? { autoApproveAfterDays: parsed.data.autoApproveAfterDays }
          : undefined,
        milestones: parsed.data.milestones,
      });
      pushToast('success', `Contract "${created.title}" created!`);
      resetWizard();
      setActiveTab('contracts');
      await loadData(token, created.id);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to create contract');
    }
  };

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    if (!token || !selectedContract) return;
    try {
      await fn();
      pushToast('success', label);
      await loadData(token, selectedContract.id);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Operation failed');
    }
  };

  if (!token || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-100 px-4 text-zinc-900">
        <div className="w-full max-w-sm rounded-xs border border-zinc-200 bg-white p-8 shadow-xs">
          <div className="mb-6 border-b border-zinc-100 pb-4">
            <p className="text-[11px] font-bold uppercase tracking-widest text-orange-600">
              B2B Treasury & Custody
            </p>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-zinc-900">
              Escrow Platform
            </h1>
            <p className="mt-1 text-xs text-zinc-500">
              Sign in with your corporate credentials
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">
                Corporate Email
              </label>
              <input
                type="email"
                required
                placeholder="name@company.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full rounded-xs border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-orange-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">
                Password
              </label>
              <input
                type="password"
                required
                placeholder="••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full rounded-xs border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-orange-500 focus:bg-white focus:outline-none"
              />
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={loggingIn}>
              <Lock className="h-4 w-4" />
              {loggingIn ? 'Authenticating...' : 'Sign In'}
            </Button>
          </form>
        </div>

        <ToastContainer toasts={toasts} dismissToast={dismissToast} />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-zinc-100 text-zinc-900">
      {/* Left Sidebar (Commercial Fintech Navigation) */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between border-r border-zinc-200 bg-white lg:flex">
        <div>
          <div className="border-b border-zinc-200 px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-orange-600">
              B2B Custody
            </p>
            <h1 className="text-base font-bold tracking-tight text-zinc-900">
              Escrow Platform
            </h1>
          </div>

          <nav className="space-y-1 p-3">
            <SidebarLink
              active={activeTab === 'overview'}
              onClick={() => setActiveTab('overview')}
              icon={<LayoutDashboard className="h-4 w-4" />}
              label="Overview"
            />
            <SidebarLink
              active={activeTab === 'contracts'}
              onClick={() => setActiveTab('contracts')}
              icon={<FileText className="h-4 w-4" />}
              label={`Contracts (${contracts.length})`}
            />
            {(user.role === 'CLIENT' || user.role === 'PROVIDER') && (
              <SidebarLink
                active={activeTab === 'treasury'}
                onClick={() => setActiveTab('treasury')}
                icon={<Wallet className="h-4 w-4" />}
                label="Treasury & Wallet"
              />
            )}
          </nav>
        </div>

        <div className="border-t border-zinc-200 p-4 space-y-3">
          <div>
            <p className="truncate text-xs font-semibold text-zinc-900">{user.name}</p>
            <p className="truncate text-[11px] text-zinc-500">{user.email}</p>
            <div className="mt-1.5">
              <Badge tone="success">{user.role}</Badge>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => {
              logout();
              setDashboard(null);
              setContracts([]);
              setSelectedContract(null);
            }}
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-6">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-zinc-900 capitalize">
              {activeTab === 'overview' && 'Financial Overview'}
              {activeTab === 'contracts' && 'Escrow Contracts & Milestones'}
              {activeTab === 'treasury' && 'Treasury & Wallet'}
            </span>
            {lastSyncedAt && (
              <span className="hidden text-xs text-zinc-400 sm:inline">
                · Updated {lastSyncedAt}
              </span>
            )}
            {dashboard && (
              <Badge tone={dashboard.cacheHit ? 'success' : 'neutral'}>
                Cache: {dashboard.cacheHit ? 'HIT' : 'MISS'}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadData(token, selectedContract?.id)}
              disabled={loading}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync
            </Button>
            {user.role === 'CLIENT' && (
              <Button
                size="sm"
                onClick={() => {
                  setWizardOpen(!wizardOpen);
                  setActiveTab('overview');
                }}
              >
                <Plus className="h-4 w-4" />
                New Contract
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 space-y-6 p-6">
          {/* Verdict Row (Hero Liquidity + Key Metrics) */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="rounded-xs border border-zinc-200 bg-white p-5 lg:col-span-4">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                {user.role === 'MEDIATOR'
                  ? 'Total Escrow Custody'
                  : 'Available Wallet Balance'}
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-zinc-900 tabular-nums">
                {formatCents(
                  user.role === 'MEDIATOR'
                    ? (dashboard?.currentEscrowBalanceCents ?? 0)
                    : walletBalanceCents,
                  'BRL',
                )}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {user.role === 'CLIENT' && 'Ready to fund contract milestones'}
                {user.role === 'PROVIDER' && 'Available for withdrawal to bank/PIX'}
                {user.role === 'MEDIATOR' && `${dashboard?.openDisputes ?? 0} open dispute(s) in queue`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-8">
              <KpiCard
                label="Contracted Volume"
                value={formatCents(dashboard?.totalContractedCents ?? 0)}
                sub={`${dashboard?.totalContracts ?? 0} contract(s)`}
              />
              <KpiCard
                label="Held in Escrow"
                value={formatCents(dashboard?.currentEscrowBalanceCents ?? 0)}
                sub="Active custody"
                highlight="text-orange-600"
              />
              <KpiCard
                label="Settled Payouts"
                value={formatCents(dashboard?.totalReleasedCents ?? 0)}
                sub="Released to providers"
              />
              <KpiCard
                label="Platform Fees"
                value={formatCents(dashboard?.totalPlatformFeesCents ?? 0)}
                sub={`${dashboard?.openDisputes ?? 0} open dispute(s)`}
              />
            </div>
          </section>

          {/* Contract Wizard (CLIENT only) */}
          {wizardOpen && user.role === 'CLIENT' && (
            <section className="rounded-xs border border-orange-300 bg-white p-6">
              <div className="mb-4 flex items-center justify-between border-b border-zinc-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-900">
                    New Escrow Contract
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Client: {user.name}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setWizardOpen(false)}>
                  Cancel
                </Button>
              </div>

              <form onSubmit={handleCreateContract} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-zinc-600">
                      Contract Title
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. SaaS Platform Development Q4"
                      value={wizardTitle}
                      onChange={(e) => updateWizardField('wizardTitle', e.target.value)}
                      className="w-full rounded-xs border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-orange-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-600">
                      Provider Email
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="provider@escrow.com"
                      value={wizardProviderEmail}
                      onChange={(e) => updateWizardField('wizardProviderEmail', e.target.value)}
                      className="w-full rounded-xs border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-orange-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-600">
                      Currency
                    </label>
                    <select
                      value={wizardCurrency}
                      onChange={(e) => updateWizardField('wizardCurrency', e.target.value)}
                      className="w-full rounded-xs border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900"
                    >
                      <option value="BRL">BRL (R$)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-600">
                      Fee Plan
                    </label>
                    <select
                      value={wizardFeePlan}
                      onChange={(e) => updateWizardField('wizardFeePlan', e.target.value)}
                      className="w-full rounded-xs border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900"
                    >
                      <option value="STANDARD">STANDARD (5% / 3.5%)</option>
                      <option value="ENTERPRISE">ENTERPRISE (1.5% cap)</option>
                      <option value="CUSTOM">CUSTOM (Promo 0%)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-600">
                      Auto-Approve (days)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={wizardAutoApproveDays}
                      onChange={(e) =>
                        updateWizardField('wizardAutoApproveDays', e.target.value)
                      }
                      className="w-full rounded-xs border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase text-zinc-500">
                      Milestones ({wizardMilestones.length})
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={addWizardMilestone}
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Milestone
                    </Button>
                  </div>

                  {wizardMilestones.map((m, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 rounded-xs border border-zinc-200 bg-zinc-50 p-3 md:grid-cols-12"
                    >
                      <input
                        type="text"
                        required
                        placeholder={`Milestone #${idx + 1}`}
                        value={m.title}
                        onChange={(e) =>
                          updateWizardMilestone(idx, { title: e.target.value })
                        }
                        className="md:col-span-6 rounded-xs border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Amount (e.g. 2500.00)"
                        value={m.amountReais}
                        onChange={(e) =>
                          updateWizardMilestone(idx, { amountReais: e.target.value })
                        }
                        className="md:col-span-3 rounded-xs border border-zinc-300 bg-white px-3 py-1.5 font-mono text-sm text-zinc-900"
                      />
                      <input
                        type="date"
                        required
                        value={m.dueDate}
                        onChange={(e) =>
                          updateWizardMilestone(idx, { dueDate: e.target.value })
                        }
                        className="md:col-span-2 rounded-xs border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900"
                      />
                      <div className="flex items-center justify-end md:col-span-1">
                        {wizardMilestones.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeWizardMilestone(idx)}
                            className="p-1.5 text-zinc-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end">
                  <Button type="submit">Create Contract</Button>
                </div>
              </form>
            </section>
          )}

          {/* Treasury / Wallet Bar (visible in Overview & Treasury tab for Client/Provider) */}
          {(user.role === 'CLIENT' || user.role === 'PROVIDER') &&
            (activeTab === 'overview' || activeTab === 'treasury') && (
              <section className="flex flex-wrap items-center justify-between gap-4 rounded-xs border border-zinc-200 bg-white p-4">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900">
                    {user.role === 'CLIENT' ? 'Deposit Funds' : 'Withdraw Payouts'}
                  </h3>
                  <p className="text-xs text-zinc-500">
                    {user.role === 'CLIENT'
                      ? 'Add liquidity to your corporate escrow wallet via payment gateway'
                      : 'Transfer available settled balance to your bank / PIX key'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={walletAmount}
                    onChange={(e) => setWalletAmount(e.target.value)}
                    placeholder="Amount (e.g. 1000.00)"
                    className="w-36 rounded-xs border border-zinc-300 bg-zinc-50 px-3 py-1.5 font-mono text-xs text-zinc-900"
                  />
                  {user.role === 'PROVIDER' && (
                    <input
                      type="text"
                      value={withdrawKey}
                      onChange={(e) => setWithdrawKey(e.target.value)}
                      placeholder="PIX / Bank key"
                      className="w-52 rounded-xs border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900"
                    />
                  )}
                  {user.role === 'CLIENT' ? (
                    <Button
                      size="sm"
                      onClick={async () => {
                        const cents = Math.round(Number(walletAmount.replace(',', '.')) * 100);
                        if (!cents || cents <= 0) return pushToast('error', 'Invalid amount');
                        try {
                          const res = await escrowApi.depositFunds(token, {
                            amountInCents: cents,
                            currency: 'BRL',
                          });
                          setWalletBalanceCents(res.walletBalanceCents);
                          pushToast('success', `Deposit ${res.status}: ${res.externalDepositId}`);
                        } catch (err) {
                          pushToast('error', err instanceof Error ? err.message : 'Deposit failed');
                        }
                      }}
                    >
                      Deposit Funds
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={async () => {
                        const cents = Math.round(Number(walletAmount.replace(',', '.')) * 100);
                        if (!cents || cents <= 0) return pushToast('error', 'Invalid amount');
                        try {
                          const res = await escrowApi.withdrawFunds(token, {
                            amountInCents: cents,
                            currency: 'BRL',
                            destinationKey: withdrawKey,
                          });
                          setWalletBalanceCents(res.walletBalanceCents);
                          pushToast('success', `Withdraw ${res.status}: ${res.externalWithdrawId}`);
                        } catch (err) {
                          pushToast('error', err instanceof Error ? err.message : 'Withdraw failed');
                        }
                      }}
                    >
                      Withdraw
                    </Button>
                  )}
                </div>
              </section>
            )}

          {/* Workhorse Contracts Table (Stripe / Mercury Style) */}
          {(activeTab === 'overview' || activeTab === 'contracts') && (
            <section className="rounded-xs border border-zinc-200 bg-white">
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-zinc-900">
                  Contracts Ledger ({contracts.length})
                </h2>
                <span className="text-xs text-zinc-500">
                  Click any row to inspect milestones
                </span>
              </div>

              {contracts.length === 0 ? (
                <div className="p-8 text-center text-sm text-zinc-500">
                  {user.role === 'CLIENT'
                    ? 'No contracts yet. Click "New Contract" to create one.'
                    : 'No contracts assigned to this account yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      <tr>
                        <th className="px-5 py-3">Contract</th>
                        <th className="px-4 py-3">Fee Plan</th>
                        <th className="px-4 py-3">Milestones</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Total Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {contracts.map((c) => {
                        const isSelected = selectedContract?.id === c.id;
                        return (
                          <tr
                            key={c.id}
                            onClick={() => void handleSelectContract(c.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-orange-50/70'
                                : 'hover:bg-zinc-50'
                            }`}
                          >
                            <td className="px-5 py-3.5 font-semibold text-zinc-900">
                              {c.title}
                            </td>
                            <td className="px-4 py-3.5 text-zinc-600">{c.feePlan}</td>
                            <td className="px-4 py-3.5 text-zinc-600">
                              {c.milestonesCount} stage(s)
                            </td>
                            <td className="px-4 py-3.5">
                              <StatusBadge status={c.status} />
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono font-semibold text-zinc-900 tabular-nums">
                              {formatCents(c.totalAmountCents, c.currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Selected Contract Escrow Room */}
          {selectedContract && (activeTab === 'overview' || activeTab === 'contracts') && (
            <section className="space-y-4 rounded-xs border border-zinc-200 bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-zinc-900">
                      {selectedContract.title}
                    </h3>
                    <StatusBadge status={selectedContract.status} />
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    ID: <code className="text-zinc-700">{selectedContract.id}</code> ·
                    Plan: <strong>{selectedContract.feePlan}</strong> · Total:{' '}
                    <strong className="font-mono text-orange-600 tabular-nums">
                      {formatCents(
                        selectedContract.totalAmountCents,
                        selectedContract.currency,
                      )}
                    </strong>
                  </p>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openAuditDrawer(selectedContract.id)}
                >
                  <FileText className="h-4 w-4" />
                  Audit & Ledger
                </Button>
              </div>

              <div className="space-y-3">
                {selectedContract.milestones.map((m) => {
                  const dispute = selectedContract.disputes.find(
                    (d) => d.milestoneId === m.id,
                  );

                  return (
                    <div
                      key={m.id}
                      className="rounded-xs border border-zinc-200 bg-zinc-50/70 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-mono text-zinc-400">
                            #{m.sequence}
                          </span>{' '}
                          <span className="font-semibold text-zinc-900">{m.title}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-semibold text-zinc-900 tabular-nums">
                            {formatCents(m.amountInCents, selectedContract.currency)}
                          </span>
                          <StatusBadge status={m.status} />
                        </div>
                      </div>

                      {m.deliverableUrl && (
                        <div className="rounded-xs border border-zinc-200 bg-white p-2.5 text-xs text-zinc-700">
                          <strong>Deliverable:</strong>{' '}
                          <a
                            href={m.deliverableUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-orange-600 underline"
                          >
                            {m.deliverableUrl}
                          </a>
                          {m.deliverableNotes && (
                            <p className="mt-1 text-zinc-500">{m.deliverableNotes}</p>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {user.role === 'CLIENT' && m.status === 'DRAFT' && (
                          <Button
                            size="sm"
                            onClick={() =>
                              void runAction('Escrow funded from wallet!', () =>
                                escrowApi.fundMilestone(token, selectedContract.id, m.id),
                              )
                            }
                          >
                            <Landmark className="h-3.5 w-3.5" />
                            Fund Escrow
                          </Button>
                        )}

                        {user.role === 'PROVIDER' && m.status === 'FUNDED' && (
                          <Button
                            size="sm"
                            onClick={() =>
                              void runAction('Milestone started!', () =>
                                escrowApi.startMilestone(token, selectedContract.id, m.id),
                              )
                            }
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                            Start Work
                          </Button>
                        )}

                        {user.role === 'PROVIDER' &&
                          (m.status === 'FUNDED' || m.status === 'IN_PROGRESS') && (
                            <div className="flex w-full flex-wrap items-center gap-2 pt-2 border-t border-zinc-200">
                              <input
                                type="url"
                                value={deliverableUrl}
                                onChange={(e) => setDeliverableUrl(e.target.value)}
                                placeholder="Deliverable URL"
                                className="flex-1 min-w-48 rounded-xs border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
                              />
                              <input
                                type="text"
                                value={deliverableNotes}
                                onChange={(e) => setDeliverableNotes(e.target.value)}
                                placeholder="Deliverable notes"
                                className="flex-1 min-w-48 rounded-xs border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
                              />
                              <Button
                                size="sm"
                                onClick={() =>
                                  void runAction('Deliverable submitted!', () =>
                                    escrowApi.submitMilestone(
                                      token,
                                      selectedContract.id,
                                      m.id,
                                      { deliverableUrl, deliverableNotes },
                                    ),
                                  )
                                }
                              >
                                Submit Deliverable
                              </Button>
                            </div>
                          )}

                        {user.role === 'CLIENT' && m.status === 'SUBMITTED' && (
                          <Button
                            size="sm"
                            onClick={() =>
                              void runAction(
                                'Milestone approved and fee split settled!',
                                () =>
                                  escrowApi.approveMilestone(
                                    token,
                                    selectedContract.id,
                                    m.id,
                                  ),
                              )
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve & Release Payout (Split)
                          </Button>
                        )}

                        {(user.role === 'CLIENT' || user.role === 'PROVIDER') &&
                          (m.status === 'FUNDED' ||
                            m.status === 'IN_PROGRESS' ||
                            m.status === 'SUBMITTED') && (
                            <div className="flex w-full flex-wrap items-center gap-2 pt-2 border-t border-zinc-200">
                              <input
                                type="text"
                                value={disputeReason}
                                onChange={(e) => setDisputeReason(e.target.value)}
                                placeholder="Dispute reason"
                                className="flex-1 min-w-48 rounded-xs border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
                              />
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() =>
                                  void runAction('Dispute opened!', () =>
                                    escrowApi.openDispute(
                                      token,
                                      selectedContract.id,
                                      m.id,
                                      { reason: disputeReason },
                                    ),
                                  )
                                }
                              >
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Open Dispute
                              </Button>
                            </div>
                          )}
                      </div>

                      {dispute && (
                        <div className="rounded-xs border border-rose-200 bg-rose-50 p-3 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-rose-700 flex items-center gap-1.5">
                              <Scale className="h-4 w-4" /> Dispute #{dispute.id.slice(0, 8)}
                            </span>
                            <StatusBadge status={dispute.status} />
                          </div>
                          <p className="text-xs text-zinc-700">
                            <strong>Reason:</strong> {dispute.reason}
                          </p>

                          {dispute.decision && (
                            <p className="text-xs text-orange-700">
                              <strong>Decision:</strong> {dispute.decision.type}
                              {dispute.decision.providerPercent !== undefined
                                ? ` (${dispute.decision.providerPercent}% Provider)`
                                : ''}
                              {dispute.decision.notes ? ` — ${dispute.decision.notes}` : ''}
                            </p>
                          )}

                          {user.role === 'MEDIATOR' && dispute.status === 'OPEN' && (
                            <Button
                              size="sm"
                              onClick={() =>
                                void runAction('Mediation started!', () =>
                                  escrowApi.startMediation(token, dispute.id),
                                )
                              }
                            >
                              Start Mediation
                            </Button>
                          )}

                          {user.role === 'MEDIATOR' &&
                            dispute.status === 'UNDER_MEDIATION' && (
                              <div className="space-y-2 pt-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={splitPercent}
                                    onChange={(e) => setSplitPercent(e.target.value)}
                                    className="w-24 rounded-xs border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900"
                                    title="Provider percentage"
                                  />
                                  <input
                                    type="text"
                                    value={mediationNotes}
                                    onChange={(e) => setMediationNotes(e.target.value)}
                                    className="flex-1 rounded-xs border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900"
                                    placeholder="Mediation decision notes"
                                  />
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <Button
                                    size="sm"
                                    onClick={() =>
                                      void runAction('Dispute resolved: 100% Released!', () =>
                                        escrowApi.resolveDispute(token, dispute.id, {
                                          type: 'RELEASE',
                                          notes: mediationNotes,
                                        }),
                                      )
                                    }
                                  >
                                    Release 100%
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() =>
                                      void runAction('Dispute resolved: 100% Refunded!', () =>
                                        escrowApi.resolveDispute(token, dispute.id, {
                                          type: 'REFUND',
                                          notes: mediationNotes,
                                        }),
                                      )
                                    }
                                  >
                                    Refund 100%
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="warning"
                                    onClick={() =>
                                      void runAction(
                                        `Dispute resolved: ${splitPercent}% Split!`,
                                        () =>
                                          escrowApi.resolveDispute(token, dispute.id, {
                                            type: 'SPLIT',
                                            providerPercent: Number(splitPercent),
                                            notes: mediationNotes,
                                          }),
                                      )
                                    }
                                  >
                                    Resolve Split ({splitPercent}% Provider)
                                  </Button>
                                </div>
                              </div>
                            )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Audit & Ledger Slide-over Drawer */}
      <Drawer
        open={Boolean(auditContractId)}
        title="Audit Report & Ledger"
        onClose={closeAuditDrawer}
      >
        {!auditData ? (
          <p className="text-sm text-zinc-500">Loading live database records...</p>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3">
              <KpiCard
                label="Contracted"
                value={formatCents(
                  auditData.report.totalContractedCents,
                  auditData.report.currency,
                )}
              />
              <KpiCard
                label="Deposited"
                value={formatCents(
                  auditData.report.totalDepositedCents,
                  auditData.report.currency,
                )}
              />
              <KpiCard
                label="Released / Refunded"
                value={formatCents(
                  auditData.report.totalReleasedCents,
                  auditData.report.currency,
                )}
              />
              <KpiCard
                label="Escrow Balance"
                value={formatCents(
                  auditData.report.currentEscrowBalanceCents,
                  auditData.report.currency,
                )}
                highlight="text-orange-600"
              />
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase text-zinc-500">
                Accounting Ledger — LedgerEntry ({auditData.ledger.length})
              </h4>
              <div className="space-y-2">
                {auditData.ledger.length === 0 ? (
                  <p className="text-xs text-zinc-500">No ledger entries yet.</p>
                ) : (
                  auditData.ledger.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between rounded-xs border border-zinc-200 bg-zinc-50 p-3 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-zinc-900">{l.type}</span>
                        <p className="text-zinc-500">Ref: {l.referenceId}</p>
                      </div>
                      <span className="font-mono font-semibold text-orange-600 tabular-nums">
                        {formatCents(l.amountInCents, l.currency)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase text-zinc-500">
                Command Timeline — AuditLog ({auditData.auditLogs.length})
              </h4>
              <div className="space-y-2">
                {auditData.auditLogs.length === 0 ? (
                  <p className="text-xs text-zinc-500">No audited commands yet.</p>
                ) : (
                  auditData.auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xs border border-zinc-200 bg-zinc-50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-orange-600">
                          {log.commandName}
                        </span>
                        <span className="text-zinc-500">
                          {new Date(log.createdAt).toLocaleString('en-US')}
                        </span>
                      </div>
                      <p className="mt-1 text-zinc-500">Actor: {log.actorId}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ToastContainer toasts={toasts} dismissToast={dismissToast} />
    </div>
  );
}

function SidebarLink({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-xs px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
        active
          ? 'bg-orange-50 text-orange-700 border-l-2 border-orange-600'
          : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function ToastContainer({
  toasts,
  dismissToast,
}: {
  toasts: Array<{ id: string; tone: 'success' | 'error' | 'info'; message: string }>;
  dismissToast: (id: string) => void;
}) {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => dismissToast(t.id)}
          className={`cursor-pointer rounded-xs border px-4 py-3 text-sm shadow-sm ${
            t.tone === 'error'
              ? 'border-rose-300 bg-rose-50 text-rose-800'
              : t.tone === 'success'
                ? 'border-orange-300 bg-white text-orange-700'
                : 'border-zinc-300 bg-white text-zinc-800'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  highlight = 'text-zinc-900',
}: {
  label: string;
  value: string;
  sub?: string;
  highlight?: string;
}) {
  return (
    <div className="rounded-xs border border-zinc-200 bg-white p-4">
      <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
        {label}
      </p>
      <p className={`mt-1.5 font-mono text-lg font-bold tracking-tight tabular-nums ${highlight}`}>
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs text-zinc-400">{sub}</p>}
    </div>
  );
}
