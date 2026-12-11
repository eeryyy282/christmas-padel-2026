'use client';

import { ClipboardCheck, Loader2, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useState, useTransition } from 'react';
import { formatMessage } from '@/i18n/format';
import { id as copy } from '@/i18n/id';
import { deletePoolMatchesAction, generatePoolRoundRobinAction } from '@/lib/actions/matches';
import { extractMatchNumber } from '@/lib/public-helpers';
import type { TournamentSnapshot } from '@/lib/queries/tournament-shared';
import type { MatchRow, PoolRow, TeamRow } from '@/lib/supabase/types';
import { comparePoolsByCode } from '@/lib/tournament-engine';
import {
  ADMIN_DANGER_BUTTON_CLASS,
  ADMIN_GOLD_ON_PINE_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDialog,
} from './admin-dialog';
import { useAdminToast } from './admin-toast';
import { GroupFixtureRow } from './group-fixture-row';
import { expectedFixtureCount } from './pool-card';
import { InlineFeedback, type FeedbackState } from './scoreboard-controls';

interface GroupScoresManagerProps {
  snapshot: TournamentSnapshot;
  initialPoolId?: string | null;
  onPoolFilterChange?: (poolId: string | null) => void;
}

type ScoreStatusFilter = 'all' | 'pending' | 'completed';

interface DeleteMatchesTarget {
  poolId: string;
  poolName: string;
  needsForce: boolean;
  warning: string | null;
}

const FILTER_ALL = 'all';

function isMatchFinished(match: MatchRow): boolean {
  return match.status === 'completed' || match.status === 'walkover';
}

