'use client';

import { CheckCircle2, GitBranch, Loader2, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useState, useTransition } from 'react';
import { CustomSelect, type CustomSelectOption } from '@/components/ui/custom-select';
import { formatMessage } from '@/i18n/format';
import { id as copy } from '@/i18n/id';
import {
  overrideMatchSlotAction,
  saveMatchScoreAction,
  syncQualifiersToBracketAction,
} from '@/lib/actions/matches';
import { resolveTeamDisplayLines } from '@/lib/public-helpers';
import type { TournamentSnapshot } from '@/lib/queries/tournament-shared';
import type { MatchRow, TeamRow } from '@/lib/supabase/types';
import {
  computeAllPoolStandings,
  resolveBracketState,
  type KnockoutMatchCode,
} from '@/lib/tournament-engine';
import {
  ADMIN_DANGER_BUTTON_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDialog,
} from './admin-dialog';
import { useAdminToast } from './admin-toast';
import { KnockoutMatchCard, type KnockoutScorePayload } from './knockout-match-card';
import { InlineFeedback, type FeedbackState } from './scoreboard-controls';

interface KnockoutManagerProps {
  snapshot: TournamentSnapshot;
}

interface ConflictState {
  kind: 'score' | 'override';
  matchId: string;
  affectedCodes: string[];
  lockedCodes: string[];
  scorePayload?: KnockoutScorePayload;
}

interface OverrideFormState {
  teamA: string;
  teamB: string;
  winner: string;
  locked: boolean;
  reason: string;
}

interface SyncSummary {
  type: 'success' | 'error';
  lines: string[];
}

const KNOCKOUT_STAGE_CODES = {
  qf: ['QF-1', 'QF-2', 'QF-3', 'QF-4'] as readonly KnockoutMatchCode[],
  sf: ['SF-1', 'SF-2'] as readonly KnockoutMatchCode[],
  finals: ['FINAL', '3RD'] as readonly KnockoutMatchCode[],
};

const KNOCKOUT_STAGES = new Set(['qf', 'sf', 'third_place', 'final']);

