'use client';

import { Loader2, Lock, ShieldCheck, Trophy } from 'lucide-react';
import { useEffect, useId, useMemo, useState, useTransition } from 'react';
import { CustomSelect, type CustomSelectOption } from '@/components/ui/custom-select';
import { formatMessage } from '@/i18n/format';
import { id as copy } from '@/i18n/id';
import { resolveMatchTeamDisplay } from '@/lib/public-helpers';
import type { MatchRow, MatchStatus, TeamRow } from '@/lib/supabase/types';
import type { ResolvedKnockoutMatch } from '@/lib/tournament-engine';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
} from './admin-dialog';
import {
  InlineFeedback,
  MATCH_STATUS_OPTIONS,
  ScoreInput,
  parseScoreDraft,
  scoreToDraft,
  type FeedbackState,
} from './scoreboard-controls';

export interface KnockoutScorePayload {
  scoreA: number | null;
  scoreB: number | null;
  status: MatchStatus;
  courtName: string | null;
  winnerTeamId: string | null;
}

interface KnockoutMatchCardProps {
  match: MatchRow;
  resolved?: ResolvedKnockoutMatch;
  teamsById: ReadonlyMap<string, TeamRow>;
  onSaveScore: (match: MatchRow, payload: KnockoutScorePayload) => Promise<FeedbackState | null>;
  onOverride: (match: MatchRow) => void;
}

