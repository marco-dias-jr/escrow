'use client';

import { create } from 'zustand';
import type {
  ActorRole,
  Currency,
  FeePlan,
} from '@/src/contracts/escrow';

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export interface WizardMilestone {
  title: string;
  amountReais: string;
  dueDate: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: ActorRole;
}

interface EscrowStoreState {
  user: AuthUser | null;
  token: string | null;
  setSession: (user: AuthUser, token: string) => void;
  logout: () => void;

  // Wizard (mirrors ContractBuilder)
  wizardOpen: boolean;
  wizardTitle: string;
  wizardProviderEmail: string;
  wizardCurrency: Currency;
  wizardFeePlan: FeePlan;
  wizardAutoApproveDays: string;
  wizardMilestones: WizardMilestone[];
  setWizardOpen: (open: boolean) => void;
  updateWizardField: (
    field:
      | 'wizardTitle'
      | 'wizardProviderEmail'
      | 'wizardCurrency'
      | 'wizardFeePlan'
      | 'wizardAutoApproveDays',
    value: string,
  ) => void;
  addWizardMilestone: () => void;
  updateWizardMilestone: (
    index: number,
    patch: Partial<WizardMilestone>,
  ) => void;
  removeWizardMilestone: (index: number) => void;
  resetWizard: () => void;

  // Audit Drawer
  auditContractId: string | null;
  openAuditDrawer: (contractId: string) => void;
  closeAuditDrawer: () => void;

  // Toasts
  toasts: ToastItem[];
  pushToast: (tone: ToastItem['tone'], message: string) => void;
  dismissToast: (id: string) => void;
}

const defaultDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
};

export const useEscrowStore = create<EscrowStoreState>((set) => ({
  user: null,
  token: null,
  setSession: (user, token) => set({ user, token }),
  logout: () => set({ user: null, token: null, auditContractId: null, wizardOpen: false }),

  wizardOpen: false,
  wizardTitle: '',
  wizardProviderEmail: '',
  wizardCurrency: 'BRL',
  wizardFeePlan: 'STANDARD',
  wizardAutoApproveDays: '5',
  wizardMilestones: [
    { title: 'Phase 1 — Architecture & Setup', amountReais: '2500.00', dueDate: defaultDate() },
    { title: 'Phase 2 — Final Delivery', amountReais: '5000.00', dueDate: defaultDate() },
  ],
  setWizardOpen: (open) => set({ wizardOpen: open }),
  updateWizardField: (field, value) => set({ [field]: value } as Partial<EscrowStoreState>),
  addWizardMilestone: () =>
    set((s) => ({
      wizardMilestones: [
        ...s.wizardMilestones,
        { title: '', amountReais: '1000.00', dueDate: defaultDate() },
      ],
    })),
  updateWizardMilestone: (index, patch) =>
    set((s) => ({
      wizardMilestones: s.wizardMilestones.map((m, i) =>
        i === index ? { ...m, ...patch } : m,
      ),
    })),
  removeWizardMilestone: (index) =>
    set((s) => ({
      wizardMilestones: s.wizardMilestones.filter((_, i) => i !== index),
    })),
  resetWizard: () =>
    set({
      wizardOpen: false,
      wizardTitle: '',
      wizardProviderEmail: '',
      wizardCurrency: 'BRL',
      wizardFeePlan: 'STANDARD',
      wizardAutoApproveDays: '5',
      wizardMilestones: [
        { title: 'Fase 1 — Arquitetura & Setup', amountReais: '2500.00', dueDate: defaultDate() },
        { title: 'Fase 2 — Entrega Final', amountReais: '5000.00', dueDate: defaultDate() },
      ],
    }),

  auditContractId: null,
  openAuditDrawer: (contractId) => set({ auditContractId: contractId }),
  closeAuditDrawer: () => set({ auditContractId: null }),

  toasts: [],
  pushToast: (tone, message) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts, { id, tone, message }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
