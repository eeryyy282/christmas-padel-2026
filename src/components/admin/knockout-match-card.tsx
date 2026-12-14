'use client';

import { Loader2, Lock, ShieldCheck, Trophy } from 'lucide-react';
import { useEffect, useId, useMemo, useState, useTransition } from 'react';
import { CustomSelect, type CustomSelectOption } from '@/components/ui/custom-select';
import { formatMessage } from '@/i18n/format';
import { id as copy } from '@/i18n/id';
import { resolveMatchTeamDisplay, resolveSubmittedMatchStatus } from '@/lib/public-helpers';
import type { MatchRow, MatchStatus, TeamRow } from '@/lib/supabase/types';
import type { ResolvedKnockoutMatch } from '@/lib/tournament-engine';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDialog,
} from './admin-dialog';
import { useAdminToast } from './admin-toast';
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

interface PendingKnockoutConfirm {
  mode: 'walkover' | 'overwrite';
  payload: KnockoutScorePayload;
  previousSummary: string;
  nextSummary: string;
  walkoverWinnerName: string | null;
}

const KNOCKOUT_STATUS_BADGE: Record<MatchStatus, { label: string; className: string }> = {
  scheduled: {
    label: copy.knockout.matchStatus.scheduled,
    className: 'border border-white/20 bg-pine-elevated font-medium text-stone-200',
  },
  ongoing: {
    label: copy.knockout.matchStatus.ongoing,
    className: 'bg-champagne font-bold text-pine',
  },
  completed: {
    label: copy.knockout.matchStatus.completed,
    className: 'border border-champagne/45 bg-pine-elevated font-semibold text-champagne',
  },
  walkover: {
    label: copy.knockout.matchStatus.walkover,
    className: 'border border-rose-300/45 bg-pine-elevated font-semibold text-rose-200',
  },
};

function summarizeKnockoutResult(
  status: MatchStatus,
  scoreA: number | null,
  scoreB: number | null,
  winnerName: string | null,
): string {
  const statusLabel = copy.knockout.matchStatus[status];
  if (status === 'walkover') {
    return winnerName ? `${statusLabel} (${winnerName})` : statusLabel;
  }
  if (scoreA !== null && scoreB !== null) {
    return `${scoreA} - ${scoreB} (${statusLabel})`;
  }
  return statusLabel;
}