export function KnockoutMatchCard({
  match,
  resolved,
  teamsById,
  onSaveScore,
  onOverride,
}: KnockoutMatchCardProps) {
  const baseId = useId();
  const [isPending, startTransition] = useTransition();

  const [scoreA, setScoreA] = useState(scoreToDraft(match.score_a));
  const [scoreB, setScoreB] = useState(scoreToDraft(match.score_b));
  const [court, setCourt] = useState(match.court_name ?? '');
  const [status, setStatus] = useState<MatchStatus>(match.status);
  const [winnerId, setWinnerId] = useState(match.winner_team_id ?? '');
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  useEffect(() => {
    setScoreA(scoreToDraft(match.score_a));
    setScoreB(scoreToDraft(match.score_b));
    setCourt(match.court_name ?? '');
    setStatus(match.status);
    setWinnerId(match.winner_team_id ?? '');
  }, [
    match.id,
    match.updated_at,
    match.score_a,
    match.score_b,
    match.court_name,
    match.status,
    match.winner_team_id,
  ]);

  const effectiveTeamAId = match.team_a_id ?? resolved?.teamAId ?? null;
  const effectiveTeamBId = match.team_b_id ?? resolved?.teamBId ?? null;

  const teamA = resolveMatchTeamDisplay(
    effectiveTeamAId,
    match.team_a_placeholder ?? resolved?.teamAPlaceholder ?? null,
    teamsById,
    copy.admin.knockout.matchPending,
  );
  const teamB = resolveMatchTeamDisplay(
    effectiveTeamBId,
    match.team_b_placeholder ?? resolved?.teamBPlaceholder ?? null,
    teamsById,
    copy.admin.knockout.matchPending,
  );

  const winnerOptions = useMemo<CustomSelectOption[]>(() => {
    const options: CustomSelectOption[] = [];
    if (match.team_a_id) {
      options.push({ value: match.team_a_id, label: teamA.name });
    }
    if (match.team_b_id) {
      options.push({ value: match.team_b_id, label: teamB.name });
    }
    return options;
  }, [match.team_a_id, match.team_b_id, teamA.name, teamB.name]);

  const handleSave = () => {
    setFeedback(null);
    startTransition(async () => {
      const nextFeedback = await onSaveScore(match, {
        scoreA: parseScoreDraft(scoreA),
        scoreB: parseScoreDraft(scoreB),
        status,
        courtName: court.trim() ? court.trim() : null,
        winnerTeamId: status === 'walkover' && winnerId ? winnerId : null,
      });
      setFeedback(nextFeedback);
    });
  };

  const resolvedWinnerId = match.winner_team_id ?? resolved?.winnerTeamId ?? null;

  const renderTeamLine = (
    side: 'a' | 'b',
    team: { name: string; subtitle: string | null; isPlaceholder: boolean },
    teamId: string | null,
    draft: string,
    onDraftChange: (next: string) => void,
  ) => {
    const isWinner = Boolean(resolvedWinnerId) && resolvedWinnerId === teamId;
    return (
      <div
        className={`flex items-center justify-between gap-3 rounded border px-3 py-2 ${
          isWinner
            ? 'border-court-navy border-l-4 bg-surface-subtle'
            : 'border-border-subtle bg-surface-elevated'
        }`}
      >
        <div className="min-w-0">
          <div
            className={`flex items-center gap-1.5 truncate text-sm ${
              team.isPlaceholder ? 'font-medium text-ink-muted' : 'font-semibold text-ink'
            }`}
          >
            <span className="truncate">{team.name}</span>
            {isWinner ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-court-navy px-1.5 py-0.5 text-[10px] font-bold text-optic-lime">
                <Trophy aria-hidden="true" className="h-3 w-3" />
                <span>{copy.admin.knockout.winnerBadge}</span>
              </span>
            ) : null}
          </div>
          {team.subtitle ? (
            <div className="truncate text-[11px] text-ink-muted">{team.subtitle}</div>
          ) : null}
        </div>
        <ScoreInput
          id={`${baseId}-score-${side}`}
          value={draft}
          onChange={onDraftChange}
          ariaLabel={formatMessage(copy.admin.matches.scoreAria, { team: team.name })}
          disabled={isPending}
          highlight={isWinner}
        />
      </div>
    );
  };

  return (
    <article className="rounded-md border border-border bg-surface-elevated">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-t-[calc(var(--radius-md)-1px)] bg-court-navy px-3 py-2.5 text-white">
        <h4 className="min-w-0 font-heading text-sm font-bold text-white">{match.label}</h4>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {match.is_manual_override ? (
            <span className="inline-flex items-center gap-1 rounded bg-optic-lime px-2 py-0.5 text-[10px] font-bold text-court-navy">
              <Lock aria-hidden="true" className="h-3 w-3" />
              <span>{copy.knockout.overrideBadge}</span>
            </span>
          ) : null}
          <span className="font-scoreboard rounded border border-white/20 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
            {copy.knockout.raceToPrefix} {match.race_to}
          </span>
        </div>
      </header>

      <div className="space-y-3 p-3">
        {match.is_manual_override && match.override_reason ? (
          <p className="rounded border border-border-subtle bg-surface-subtle px-3 py-1.5 text-[11px] text-ink-muted">
            {match.override_reason}
          </p>
        ) : null}

        <div className="space-y-2">
          {renderTeamLine('a', teamA, effectiveTeamAId, scoreA, setScoreA)}
          {renderTeamLine('b', teamB, effectiveTeamBId, scoreB, setScoreB)}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            id={`${baseId}-court`}
            type="text"
            value={court}
            maxLength={60}
            disabled={isPending}
            placeholder={copy.admin.matches.courtPlaceholder}
            aria-label={copy.admin.matches.courtLabel}
            onChange={(event) => setCourt(event.target.value)}
            className={ADMIN_INPUT_CLASS}
          />
          <CustomSelect<MatchStatus>
            id={`${baseId}-status`}
            value={status}
            options={MATCH_STATUS_OPTIONS}
            onChange={setStatus}
            ariaLabel={copy.admin.matches.statusLabel}
            disabled={isPending}
          />
          {status === 'walkover' ? (
            <div className="col-span-2">
              <CustomSelect
                id={`${baseId}-winner`}
                value={winnerId}
                options={winnerOptions}
                onChange={setWinnerId}
                placeholder={copy.admin.matches.walkoverWinnerPlaceholder}
                ariaLabel={copy.admin.matches.walkoverWinnerLabel}
                disabled={isPending}
              />
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={isPending}
            className={ADMIN_PRIMARY_BUTTON_CLASS}
          >
            {isPending ? (
              <>
                <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                <span>{copy.admin.matches.savingScore}</span>
              </>
            ) : (
              <span>{copy.admin.matches.saveScore}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onOverride(match)}
            disabled={isPending}
            className={ADMIN_SECONDARY_BUTTON_CLASS}
          >
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{copy.admin.knockout.overrideSlotButton}</span>
          </button>
        </div>

        <InlineFeedback feedback={feedback} />
      </div>
    </article>
  );
}
