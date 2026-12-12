'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

const badgeVariants = cva(
  'inline-flex items-center rounded-xs px-2 py-0.5 text-xs font-semibold border',
  {
    variants: {
      tone: {
        neutral: 'bg-zinc-100 text-zinc-700 border-zinc-300',
        info: 'bg-orange-50 text-orange-700 border-orange-300',
        warning: 'bg-amber-50 text-amber-700 border-amber-300',
        success: 'bg-orange-100 text-orange-800 border-orange-400',
        danger: 'bg-rose-50 text-rose-700 border-rose-300',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
);

export function Badge({
  children,
  tone,
}: {
  children: ReactNode;
  tone?: VariantProps<typeof badgeVariants>['tone'];
}) {
  return <span className={badgeVariants({ tone })}>{children}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const toneMap: Record<string, VariantProps<typeof badgeVariants>['tone']> = {
    DRAFT: 'neutral',
    ACTIVE: 'info',
    FUNDED: 'info',
    IN_PROGRESS: 'warning',
    SUBMITTED: 'warning',
    APPROVED: 'success',
    COMPLETED: 'success',
    RESOLVED_RELEASE: 'success',
    RESOLVED_SPLIT: 'info',
    RESOLVED_REFUND: 'neutral',
    RESOLVED: 'success',
    IN_DISPUTE: 'danger',
    DISPUTED: 'danger',
    OPEN: 'danger',
    UNDER_MEDIATION: 'warning',
  };
  return <Badge tone={toneMap[status] ?? 'neutral'}>{status}</Badge>;
}