export function KnockoutMatchCard({
  match,
  resolved,
  teamsById,
  onSaveScore,
  onOverride,
}: KnockoutMatchCardProps) {
  const baseId = useId();
  const { notify } = useAdminToast();
  const [isPending, startTransition] = useTransition();

  const [scoreA, setScoreA] = useState(scoreToDraft(match.score_a));
  const [scoreB, setScoreB] = useState(scoreToDraft(match.score_b));
  const [court, setCourt] = useState(match.court_name ?? '');
  const [status, setStatus] = useState<MatchStatus>(match.status);
  const [winnerId, setWinnerId] = useState(match.winner_team_id ?? '');
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingKnockoutConfirm | null>(null);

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

  const resolveWinnerName = (teamId: string | null): string | null => {
    if (!teamId) {
      return null;
    }
    if (teamId === effectiveTeamAId) {
      return teamA.name;
    }
    if (teamId === effectiveTeamBId) {
      return teamB.name;
    }
    return null;
  };

  const executeSave = (payload: KnockoutScorePayload) => {
    setFeedback(null);
    startTransition(async () => {
      const nextFeedback = await onSaveScore(match, payload);
      setPendingConfirm(null);
      setFeedback(nextFeedback);
    });
  };

  const handleSave = () => {
    setFeedback(null);
    const parsedScoreA = parseScoreDraft(scoreA);
    const parsedScoreB = parseScoreDraft(scoreB);
    const effectiveStatus = resolveSubmittedMatchStatus({
      currentDbStatus: match.status,
      requestedStatus: status,
      scoreA: parsedScoreA,
      scoreB: parsedScoreB,
      raceTo: match.race_to,
      isKnockout: true,
    });
    if (effectiveStatus !== status) {
      setStatus(effectiveStatus);
    }
    const resolvedWinnerId = effectiveStatus === 'walkover' && winnerId ? winnerId : null;

    if (effectiveStatus === 'walkover' && !resolvedWinnerId) {
      const message = copy.admin.actionErrors.walkoverWinnerRequired;
      setFeedback({ type: 'error', message });
      notify({ tone: 'error', message });
      return;
    }

    if (effectiveStatus === 'completed' && (parsedScoreA === null || parsedScoreB === null)) {
      const message = copy.validation.completedRequiresScores;
      setFeedback({ type: 'error', message });
      notify({ tone: 'error', message });
      return;
    }

    const payload: KnockoutScorePayload = {
      scoreA: parsedScoreA,
      scoreB: parsedScoreB,
      status: effectiveStatus,
      courtName: court.trim() ? court.trim() : null,
      winnerTeamId: resolvedWinnerId,
    };

    const isWalkoverDecision = effectiveStatus === 'walkover';
    const isOverwritingFinalResult = match.status === 'completed' || match.status === 'walkover';

    if (isWalkoverDecision || isOverwritingFinalResult) {
      const nextWinnerName = resolveWinnerName(resolvedWinnerId);
      setPendingConfirm({
        mode: isWalkoverDecision ? 'walkover' : 'overwrite',
        payload,
        previousSummary: summarizeKnockoutResult(
          match.status,
          match.score_a,
          match.score_b,
          resolveWinnerName(match.winner_team_id),
        ),
        nextSummary: summarizeKnockoutResult(
          effectiveStatus,
          parsedScoreA,
          parsedScoreB,
          nextWinnerName,
        ),
        walkoverWinnerName: nextWinnerName,
      });
      return;
    }

    executeSave(payload);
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

  const currentStatusBadge = KNOCKOUT_STATUS_BADGE[match.status];

  return (
    <article className="rounded-md border border-border bg-surface-elevated">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-t-[calc(var(--radius-md)-1px)] bg-court-navy px-3.5 py-2.5 text-white">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-scoreboard inline-flex shrink-0 items-center rounded border border-pine-border bg-pine-elevated px-2 py-0.5 text-[11px] font-bold text-champagne">
            {match.match_code}
          </span>
          <h4 className="min-w-0 truncate font-heading text-sm font-bold text-white">
            {match.label}
          </h4>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {match.is_manual_override ? (
            <span className="inline-flex items-center gap-1 rounded bg-optic-lime px-2 py-0.5 text-[10px] font-bold text-court-navy">
              <Lock aria-hidden="true" className="h-3 w-3" />
              <span>{copy.knockout.overrideBadge}</span>
            </span>
          ) : null}
          <span
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] leading-snug ${currentStatusBadge.className}`}
          >
            {match.status === 'ongoing' ? (
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-pine" />
            ) : null}
            <span>{currentStatusBadge.label}</span>
          </span>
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

      <AdminDialog
        open={pendingConfirm !== null}
        onClose={() => setPendingConfirm(null)}
        busy={isPending}
        tone="warning"
        title={
          pendingConfirm?.mode === 'walkover'
            ? copy.admin.matches.confirmWalkoverTitle
            : copy.admin.matches.confirmOverwriteTitle
        }
        footer={
          <>
            <button
              type="button"
              data-autofocus
              onClick={() => setPendingConfirm(null)}
              disabled={isPending}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              {copy.common.cancel}
            </button>
            <button
              type="button"
              onClick={() => {
                if (pendingConfirm) {
                  executeSave(pendingConfirm.payload);
                }
              }}
              disabled={isPending}
              className={ADMIN_PRIMARY_BUTTON_CLASS}
            >
              {isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                  <span>{copy.admin.matches.savingScore}</span>
                </>
              ) : (
                <span>
                  {pendingConfirm?.mode === 'walkover'
                    ? copy.admin.matches.confirmWalkoverButton
                    : copy.admin.matches.confirmOverwriteButton}
                </span>
              )}
            </button>
          </>
        }
      >
        {pendingConfirm ? (
          <>
            <p className="text-sm leading-relaxed text-ink-muted">
              {pendingConfirm.mode === 'walkover'
                ? copy.admin.matches.confirmWalkoverMessage
                : copy.admin.matches.confirmOverwriteMessage}
            </p>
            <div className="space-y-1.5 rounded border border-border-subtle bg-surface-subtle px-3 py-2.5 text-xs">
              <div className="font-bold text-ink">
                {match.label} · {teamA.name} {copy.common.vs} {teamB.name}
              </div>
              {pendingConfirm.mode === 'walkover' && pendingConfirm.walkoverWinnerName ? (
                <div className="font-semibold text-berry">
                  {formatMessage(copy.admin.matches.confirmWalkoverWinnerLine, {
                    winner: pendingConfirm.walkoverWinnerName,
                  })}
                </div>
              ) : (
                <>
                  <div className="text-ink-muted">
                    {formatMessage(copy.admin.matches.confirmOverwritePreviousLine, {
                      summary: pendingConfirm.previousSummary,
                    })}
                  </div>
                  <div className="font-semibold text-ink">
                    {formatMessage(copy.admin.matches.confirmOverwriteNextLine, {
                      summary: pendingConfirm.nextSummary,
                    })}
                  </div>
                </>
              )}
            </div>
          </>
        ) : null}
      </AdminDialog>
    </article>
  );
}
