'use client';

import { ClipboardCheck, GitBranch, Trophy, Users, type LucideIcon } from 'lucide-react';
import { id as copy } from '@/i18n/id';
import type { RundownPhaseCategory } from '@/lib/public-helpers';

export const RUNDOWN_PHASE_META: Record<
  RundownPhaseCategory,
  { label: string; icon: LucideIcon; badgeClass: string }
> = {
  agenda: {
    label: copy.rundown.phases.agenda,
    icon: ClipboardCheck,
    badgeClass: 'border-emerald-200 bg-emerald-50/80 text-pine',
  },
  group: {
    label: copy.rundown.phases.group,
    icon: Users,
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-900',
  },
  knockout: {
    label: copy.rundown.phases.knockout,
    icon: GitBranch,
    badgeClass: 'border-berry-border bg-berry-tint text-berry',
  },
  final: {
    label: copy.rundown.phases.final,
    icon: Trophy,
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
  },
};

export interface RundownPhaseBadgeProps {
  phase: RundownPhaseCategory;
  className?: string;
}

export function RundownPhaseBadge({ phase, className = '' }: RundownPhaseBadgeProps) {
  const meta = RUNDOWN_PHASE_META[phase];
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center gap-1.5 rounded border px-2.5 text-[11px] font-semibold leading-none ${meta.badgeClass} ${className}`}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}
