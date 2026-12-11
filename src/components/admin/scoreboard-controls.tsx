'use client';

import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { CustomSelectOption } from '@/components/ui/custom-select';
import { id as copy } from '@/i18n/id';
import type { MatchStatus } from '@/lib/supabase/types';

export function scoreToDraft(score: number | null): string {
  return score === null ? '' : String(score);
}

export function parseScoreDraft(draft: string): number | null {
  const trimmed = draft.trim();
  if (trimmed === '') {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

export const MATCH_STATUS_OPTIONS: readonly CustomSelectOption<MatchStatus>[] = [
  {
    value: 'scheduled',
    label: copy.knockout.matchStatus.scheduled,
    dotClassName: 'bg-slate-400',
  },
  {
    value: 'ongoing',
    label: copy.knockout.matchStatus.ongoing,
    dotClassName: 'bg-optic-lime',
  },
  {
    value: 'completed',
    label: copy.knockout.matchStatus.completed,
    dotClassName: 'bg-emerald-600',
  },
  {
    value: 'walkover',
    label: copy.knockout.matchStatus.walkover,
    dotClassName: 'bg-danger',
  },
];

interface ScoreInputProps {
  id: string;
  value: string;
  onChange: (next: string) => void;
  ariaLabel: string;
  disabled?: boolean;
  highlight?: boolean;
}

export function ScoreInput({
  id,
  value,
  onChange,
  ariaLabel,
  disabled = false,
  highlight = false,
}: ScoreInputProps) {
  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      maxLength={2}
      autoComplete="off"
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
      onFocus={(event) => event.target.select()}
      className={`font-scoreboard h-11 min-h-[44px] w-14 rounded border text-center text-lg font-bold transition-colors duration-150 ease-out focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue disabled:cursor-not-allowed disabled:opacity-60 ${
        highlight
          ? 'border-court-navy bg-court-navy text-optic-lime'
          : 'border-border bg-surface-elevated text-ink hover:border-court-navy/45'
      }`}
    />
  );
}

export interface FeedbackState {
  type: 'success' | 'error';
  message: string;
}

export function InlineFeedback({ feedback }: { feedback: FeedbackState | null }) {
  if (!feedback) {
    return null;
  }

  const isSuccess = feedback.type === 'success';
  const Icon = isSuccess ? CheckCircle2 : AlertTriangle;

  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      aria-live="polite"
      className={`flex items-start gap-1.5 rounded border border-l-4 px-3 py-2 text-xs font-semibold ${
        isSuccess
          ? 'border-emerald-200 border-l-success bg-emerald-50 text-success'
          : 'border-red-200 border-l-danger bg-red-50 text-danger'
      }`}
    >
      <Icon aria-hidden="true" className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>{feedback.message}</span>
    </div>
  );
}