export function KnockoutManager({ snapshot }: KnockoutManagerProps) {
  const router = useRouter();
  const baseId = useId();
  const { notify } = useAdminToast();
  const tournamentId = snapshot.tournament.id;

  const [matches, setMatches] = useState<MatchRow[]>(snapshot.matches);
  const [overwriteLocked, setOverwriteLocked] = useState(false);
  const [confirmForceSync, setConfirmForceSync] = useState(false);
  const [syncSummary, setSyncSummary] = useState<SyncSummary | null>(null);
  const [banner, setBanner] = useState<FeedbackState | null>(null);
  const [conflict, setConflict] = useState<ConflictState | null>(null);
  const [overrideMatch, setOverrideMatch] = useState<MatchRow | null>(null);
  const [overrideForm, setOverrideForm] = useState<OverrideFormState | null>(null);
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [overrideFieldErrors, setOverrideFieldErrors] = useState<Record<string, string>>({});

  const [isSyncing, startSync] = useTransition();
  const [isOverriding, startOverride] = useTransition();
  const [isConfirming, startConfirm] = useTransition();

  useEffect(() => {
    setMatches(snapshot.matches);
  }, [snapshot.matches]);

  const teamsById = useMemo(
    () => new Map<string, TeamRow>(snapshot.teams.map((team) => [team.id, team])),
    [snapshot.teams],
  );
  const poolCodeById = useMemo(
    () => new Map(snapshot.pools.map((pool) => [pool.id, pool.code])),
    [snapshot.pools],
  );

  const bracketState = useMemo(() => {
    const groupMatches = matches.filter((match) => match.stage === 'group');
    const poolStandings = computeAllPoolStandings(snapshot.pools, snapshot.teams, groupMatches);
    return resolveBracketState(matches, poolStandings);
  }, [matches, snapshot.pools, snapshot.teams]);

  const knockoutByCode = useMemo(() => {
    const map = new Map<KnockoutMatchCode, MatchRow>();
    for (const match of matches) {
      if (KNOCKOUT_STAGES.has(match.stage)) {
        map.set(match.match_code as KnockoutMatchCode, match);
      }
    }
    return map;
  }, [matches]);

  const teamOptions = useMemo<CustomSelectOption[]>(
    () => [
      { value: '', label: copy.admin.knockout.noTeamOption },
      ...[...snapshot.teams]
        .map((team) => ({ team, lines: resolveTeamDisplayLines(team) }))
        .sort((a, b) => a.lines.primaryName.localeCompare(b.lines.primaryName))
        .map(({ team, lines }) => {
          const poolCode = team.pool_id ? poolCodeById.get(team.pool_id) : undefined;
          const poolLabel = poolCode
            ? formatMessage(copy.admin.knockout.poolOptionDescription, { code: poolCode })
            : undefined;
          const descriptionParts = [poolLabel, lines.secondaryPlayers].filter(
            (part): part is string => Boolean(part),
          );
          return {
            value: team.id,
            label: lines.primaryName,
            description: descriptionParts.length > 0 ? descriptionParts.join(' · ') : undefined,
          };
        }),
    ],
    [poolCodeById, snapshot.teams],
  );

  const applySavedMatch = useCallback((saved: MatchRow) => {
    setMatches((current) => current.map((match) => (match.id === saved.id ? saved : match)));
  }, []);

  const runScoreSave = useCallback(
    async (
      match: MatchRow,
      payload: KnockoutScorePayload,
      confirmResetDownstream: boolean,
    ): Promise<FeedbackState | null> => {
      const result = await saveMatchScoreAction({
        matchId: match.id,
        ...payload,
        confirmResetDownstream,
      });

      if (!result.ok) {
        if (result.requiresConfirmation) {
          setConflict({
            kind: 'score',
            matchId: match.id,
            affectedCodes: result.affectedMatchCodes ?? [],
            lockedCodes: result.lockedMatchCodes ?? [],
            scorePayload: payload,
          });
          notify({ tone: 'warning', message: result.error });
          return null;
        }
        notify({ tone: 'error', message: result.error });
        return { type: 'error', message: result.error };
      }

      applySavedMatch(result.data.match);
      router.refresh();
      notify({ tone: 'success', message: `${match.label}: ${copy.admin.matches.scoreSaved}` });
      return { type: 'success', message: copy.admin.matches.scoreSaved };
    },
    [applySavedMatch, notify, router],
  );

  const handleSaveScore = useCallback(
    (match: MatchRow, payload: KnockoutScorePayload) => runScoreSave(match, payload, false),
    [runScoreSave],
  );

  const executeSync = () => {
    setSyncSummary(null);
    startSync(async () => {
      const result = await syncQualifiersToBracketAction({ tournamentId, overwriteLocked });
      setConfirmForceSync(false);

      if (!result.ok) {
        setSyncSummary({ type: 'error', lines: [result.error] });
        notify({ tone: 'error', message: result.error });
        return;
      }

      const { updatedCodes, skippedLockedCodes, pendingPoolCodes } = result.data;
      const lines: string[] = [];
      const primaryLine =
        updatedCodes.length > 0
          ? formatMessage(copy.admin.knockout.syncSummaryUpdated, {
              codes: updatedCodes.join(', '),
            })
          : copy.admin.knockout.syncSummaryNone;
      lines.push(primaryLine);
      if (skippedLockedCodes.length > 0) {
        lines.push(
          formatMessage(copy.admin.knockout.syncSummarySkipped, {
            codes: skippedLockedCodes.join(', '),
          }),
        );
      }
      if (pendingPoolCodes.length > 0) {
        lines.push(
          formatMessage(copy.admin.knockout.syncSummaryPending, {
            codes: pendingPoolCodes.join(', '),
          }),
        );
      }

      setSyncSummary({ type: 'success', lines });
      notify({ tone: 'success', message: primaryLine });
      router.refresh();
    });
  };

  const handleSync = () => {
    if (overwriteLocked) {
      setConfirmForceSync(true);
      return;
    }
    executeSync();
  };

  const openOverride = (match: MatchRow) => {
    setOverrideError(null);
    setOverrideFieldErrors({});
    setOverrideMatch(match);
    setOverrideForm({
      teamA: match.team_a_id ?? '',
      teamB: match.team_b_id ?? '',
      winner: match.winner_team_id ?? '',
      locked: match.is_manual_override,
      reason: match.override_reason ?? '',
    });
  };

  const closeOverride = () => {
    setOverrideMatch(null);
    setOverrideForm(null);
  };

  const buildOverridePayload = (
    match: MatchRow,
    form: OverrideFormState,
    confirmResetDownstream: boolean,
  ) => ({
    matchId: match.id,
    teamAId: form.teamA || null,
    teamBId: form.teamB || null,
    winnerTeamId: form.winner || null,
    isManualOverride: form.locked,
    overrideReason: form.reason.trim() ? form.reason.trim() : null,
    confirmResetDownstream,
  });

  const handleSubmitOverride = () => {
    if (!overrideMatch || !overrideForm) {
      return;
    }
    const match = overrideMatch;
    const form = overrideForm;
    setOverrideError(null);
    setOverrideFieldErrors({});

    startOverride(async () => {
      const result = await overrideMatchSlotAction(buildOverridePayload(match, form, false));

      if (!result.ok) {
        if (result.requiresConfirmation) {
          setConflict({
            kind: 'override',
            matchId: match.id,
            affectedCodes: result.affectedMatchCodes ?? [],
            lockedCodes: result.lockedMatchCodes ?? [],
          });
          notify({ tone: 'warning', message: result.error });
          return;
        }
        setOverrideError(result.error);
        setOverrideFieldErrors(result.fieldErrors ?? {});
        notify({ tone: 'error', message: result.error });
        return;
      }

      applySavedMatch(result.data.match);
      closeOverride();
      setBanner({ type: 'success', message: copy.admin.knockout.overrideSaved });
      notify({ tone: 'success', message: copy.admin.knockout.overrideSaved });
      router.refresh();
    });
  };

  const handleConfirmConflict = () => {
    if (!conflict) {
      return;
    }
    const pending = conflict;

    startConfirm(async () => {
      const match = matches.find((item) => item.id === pending.matchId);
      if (!match) {
        setConflict(null);
        return;
      }

      if (pending.kind === 'score' && pending.scorePayload) {
        const feedback = await runScoreSave(match, pending.scorePayload, true);
        setConflict(null);
        setBanner(feedback);
        return;
      }

      if (pending.kind === 'override' && overrideForm) {
        const result = await overrideMatchSlotAction(
          buildOverridePayload(match, overrideForm, true),
        );
        setConflict(null);

        if (!result.ok) {
          setOverrideError(result.error);
          setOverrideFieldErrors(result.fieldErrors ?? {});
          notify({ tone: 'error', message: result.error });
          return;
        }

        applySavedMatch(result.data.match);
        closeOverride();
        setBanner({ type: 'success', message: copy.admin.knockout.overrideSaved });
        notify({ tone: 'success', message: copy.admin.knockout.overrideSaved });
        router.refresh();
      }
    });
  };

  const overrideWinnerOptions = useMemo<CustomSelectOption[]>(() => {
    const options: CustomSelectOption[] = [
      { value: '', label: copy.admin.knockout.noWinnerOption },
    ];
    if (!overrideForm) {
      return options;
    }
    for (const teamId of [overrideForm.teamA, overrideForm.teamB]) {
      const team = teamId ? teamsById.get(teamId) : undefined;
      if (team && !options.some((option) => option.value === team.id)) {
        options.push({ value: team.id, label: resolveTeamDisplayLines(team).primaryName });
      }
    }
    return options;
  }, [overrideForm, teamsById]);

  const renderStage = (title: string, codes: readonly KnockoutMatchCode[]) => {
    const stageMatches = codes
      .map((code) => ({
        code,
        match: knockoutByCode.get(code),
        resolved: bracketState.matchesByCode[code],
      }))
      .filter(
        (
          entry,
        ): entry is { code: KnockoutMatchCode; match: MatchRow; resolved: typeof entry.resolved } =>
          entry.match !== undefined,
      );

    if (stageMatches.length === 0) {
      return null;
    }

    return (
      <section className="space-y-2.5">
        <h3 className="font-heading text-sm font-bold text-ink">{title}</h3>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {stageMatches.map(({ match, resolved }) => (
            <KnockoutMatchCard
              key={match.id}
              match={match}
              resolved={resolved}
              teamsById={teamsById}
              onSaveScore={handleSaveScore}
              onOverride={openOverride}
            />
          ))}
        </div>
      </section>
    );
  };

  const hasBracketRows = knockoutByCode.size > 0;

  return (
    <section aria-labelledby={`${baseId}-heading`} className="space-y-5">
      <div className="space-y-1">
        <h2 id={`${baseId}-heading`} className="text-lg font-bold tracking-tight text-ink">
          {copy.admin.knockout.heading}
        </h2>
        <p className="text-xs text-ink-muted">{copy.admin.knockout.subheading}</p>
      </div>

      <div className="overflow-hidden rounded-md border border-border bg-surface-elevated">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-court-navy px-4 py-3 text-xs font-bold text-white">
          <div className="flex items-center gap-2">
            <GitBranch aria-hidden="true" className="h-4 w-4 text-optic-lime" />
            <span>{copy.admin.knockout.mappingHeading}</span>
          </div>
          <span className="inline-flex max-w-full items-center gap-1.5 rounded bg-optic-lime px-2.5 py-1 text-[11px] font-bold leading-snug whitespace-normal break-words text-court-navy">
            <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{copy.admin.knockout.autoSyncBadge}</span>
          </span>
        </div>
        <div className="space-y-4 p-4">
          <p className="rounded border border-emerald-200 border-l-4 border-l-success bg-emerald-50 px-3 py-2 text-xs leading-relaxed font-medium text-ink">
            {copy.admin.knockout.autoSyncDescription}
          </p>

          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {copy.admin.knockout.mappingItems.map((item) => (
              <li
                key={item.code}
                className="flex items-center gap-2.5 rounded border border-border-subtle bg-surface-subtle px-3 py-2 text-sm"
              >
                <span className="font-scoreboard rounded bg-court-navy px-2 py-0.5 text-[11px] font-bold text-optic-lime">
                  {item.code}
                </span>
                <span className="font-medium text-ink">{item.text}</span>
              </li>
            ))}
          </ul>

          <div className="space-y-3 border-t border-border-subtle pt-3">
            <div className="text-xs font-bold text-ink">
              {copy.admin.knockout.manualResyncHeading}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-h-[44px] flex-1 items-start gap-3 rounded border border-border bg-surface px-3 py-2.5">
                <input
                  id={`${baseId}-overwrite`}
                  type="checkbox"
                  checked={overwriteLocked}
                  onChange={(event) => setOverwriteLocked(event.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-border accent-court-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
                />
                <label htmlFor={`${baseId}-overwrite`} className="cursor-pointer space-y-0.5">
                  <span className="block text-xs font-semibold text-ink">
                    {copy.admin.knockout.overwriteLockedLabel}
                  </span>
                  <span className="block text-[11px] text-ink-muted">
                    {copy.admin.knockout.overwriteLockedHint}
                  </span>
                </label>
              </div>

              <button
                type="button"
                onClick={handleSync}
                disabled={isSyncing}
                className={`${ADMIN_SECONDARY_BUTTON_CLASS} w-full shrink-0 sm:w-auto`}
              >
                {isSyncing ? (
                  <>
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                    <span>{copy.admin.knockout.syncing}</span>
                  </>
                ) : (
                  <>
                    <RefreshCw aria-hidden="true" className="h-4 w-4" />
                    <span>{copy.admin.knockout.resyncButton}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {syncSummary ? (
            <div
              role={syncSummary.type === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={`space-y-1 rounded border border-l-4 px-3 py-2 text-xs font-semibold ${
                syncSummary.type === 'success'
                  ? 'border-emerald-200 border-l-success bg-emerald-50 text-success'
                  : 'border-red-200 border-l-danger bg-red-50 text-danger'
              }`}
            >
              {syncSummary.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <InlineFeedback feedback={banner} />

      {hasBracketRows ? (
        <div className="space-y-6">
          {renderStage(copy.knockout.stageTitles.qf, KNOCKOUT_STAGE_CODES.qf)}
          {renderStage(copy.knockout.stageTitles.sf, KNOCKOUT_STAGE_CODES.sf)}
          {renderStage(copy.admin.knockout.stageFinals, KNOCKOUT_STAGE_CODES.finals)}
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-border bg-surface-elevated p-6 text-center text-sm text-ink-muted">
          {copy.admin.knockout.emptyBracket}
        </div>
      )}

      <AdminDialog
        open={overrideMatch !== null && overrideForm !== null && conflict === null}
        onClose={closeOverride}
        busy={isOverriding}
        size="lg"
        title={copy.admin.knockout.overrideModalTitle}
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmitOverride();
        }}
        footer={
          <>
            <button type="button" onClick={closeOverride} className={ADMIN_SECONDARY_BUTTON_CLASS}>
              {copy.common.cancel}
            </button>
            <button type="submit" disabled={isOverriding} className={ADMIN_PRIMARY_BUTTON_CLASS}>
              {isOverriding ? copy.admin.pools.savingButton : copy.admin.knockout.saveOverride}
            </button>
          </>
        }
      >
        {overrideMatch && overrideForm ? (
          <>
            <div className="rounded border border-border-subtle bg-surface-subtle px-3 py-2">
              <div className="text-sm font-bold text-ink">{overrideMatch.label}</div>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                {copy.admin.knockout.overrideModalDescription}
              </p>
            </div>

            {overrideError ? (
              <div
                role="alert"
                className="rounded border border-red-200 border-l-4 border-l-danger bg-red-50 px-3 py-2 text-xs font-medium text-danger"
              >
                {overrideError}
              </div>
            ) : null}

            <div className="space-y-1">
              <label htmlFor={`${baseId}-ov-a`} className="block text-xs font-semibold text-ink">
                {copy.admin.knockout.teamALabel}
              </label>
              <CustomSelect
                id={`${baseId}-ov-a`}
                value={overrideForm.teamA}
                options={teamOptions}
                onChange={(next) =>
                  setOverrideForm({
                    ...overrideForm,
                    teamA: next,
                    winner:
                      next === overrideForm.winner || overrideForm.winner === overrideForm.teamB
                        ? overrideForm.winner
                        : '',
                  })
                }
                ariaInvalid={Boolean(overrideFieldErrors.teamAId)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor={`${baseId}-ov-b`} className="block text-xs font-semibold text-ink">
                {copy.admin.knockout.teamBLabel}
              </label>
              <CustomSelect
                id={`${baseId}-ov-b`}
                value={overrideForm.teamB}
                options={teamOptions}
                onChange={(next) =>
                  setOverrideForm({
                    ...overrideForm,
                    teamB: next,
                    winner:
                      next === overrideForm.winner || overrideForm.winner === overrideForm.teamA
                        ? overrideForm.winner
                        : '',
                  })
                }
                ariaInvalid={Boolean(overrideFieldErrors.teamBId)}
              />
              {overrideFieldErrors.teamBId ? (
                <p className="text-[11px] font-medium text-danger">{overrideFieldErrors.teamBId}</p>
              ) : null}
            </div>

            <div className="space-y-1">
              <label htmlFor={`${baseId}-ov-w`} className="block text-xs font-semibold text-ink">
                {copy.admin.knockout.winnerLabel}
              </label>
              <CustomSelect
                id={`${baseId}-ov-w`}
                value={overrideForm.winner}
                options={overrideWinnerOptions}
                onChange={(next) => setOverrideForm({ ...overrideForm, winner: next })}
                ariaInvalid={Boolean(overrideFieldErrors.winnerTeamId)}
              />
              {overrideFieldErrors.winnerTeamId ? (
                <p className="text-[11px] font-medium text-danger">
                  {overrideFieldErrors.winnerTeamId}
                </p>
              ) : null}
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={overrideForm.locked}
              onClick={() => setOverrideForm({ ...overrideForm, locked: !overrideForm.locked })}
              className={`flex min-h-[44px] w-full items-start gap-3 rounded border px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-court-blue ${
                overrideForm.locked
                  ? 'border-court-navy bg-court-navy text-white'
                  : 'border-border bg-surface-elevated text-ink'
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  overrideForm.locked ? 'bg-optic-lime' : 'bg-surface-muted'
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full bg-court-navy transition-transform ${
                    overrideForm.locked ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
              <span className="space-y-0.5">
                <span className="block text-xs font-bold">{copy.admin.knockout.lockLabel}</span>
                <span
                  className={`block text-[11px] ${
                    overrideForm.locked ? 'text-slate-300' : 'text-ink-muted'
                  }`}
                >
                  {copy.admin.knockout.lockHint}
                </span>
              </span>
            </button>

            <div className="space-y-1">
              <label
                htmlFor={`${baseId}-ov-reason`}
                className="block text-xs font-semibold text-ink"
              >
                {copy.admin.knockout.overrideReasonLabel}
              </label>
              <input
                id={`${baseId}-ov-reason`}
                type="text"
                value={overrideForm.reason}
                placeholder={copy.admin.knockout.overrideReasonPlaceholder}
                onChange={(event) =>
                  setOverrideForm({ ...overrideForm, reason: event.target.value })
                }
                aria-invalid={Boolean(overrideFieldErrors.overrideReason)}
                className={ADMIN_INPUT_CLASS}
              />
              {overrideFieldErrors.overrideReason ? (
                <p className="text-[11px] font-medium text-danger">
                  {overrideFieldErrors.overrideReason}
                </p>
              ) : null}
            </div>
          </>
        ) : null}
      </AdminDialog>

      <AdminDialog
        open={confirmForceSync}
        onClose={() => setConfirmForceSync(false)}
        busy={isSyncing}
        tone="danger"
        title={copy.admin.knockout.forceSyncConfirmTitle}
        footer={
          <>
            <button
              type="button"
              data-autofocus
              onClick={() => setConfirmForceSync(false)}
              disabled={isSyncing}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              {copy.common.cancel}
            </button>
            <button
              type="button"
              onClick={executeSync}
              disabled={isSyncing}
              className={ADMIN_DANGER_BUTTON_CLASS}
            >
              {isSyncing ? (
                <>
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                  <span>{copy.admin.knockout.syncing}</span>
                </>
              ) : (
                <span>{copy.admin.knockout.forceSyncConfirmButton}</span>
              )}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-muted">
          {copy.admin.knockout.forceSyncConfirmMessage}
        </p>
      </AdminDialog>

      <AdminDialog
        open={conflict !== null}
        onClose={() => setConflict(null)}
        busy={isConfirming}
        tone="warning"
        title={copy.admin.matches.downstreamWarningTitle}
        footer={
          <>
            <button
              type="button"
              data-autofocus
              onClick={() => setConflict(null)}
              disabled={isConfirming}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              {copy.common.cancel}
            </button>
            <button
              type="button"
              onClick={handleConfirmConflict}
              disabled={isConfirming}
              className={ADMIN_PRIMARY_BUTTON_CLASS}
            >
              {isConfirming ? (
                <>
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                  <span>{copy.admin.pools.savingButton}</span>
                </>
              ) : (
                <span>{copy.admin.matches.downstreamConfirmButton}</span>
              )}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-muted">
          {copy.admin.matches.downstreamWarningMessage}
        </p>
        {conflict ? (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-ink">
              {copy.admin.matches.downstreamAffectedLabel}
            </div>
            <ul className="space-y-1.5">
              {conflict.affectedCodes.map((code) => (
                <li
                  key={code}
                  className="flex items-center gap-2.5 rounded border border-border-subtle bg-surface-subtle px-3 py-2 text-sm"
                >
                  <span className="font-scoreboard rounded bg-court-navy px-2 py-0.5 text-[11px] font-bold text-optic-lime">
                    {code}
                  </span>
                  <span className="font-medium text-ink">
                    {knockoutByCode.get(code as KnockoutMatchCode)?.label ?? code}
                  </span>
                </li>
              ))}
            </ul>
            {conflict.lockedCodes.length > 0 ? (
              <p className="text-[11px] text-ink-muted">
                {formatMessage(copy.admin.matches.downstreamLockedNote, {
                  codes: conflict.lockedCodes.join(', '),
                })}
              </p>
            ) : null}
          </div>
        ) : null}
      </AdminDialog>
    </section>
  );
}
