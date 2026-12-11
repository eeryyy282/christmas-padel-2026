'use client';

import { Loader2 } from 'lucide-react';
import { useEffect, useId, useMemo, useState, useTransition } from 'react';
import { CustomSelect, type CustomSelectOption } from '@/components/ui/custom-select';
import { formatMessage } from '@/i18n/format';
import { id as copy } from '@/i18n/id';
import { saveMatchScoreAction } from '@/lib/actions/matches';
import { resolveMatchTeamDisplay } from '@/lib/public-helpers';
import type { MatchRow, MatchStatus, TeamRow } from '@/lib/supabase/types';
import { ADMIN_INPUT_CLASS, ADMIN_PRIMARY_BUTTON_CLASS } from './admin-dialog';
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
}

export function GroupFixtureRow({ match, teamsById, onSaved }: GroupFixtureRowProps) {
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

  const handleSave = () => {
    setFeedback(null);
    startTransition(async () => {
      const result = await saveMatchScoreAction({
        matchId: match.id,
        scoreA: parseScoreDraft(scoreA),
        scoreB: parseScoreDraft(scoreB),
        status,
        courtName: court.trim() ? court.trim() : null,
        winnerTeamId: status === 'walkover' && winnerId ? winnerId : null,
      });

      if (!result.ok) {
        setFeedback({ type: 'error', message: result.error });
        return;
      }

      setFeedback({ type: 'success', message: copy.admin.matches.scoreSaved });
      onSaved(result.data.match);
    });
  };

  const isDecided = match.status === 'completed' || match.status === 'walkover';

  return (
    <li
      className={`space-y-3 rounded-md border bg-surface-elevated p-3 ${
        isDecided ? 'border-l-4 border-border border-l-court-navy' : 'border-border'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-scoreboard text-[11px] font-semibold text-ink-muted">
          {match.label}
        </span>
        <span className="font-scoreboard text-[11px] text-ink-muted">{match.match_code}</span>
      </div>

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

      <div className="space-y-2">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
        </div>

        {status === 'walkover' ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <CustomSelect
              id={`${baseId}-winner`}
              value={winnerId}
              options={winnerOptions}
              onChange={setWinnerId}
              placeholder={copy.admin.matches.walkoverWinnerPlaceholder}
              ariaLabel={copy.admin.matches.walkoverWinnerLabel}
              disabled={isPending}
            />
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending}
              className={`${ADMIN_PRIMARY_BUTTON_CLASS} w-full sm:w-auto sm:min-w-[120px]`}
            >
              {isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                  <span>{copy.admin.pools.savingButton}</span>
                </>
              ) : (
                <span>{copy.admin.matches.saveShort}</span>
              )}
            </button>
          </div>
        ) : (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending}
              className={`${ADMIN_PRIMARY_BUTTON_CLASS} w-full sm:w-auto sm:min-w-[120px]`}
            >
              {isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                  <span>{copy.admin.pools.savingButton}</span>
                </>
              ) : (
                <span>{copy.admin.matches.saveShort}</span>
              )}
            </button>
          </div>
        )}
      </div>

      <InlineFeedback feedback={feedback} />
    </li>
  );
}