export function GroupScoresManager({
  snapshot,
  initialPoolId = null,
  onPoolFilterChange,
}: GroupScoresManagerProps) {
  const router = useRouter();
  const baseId = useId();
  const { notify } = useAdminToast();
  const tournamentId = snapshot.tournament.id;

  const [pools, setPools] = useState<PoolRow[]>(snapshot.pools);
  const [teams, setTeams] = useState<TeamRow[]>(snapshot.teams);
  const [matches, setMatches] = useState<MatchRow[]>(snapshot.matches);

  useEffect(() => {
    setPools(snapshot.pools);
    setTeams(snapshot.teams);
    setMatches(snapshot.matches);
  }, [snapshot.pools, snapshot.teams, snapshot.matches]);

  const [poolFilter, setPoolFilter] = useState<string>(initialPoolId ?? FILTER_ALL);
  const [statusFilter, setStatusFilter] = useState<ScoreStatusFilter>('all');
  const [banner, setBanner] = useState<FeedbackState | null>(null);
  const [generatingPoolId, setGeneratingPoolId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteMatchesTarget | null>(null);

  const [isGenerating, startGenerate] = useTransition();
  const [isDeleting, startDelete] = useTransition();

  useEffect(() => {
    setPoolFilter(initialPoolId ?? FILTER_ALL);
  }, [initialPoolId]);

  const handleSelectPoolFilter = (nextFilter: string) => {
    setPoolFilter(nextFilter);
    onPoolFilterChange?.(nextFilter === FILTER_ALL ? null : nextFilter);
  };

  const sortedPools = useMemo(() => [...pools].sort(comparePoolsByCode), [pools]);
  const teamsById = useMemo(() => new Map(teams.map((team) => [team.id, team])), [teams]);
  const knownPoolIds = useMemo(() => new Set(pools.map((pool) => pool.id)), [pools]);

  const groupMatches = useMemo(() => matches.filter((match) => match.stage === 'group'), [matches]);

  const matchesByPoolId = useMemo(() => {
    const map = new Map<string, MatchRow[]>();
    for (const match of groupMatches) {
      if (!match.pool_id) {
        continue;
      }
      const list = map.get(match.pool_id);
      if (list) {
        list.push(match);
      } else {
        map.set(match.pool_id, [match]);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.sort_order - b.sort_order);
    }
    return map;
  }, [groupMatches]);

  const totalCompleted = useMemo(() => groupMatches.filter(isMatchFinished).length, [groupMatches]);

  const activePoolFilter =
    poolFilter === FILTER_ALL || knownPoolIds.has(poolFilter) ? poolFilter : FILTER_ALL;

  const visiblePools =
    activePoolFilter === FILTER_ALL
      ? sortedPools
      : sortedPools.filter((pool) => pool.id === activePoolFilter);

  const handleMatchSaved = useCallback(
    (saved: MatchRow) => {
      setMatches((current) => current.map((match) => (match.id === saved.id ? saved : match)));
      router.refresh();
    },
    [router],
  );

  const handleGenerateFixtures = (pool: PoolRow) => {
    setBanner(null);
    setGeneratingPoolId(pool.id);

    startGenerate(async () => {
      const result = await generatePoolRoundRobinAction({ tournamentId, poolId: pool.id });
      setGeneratingPoolId(null);

      if (!result.ok) {
        setBanner({ type: 'error', message: result.error });
        notify({ tone: 'error', message: result.error });
        return;
      }

      const { insertedCount, totalCount } = result.data;
      const message =
        insertedCount > 0
          ? formatMessage(copy.admin.pools.fixturesGenerated, {
              inserted: insertedCount,
              total: totalCount,
            })
          : formatMessage(copy.admin.pools.fixturesAlreadyComplete, { total: totalCount });

      setBanner({ type: 'success', message });
      notify({ tone: 'success', message });
      router.refresh();
    });
  };

  const handleConfirmDeleteMatches = () => {
    if (!deleteTarget) {
      return;
    }
    const target = deleteTarget;

    startDelete(async () => {
      const result = await deletePoolMatchesAction({
        tournamentId,
        poolId: target.poolId,
        force: target.needsForce,
      });

      if (!result.ok) {
        if (result.requiresConfirmation) {
          setDeleteTarget({ ...target, needsForce: true, warning: result.error });
          notify({ tone: 'warning', message: result.error });
          return;
        }
        setDeleteTarget(null);
        setBanner({ type: 'error', message: result.error });
        notify({ tone: 'error', message: result.error });
        return;
      }

      setMatches((current) =>
        current.filter((match) => !(match.stage === 'group' && match.pool_id === target.poolId)),
      );
      setDeleteTarget(null);
      const message = formatMessage(copy.admin.pools.poolMatchesDeleted, {
        count: result.data.deletedCount,
      });
      setBanner({ type: 'success', message });
      notify({ tone: 'success', message });
      router.refresh();
    });
  };

  const statusFilterOptions: ReadonlyArray<{ key: ScoreStatusFilter; label: string }> = [
    { key: 'all', label: copy.admin.groupScores.statusFilters.all },
    { key: 'pending', label: copy.admin.groupScores.statusFilters.pending },
    { key: 'completed', label: copy.admin.groupScores.statusFilters.completed },
  ];

  return (
    <section aria-labelledby={`${baseId}-heading`} className="space-y-4">
      {/* Header & Overall Completion Pill */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 id={`${baseId}-heading`} className="text-lg font-bold tracking-tight text-ink">
            {copy.admin.groupScores.heading}
          </h2>
          <p className="text-xs text-ink-muted">{copy.admin.groupScores.subheading}</p>
        </div>

        <div className="inline-flex min-h-[38px] shrink-0 items-center gap-2 self-start rounded-md border border-pine-border bg-pine px-3 py-1.5 text-xs font-bold text-white">
          <ClipboardCheck aria-hidden="true" className="h-4 w-4 text-champagne" />
          <span className="font-scoreboard text-champagne">
            {formatMessage(copy.admin.groupScores.overallProgressLabel, {
              done: totalCompleted,
              total: groupMatches.length,
            })}
          </span>
        </div>
      </div>

      {/* Pool & Status Filter Controls */}
      <div className="space-y-3 rounded-md border border-border bg-surface-elevated p-3.5">
        <div
          role="group"
          aria-label={copy.admin.groupScores.poolFilterAria}
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={activePoolFilter === FILTER_ALL}
            onClick={() => handleSelectPoolFilter(FILTER_ALL)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded border px-3.5 text-xs font-bold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-court-blue ${
              activePoolFilter === FILTER_ALL
                ? 'border-court-navy bg-court-navy text-optic-lime'
                : 'border-border bg-surface-elevated text-ink-muted hover:border-court-navy/40 hover:text-ink'
            }`}
          >
            <span>{copy.admin.pools.filterAll}</span>
            <span
              className={`font-scoreboard rounded px-1.5 py-0.5 text-[11px] ${
                activePoolFilter === FILTER_ALL
                  ? 'bg-pine-elevated text-champagne'
                  : 'bg-surface-subtle text-ink'
              }`}
            >
              {totalCompleted}/{groupMatches.length}
            </span>
          </button>

          {sortedPools.map((pool) => {
            const poolMatches = matchesByPoolId.get(pool.id) ?? [];
            const done = poolMatches.filter(isMatchFinished).length;
            const isActive = activePoolFilter === pool.id;

            return (
              <button
                key={pool.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleSelectPoolFilter(pool.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded border px-3.5 text-xs font-bold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-court-blue ${
                  isActive
                    ? 'border-court-navy bg-court-navy text-optic-lime'
                    : 'border-border bg-surface-elevated text-ink-muted hover:border-court-navy/40 hover:text-ink'
                }`}
              >
                <span>{pool.name}</span>
                <span
                  className={`font-scoreboard rounded px-1.5 py-0.5 text-[11px] ${
                    isActive ? 'bg-pine-elevated text-champagne' : 'bg-surface-subtle text-ink'
                  }`}
                >
                  {done}/{poolMatches.length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
          <div
            role="group"
            aria-label={copy.admin.groupScores.statusFilterAria}
            className="flex flex-wrap gap-1.5"
          >
            {statusFilterOptions.map((option) => {
              const isActive = statusFilter === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setStatusFilter(option.key)}
                  className={`inline-flex min-h-[44px] items-center rounded border px-3.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-court-blue ${
                    isActive
                      ? 'border-pine bg-pine text-white'
                      : 'border-border bg-surface-subtle text-ink-muted hover:border-pine/40 hover:text-ink'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <InlineFeedback feedback={banner} />

      {sortedPools.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-surface-elevated p-6 text-center text-sm text-ink-muted">
          {copy.admin.groupScores.emptyNoPools}
        </div>
      ) : (
        <div className="space-y-5">
          {visiblePools.map((pool) => {
            const poolTeams = teams.filter((team) => team.pool_id === pool.id);
            const poolMatches = matchesByPoolId.get(pool.id) ?? [];
            const doneCount = poolMatches.filter(isMatchFinished).length;
            const expectedTotal = expectedFixtureCount(poolTeams.length);
            const missingCount = Math.max(0, expectedTotal - poolMatches.length);
            const isPoolGenerating = isGenerating && generatingPoolId === pool.id;

            const filteredMatches = poolMatches.filter((match) => {
              if (statusFilter === 'pending') {
                return !isMatchFinished(match);
              }
              if (statusFilter === 'completed') {
                return isMatchFinished(match);
              }
              return true;
            });

            return (
              <section
                key={pool.id}
                aria-label={pool.name}
                className="rounded-md border border-border bg-surface-elevated"
              >
                <header className="flex flex-wrap items-center justify-between gap-3 rounded-t-[calc(var(--radius-md)-1px)] bg-court-navy px-4 py-3 text-white">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-heading text-base font-bold text-white">{pool.name}</h3>
                    <span className="font-scoreboard rounded border border-white/20 bg-court-navy-elevated px-2 py-0.5 text-[11px] font-semibold text-optic-lime">
                      {doneCount}/{poolMatches.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {poolTeams.length >= 2 && missingCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => handleGenerateFixtures(pool)}
                        disabled={isPoolGenerating}
                        className={ADMIN_GOLD_ON_PINE_BUTTON_CLASS}
                      >
                        {isPoolGenerating ? (
                          <>
                            <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                            <span>{copy.admin.pools.generating}</span>
                          </>
                        ) : (
                          <span>
                            {poolMatches.length === 0
                              ? formatMessage(copy.admin.pools.generateFixturesCount, {
                                  count: expectedTotal,
                                })
                              : formatMessage(copy.admin.pools.completeFixturesCount, {
                                  count: missingCount,
                                })}
                          </span>
                        )}
                      </button>
                    ) : null}

                    {poolMatches.length > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            poolId: pool.id,
                            poolName: pool.name,
                            needsForce: false,
                            warning: null,
                          })
                        }
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded border border-white/20 bg-court-navy-elevated px-3 text-xs font-semibold text-rose-200 transition-colors hover:border-rose-300 hover:text-white focus-visible:outline-2 focus-visible:outline-optic-lime"
                      >
                        <Trash2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        <span>{copy.admin.pools.deleteMatchesButton}</span>
                      </button>
                    ) : null}
                  </div>
                </header>

                <div className="p-4">
                  {poolMatches.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 rounded border border-dashed border-border bg-surface-subtle/50 px-4 py-6 text-center">
                      <p className="text-xs text-ink-muted">
                        {copy.admin.groupScores.emptyPoolFixtures}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleGenerateFixtures(pool)}
                        disabled={isPoolGenerating || poolTeams.length < 2}
                        className={ADMIN_GOLD_ON_PINE_BUTTON_CLASS}
                      >
                        {isPoolGenerating ? (
                          <>
                            <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                            <span>{copy.admin.pools.generating}</span>
                          </>
                        ) : (
                          <span>
                            {poolTeams.length < 2
                              ? copy.admin.pools.generateNeedTeams
                              : copy.admin.groupScores.generateQuickButton}
                          </span>
                        )}
                      </button>
                    </div>
                  ) : filteredMatches.length === 0 ? (
                    <p className="rounded border border-dashed border-border px-4 py-5 text-center text-xs text-ink-muted">
                      {copy.admin.groupScores.emptyFilteredMatches}
                    </p>
                  ) : (
                    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {filteredMatches.map((match, idx) => (
                        <GroupFixtureRow
                          key={match.id}
                          match={match}
                          teamsById={teamsById}
                          onSaved={handleMatchSaved}
                          matchNumber={extractMatchNumber(match.match_code, idx + 1)}
                          poolName={pool.name}
                        />
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <AdminDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        busy={isDeleting}
        tone="danger"
        title={copy.admin.pools.deleteMatchesConfirmTitle}
        footer={
          <>
            <button
              type="button"
              data-autofocus
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              {copy.common.cancel}
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteMatches}
              disabled={isDeleting}
              className={ADMIN_DANGER_BUTTON_CLASS}
            >
              {isDeleting
                ? copy.admin.pools.deletingButton
                : deleteTarget?.needsForce
                  ? copy.admin.pools.forceDeleteMatchesButton
                  : copy.admin.pools.confirmDeleteMatchesButton}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-muted">
          {deleteTarget?.warning ?? copy.admin.pools.deleteMatchesSimpleMessage}
        </p>
        {deleteTarget ? (
          <div className="rounded border border-border-subtle bg-surface-subtle px-3 py-2 text-sm font-bold text-ink">
            {deleteTarget.poolName}
          </div>
        ) : null}
      </AdminDialog>
    </section>
  );
}
