'use client';

import { Loader2 } from 'lucide-react';
import { useEffect, useId, useMemo, useState, useTransition } from 'react';
import { CustomSelect, type CustomSelectOption } from '@/components/ui/custom-select';
import { formatMessage } from '@/i18n/format';
import { id as copy } from '@/i18n/id';
import { saveMatchScoreAction } from '@/lib/actions/matches';
import {
  extractMatchNumber,
  resolveMatchTeamDisplay,
  resolveSubmittedMatchStatus,
} from '@/lib/public-helpers';
import type { MatchRow, MatchStatus, TeamRow } from '@/lib/supabase/types';
import {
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

interface GroupFixtureRowProps {
  match: MatchRow;
  teamsById: ReadonlyMap<string, TeamRow>;
  onSaved: (match: MatchRow) => void;
  matchNumber?: number;
  poolName?: string;
}

interface PendingScoreConfirmation {
  mode: 'walkover' | 'overwrite';
  scoreA: number | null;
  scoreB: number | null;
  status: MatchStatus;
  courtName: string | null;
  winnerTeamId: string | null;
  previousSummary: string;
  nextSummary: string;
  walkoverWinnerName: string | null;
}

const CARD_ACCENT_BY_STATUS: Record<MatchStatus, string> = {
  completed: 'border-l-pine',
  ongoing: 'border-l-champagne',
  walkover: 'border-l-berry',
  scheduled: 'border-l-border',
};

const STATUS_BADGE_BY_STATUS: Record<MatchStatus, { label: string; className: string }> = {
  scheduled: {
    label: copy.knockout.matchStatus.scheduled,
    className: 'border border-border bg-surface-elevated font-semibold text-ink-muted',
  },
  ongoing: {
    label: copy.knockout.matchStatus.ongoing,
    className: 'bg-champagne font-bold text-pine',
  },
  completed: {
    label: copy.knockout.matchStatus.completed,
    className: 'border border-emerald-200 bg-emerald-50 font-bold text-pine',
  },
  walkover: {
    label: copy.knockout.matchStatus.walkover,
    className: 'border border-berry-border bg-berry-tint font-bold text-berry',
  },
};

function summarizeMatchResult(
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

export function GroupFixtureRow({
  match,
  teamsById,
  onSaved,
  matchNumber,
  poolName,
}: GroupFixtureRowProps) {
  const baseId = useId();
  const { notify } = useAdminToast();
  const [isPending, startTransition] = useTransition();

  const [scoreA, setScoreA] = useState(scoreToDraft(match.score_a));
  const [scoreB, setScoreB] = useState(scoreToDraft(match.score_b));
  const [status, setStatus] = useState<MatchStatus>(match.status);
  const [winnerId, setWinnerId] = useState(match.winner_team_id ?? '');
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingScoreConfirmation | null>(null);

  useEffect(() => {
    setScoreA(scoreToDraft(match.score_a));
    setScoreB(scoreToDraft(match.score_b));
    setStatus(match.status);
    setWinnerId(match.winner_team_id ?? '');
  }, [
    match.id,
    match.updated_at,
    match.score_a,
    match.score_b,
    match.status,
    match.winner_team_id,
  ]);

  const teamA = resolveMatchTeamDisplay(
    match.team_a_id,
    match.team_a_placeholder,
    teamsById,
    copy.admin.matches.teamPending,
  );
  const teamB = resolveMatchTeamDisplay(
    match.team_b_id,
    match.team_b_placeholder,
    teamsById,
    copy.admin.matches.teamPending,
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
    if (teamId === match.team_a_id) {
      return teamA.name;
    }
    if (teamId === match.team_b_id) {
      return teamB.name;
    }
    return null;
  };

  const executeSave = (payload: {
    scoreA: number | null;
    scoreB: number | null;
    status: MatchStatus;
    courtName: string | null;
    winnerTeamId: string | null;
  }) => {
    setFeedback(null);
    startTransition(async () => {
      const result = await saveMatchScoreAction({
        matchId: match.id,
        ...payload,
      });

      setPendingConfirm(null);

      if (!result.ok) {
        setFeedback({ type: 'error', message: result.error });
        notify({ tone: 'error', message: result.error });
        return;
      }

      setFeedback({ type: 'success', message: copy.admin.matches.scoreSaved });
      notify({ tone: 'success', message: `${match.match_code}: ${copy.admin.matches.scoreSaved}` });
      onSaved(result.data.match);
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
      isKnockout: false,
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

    const payload = {
      scoreA: parsedScoreA,
      scoreB: parsedScoreB,
      status: effectiveStatus,
      courtName: match.court_name ?? null,
      winnerTeamId: resolvedWinnerId,
    };

    const isWalkoverDecision = effectiveStatus === 'walkover';
    const isOverwritingFinalResult = match.status === 'completed' || match.status === 'walkover';

    if (isWalkoverDecision || isOverwritingFinalResult) {
      const nextWinnerName = resolveWinnerName(resolvedWinnerId);
      setPendingConfirm({
        mode: isWalkoverDecision ? 'walkover' : 'overwrite',
        ...payload,
        previousSummary: summarizeMatchResult(
          match.status,
          match.score_a,
          match.score_b,
          resolveWinnerName(match.winner_team_id),
        ),
        nextSummary: summarizeMatchResult(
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

  const resolvedMatchNumber =
    matchNumber ??
    extractMatchNumber(match.match_code, match.sort_order > 0 ? match.sort_order : 1);
  const currentStatusBadge = STATUS_BADGE_BY_STATUS[match.status];

  return (
    <li
      className={`rounded-md border border-border border-l-4 bg-surface-elevated ${CARD_ACCENT_BY_STATUS[match.status]}`}
    >
      {/* Full-Bleed High-Visibility Match Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-[calc(var(--radius-md)-1px)] border-b border-border bg-surface-subtle px-3.5 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-scoreboard inline-flex shrink-0 items-center rounded bg-pine px-2 py-0.5 text-[11px] font-bold tracking-wide text-champagne">
            {formatMessage(copy.admin.matches.matchNumberBadge, { n: resolvedMatchNumber })}
          </span>
          {poolName ? (
            <span className="truncate font-heading text-xs font-bold text-ink">{poolName}</span>
          ) : null}
          <span className="font-scoreboard inline-flex shrink-0 items-center rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[11px] font-semibold text-ink">
            {match.match_code}
          </span>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded px-2 py-0.5 text-[11px] leading-snug ${currentStatusBadge.className}`}
        >
          {match.status === 'ongoing' ? (
            <span className="relative flex h-1.5 w-1.5">
              <span
                aria-hidden="true"
                className="animate-live-radar absolute inline-flex h-full w-full rounded-full bg-pine"
              />
              <span
                aria-hidden="true"
                className="relative inline-flex h-1.5 w-1.5 rounded-full bg-pine"
              />
            </span>
          ) : null}
          <span>{currentStatusBadge.label}</span>
        </span>
      </div>

      {/* Match Scoreboard Body & Streamlined Controls */}
      <div className="space-y-3.5 p-3.5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto_minmax(0,1fr)]">
          <div className="min-w-0 sm:order-1 sm:text-right">
            <div className="truncate text-sm font-semibold text-ink">{teamA.name}</div>
            {teamA.subtitle ? (
              <div className="truncate text-[11px] text-ink-muted">{teamA.subtitle}</div>
            ) : null}
          </div>
          <div className="sm:order-2">
            <ScoreInput
              id={`${baseId}-score-a`}
              value={scoreA}
              onChange={setScoreA}
              ariaLabel={formatMessage(copy.admin.matches.scoreAria, { team: teamA.name })}
              disabled={isPending}
            />
          </div>
          <span aria-hidden="true" className="hidden font-bold text-ink-muted sm:order-3 sm:block">
            -
          </span>
          <div className="min-w-0 sm:order-5">
            <div className="truncate text-sm font-semibold text-ink">{teamB.name}</div>
            {teamB.subtitle ? (
              <div className="truncate text-[11px] text-ink-muted">{teamB.subtitle}</div>
            ) : null}
          </div>
          <div className="sm:order-4">
            <ScoreInput
              id={`${baseId}-score-b`}
              value={scoreB}
              onChange={setScoreB}
              ariaLabel={formatMessage(copy.admin.matches.scoreAria, { team: teamB.name })}
              disabled={isPending}
            />
          </div>
        </div>

        {status === 'walkover' ? (
          <div className="space-y-2 border-t border-border-subtle pt-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <CustomSelect<MatchStatus>
                id={`${baseId}-status`}
                value={status}
                options={MATCH_STATUS_OPTIONS}
                onChange={setStatus}
                ariaLabel={copy.admin.matches.statusLabel}
                disabled={isPending}
              />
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
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSave}
                disabled={isPending}
                className={`${ADMIN_PRIMARY_BUTTON_CLASS} w-full sm:w-auto sm:min-w-[140px]`}
              >
                {isPending ? (
                  <>
                    <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                    <span>{copy.admin.pools.savingButton}</span>
                  </>
                ) : (
                  <span>{copy.admin.matches.saveScore}</span>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 border-t border-border-subtle pt-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <CustomSelect<MatchStatus>
              id={`${baseId}-status`}
              value={status}
              options={MATCH_STATUS_OPTIONS}
              onChange={setStatus}
              ariaLabel={copy.admin.matches.statusLabel}
              disabled={isPending}
            />
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending}
              className={`${ADMIN_PRIMARY_BUTTON_CLASS} w-full sm:w-auto sm:min-w-[140px]`}
            >
              {isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                  <span>{copy.admin.pools.savingButton}</span>
                </>
              ) : (
                <span>{copy.admin.matches.saveScore}</span>
              )}
            </button>
          </div>
        )}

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
                  executeSave({
                    scoreA: pendingConfirm.scoreA,
                    scoreB: pendingConfirm.scoreB,
                    status: pendingConfirm.status,
                    courtName: pendingConfirm.courtName,
                    winnerTeamId: pendingConfirm.winnerTeamId,
                  });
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
                {match.match_code} · {teamA.name} {copy.common.vs} {teamB.name}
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
    </li>
  );
}
