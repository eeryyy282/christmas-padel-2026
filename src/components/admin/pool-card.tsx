'use client';

import { ClipboardCheck, Loader2, Pencil, Settings2, Trash2, UserPlus } from 'lucide-react';
import { Fragment, useId } from 'react';
import { formatMessage } from '@/i18n/format';
import { id as copy } from '@/i18n/id';
import { formatGamePercentage, resolveTeamDisplayLines } from '@/lib/public-helpers';
import type { MatchRow, PoolRow, TeamRow } from '@/lib/supabase/types';
import type { PoolStandingEntry } from '@/lib/tournament-engine';
import { ADMIN_GOLD_ON_PINE_BUTTON_CLASS, ADMIN_PRIMARY_BUTTON_CLASS } from './admin-dialog';

export interface PoolCardProps {
  pool: PoolRow;
  teams: readonly TeamRow[];
  standings: readonly PoolStandingEntry[];
  matches: readonly MatchRow[];
  isGenerating: boolean;
  onEditPool: (pool: PoolRow) => void;
  onDeletePool: (pool: PoolRow) => void;
  onAddTeam: (pool: PoolRow) => void;
  onEditTeam: (team: TeamRow) => void;
  onManualTeam: (team: TeamRow) => void;
  onDeleteTeam: (team: TeamRow) => void;
  onGenerateFixtures: (pool: PoolRow) => void;
  onDeletePoolMatches: (pool: PoolRow) => void;
  onOpenPoolScores: (pool: PoolRow) => void;
}

export function expectedFixtureCount(teamCount: number): number {
  return teamCount < 2 ? 0 : (teamCount * (teamCount - 1)) / 2;
}

export function countMissingPoolFixtures(
  teams: readonly TeamRow[],
  poolMatches: readonly MatchRow[],
): { expectedTotal: number; missingCount: number } {
  const expectedTotal = expectedFixtureCount(teams.length);
  if (expectedTotal === 0) {
    return { expectedTotal: 0, missingCount: 0 };
  }

  const teamIds = new Set(teams.map((team) => team.id));
  const coveredPairs = new Set<string>();
  for (const match of poolMatches) {
    const a = match.team_a_id;
    const b = match.team_b_id;
    if (a && b && a !== b && teamIds.has(a) && teamIds.has(b)) {
      coveredPairs.add(a < b ? `${a}::${b}` : `${b}::${a}`);
    }
  }

  return {
    expectedTotal,
    missingCount: Math.max(0, expectedTotal - coveredPairs.size),
  };
}

const ICON_BUTTON_CLASS =
  'inline-flex h-11 min-h-[44px] w-11 shrink-0 items-center justify-center rounded border border-white/15 bg-court-navy-elevated text-slate-200 transition-colors hover:border-optic-lime hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-optic-lime';

const TEAM_ACTION_CLASS =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded border px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-court-blue';

const MOBILE_TEAM_ACTION_CLASS =
  'inline-flex min-h-[44px] w-full items-center justify-center gap-1 whitespace-nowrap rounded border px-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-court-blue';

export function PoolCard({
  pool,
  teams,
  standings,
  matches,
  isGenerating,
  onEditPool,
  onDeletePool,
  onAddTeam,
  onEditTeam,
  onManualTeam,
  onDeleteTeam,
  onGenerateFixtures,
  onDeletePoolMatches,
  onOpenPoolScores,
}: PoolCardProps) {
  const headingId = useId();

  const poolMatches = [...matches].sort((a, b) => a.sort_order - b.sort_order);
  const completedCount = poolMatches.filter(
    (match) => match.status === 'completed' || match.status === 'walkover',
  ).length;
  const { expectedTotal, missingCount } = countMissingPoolFixtures(teams, poolMatches);
  const progressPercent =
    poolMatches.length > 0 ? Math.round((completedCount / poolMatches.length) * 100) : 0;

  let generateLabel: string = formatMessage(copy.admin.pools.generateFixturesCount, {
    count: expectedTotal,
  });
  if (teams.length < 2) {
    generateLabel = copy.admin.pools.generateNeedTeams;
  } else if (poolMatches.length > 0 && missingCount === 0) {
    generateLabel = copy.admin.pools.fixturesComplete;
  } else if (poolMatches.length > 0) {
    generateLabel = formatMessage(copy.admin.pools.completeFixturesCount, { count: missingCount });
  }

  const generateDisabled =
    isGenerating || teams.length < 2 || (poolMatches.length > 0 && missingCount === 0);

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-md border border-border bg-surface-elevated"
    >
      <header className="space-y-3 rounded-t-[calc(var(--radius-md)-1px)] bg-court-navy px-4 py-3.5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="font-heading inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-pine-border bg-pine-elevated text-xs font-bold leading-none text-champagne"
            >
              {pool.code}
            </span>
            <div className="min-w-0">
              <h3 id={headingId} className="truncate font-heading text-base font-bold text-white">
                {pool.name}
              </h3>
              <p className="mt-0.5 text-xs text-slate-300">
                {formatMessage(copy.admin.pools.teamsCount, { count: teams.length })}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEditPool(pool)}
              aria-label={`${copy.admin.pools.editPoolAria} ${pool.name}`}
              className={ICON_BUTTON_CLASS}
            >
              <Pencil aria-hidden="true" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDeletePool(pool)}
              aria-label={`${copy.admin.pools.deletePoolAria} ${pool.name}`}
              className={`${ICON_BUTTON_CLASS} hover:border-red-300 hover:text-red-200`}
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div
            role="progressbar"
            aria-label={copy.admin.pools.progressAria}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
            className="h-2 overflow-hidden rounded-full bg-white/15"
          >
            <div
              className="h-full rounded-full bg-optic-lime transition-[width] duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="font-scoreboard text-[11px] text-slate-300">
            {formatMessage(copy.admin.pools.progressLabel, {
              done: completedCount,
              total: poolMatches.length,
            })}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onGenerateFixtures(pool)}
          disabled={generateDisabled}
          className={`${ADMIN_GOLD_ON_PINE_BUTTON_CLASS} w-full`}
        >
          {isGenerating ? (
            <>
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
              <span>{copy.admin.pools.generating}</span>
            </>
          ) : (
            <span>{generateLabel}</span>
          )}
        </button>
      </header>

      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-bold text-ink">{copy.admin.pools.teamsHeading}</h4>
          <button
            type="button"
            onClick={() => onAddTeam(pool)}
            className={`${TEAM_ACTION_CLASS} border-border bg-surface-elevated text-court-blue hover:bg-surface-subtle`}
          >
            <UserPlus aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{copy.admin.pools.addTeam}</span>
          </button>
        </div>

        {standings.length === 0 ? (
          <p className="rounded border border-dashed border-border px-3 py-4 text-center text-xs text-ink-muted">
            {copy.admin.pools.emptyTeams}
          </p>
        ) : (
          <>
            {/* Mobile (< md): Structured team cards with uniform 3-column action bar */}
            <ul className="space-y-2.5 md:hidden">
              {standings.map((entry) => {
                const team = teams.find((item) => item.id === entry.teamId);
                if (!team) {
                  return null;
                }
                const teamLines = resolveTeamDisplayLines(team);

                return (
                  <li
                    key={team.id}
                    className="space-y-2.5 rounded-md border border-border-subtle bg-surface-subtle/60 p-3"
                  >
                    <div className="flex flex-col gap-2 min-[380px]:flex-row min-[380px]:items-start min-[380px]:justify-between">
                      <div className="flex min-w-0 flex-1 items-start gap-2">
                        <span className="font-scoreboard mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-court-navy text-xs font-bold text-optic-lime">
                          {entry.rank}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-ink">
                              {teamLines.primaryName}
                            </span>
                            {team.slot_number !== null ? (
                              <span className="font-scoreboard shrink-0 rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                                {formatMessage(copy.admin.pools.slotBadge, {
                                  n: team.slot_number,
                                })}
                              </span>
                            ) : null}
                            {entry.isManualOverride ? (
                              <span className="shrink-0 rounded bg-court-navy px-2 py-0.5 text-[10px] font-bold text-optic-lime">
                                {copy.pools.badges.manualOverride}
                              </span>
                            ) : null}
                          </div>
                          {teamLines.secondaryPlayers ? (
                            <div className="mt-0.5 truncate text-[11px] text-ink-muted">
                              {teamLines.secondaryPlayers}
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <dl className="grid shrink-0 grid-cols-4 gap-1.5 rounded border border-border-subtle bg-surface-elevated px-2 py-1 text-center">
                        <div>
                          <dt className="text-[10px] font-medium text-ink-muted">
                            {copy.pools.columns.played}
                          </dt>
                          <dd className="font-scoreboard text-xs font-semibold text-ink">
                            {entry.played}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-medium text-ink-muted">
                            {copy.pools.columns.wins}
                          </dt>
                          <dd className="font-scoreboard text-xs font-bold text-ink">
                            {entry.wins}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-medium text-ink-muted">
                            {copy.pools.columns.losses}
                          </dt>
                          <dd className="font-scoreboard text-xs font-semibold text-ink">
                            {entry.losses}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-medium text-ink-muted">
                            {copy.pools.columns.gamePercentage}
                          </dt>
                          <dd className="font-scoreboard text-xs font-semibold text-ink">
                            {formatGamePercentage(entry.gamePercentage)}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => onEditTeam(team)}
                        className={`${MOBILE_TEAM_ACTION_CLASS} border-border bg-surface-elevated text-court-blue hover:bg-surface-subtle`}
                      >
                        <Pencil aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        <span>{copy.common.edit}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onManualTeam(team)}
                        className={`${MOBILE_TEAM_ACTION_CLASS} border-court-navy bg-court-navy text-white hover:bg-court-navy-elevated`}
                      >
                        <Settings2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        <span>{copy.admin.pools.manualShortButton}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTeam(team)}
                        className={`${MOBILE_TEAM_ACTION_CLASS} border-red-200 bg-red-50 text-danger hover:bg-red-100 focus-visible:outline-danger`}
                      >
                        <Trash2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        <span>{copy.common.delete}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Desktop (>= md): Structured standings table with single-row non-wrapping action bar */}
            <div className="hidden md:block">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">{`${copy.admin.pools.teamsHeading} ${pool.name}`}</caption>
                <thead>
                  <tr className="border-b border-border text-[11px] font-semibold text-ink-muted">
                    <th scope="col" className="w-8 py-2 pr-1">
                      {copy.pools.columns.rank}
                    </th>
                    <th scope="col" className="py-2 pr-2">
                      {copy.pools.columns.pair}
                    </th>
                    <th scope="col" className="w-9 py-2 text-center">
                      {copy.pools.columns.played}
                    </th>
                    <th scope="col" className="w-9 py-2 text-center">
                      {copy.pools.columns.wins}
                    </th>
                    <th scope="col" className="w-9 py-2 text-center">
                      {copy.pools.columns.losses}
                    </th>
                    <th scope="col" className="w-16 py-2 text-right">
                      {copy.pools.columns.gamePercentage}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((entry) => {
                    const team = teams.find((item) => item.id === entry.teamId);
                    if (!team) {
                      return null;
                    }
                    const teamLines = resolveTeamDisplayLines(team);

                    return (
                      <Fragment key={team.id}>
                        <tr className="align-top">
                          <td className="font-scoreboard pb-1.5 pt-3 pr-1 text-sm font-bold text-ink">
                            {entry.rank}
                          </td>
                          <td className="pb-1.5 pt-3 pr-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-ink">
                                {teamLines.primaryName}
                              </span>
                              {team.slot_number !== null ? (
                                <span className="font-scoreboard rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                                  {formatMessage(copy.admin.pools.slotBadge, {
                                    n: team.slot_number,
                                  })}
                                </span>
                              ) : null}
                              {entry.isManualOverride ? (
                                <span className="rounded bg-court-navy px-2 py-0.5 text-[10px] font-bold text-optic-lime">
                                  {copy.pools.badges.manualOverride}
                                </span>
                              ) : null}
                            </div>
                            {teamLines.secondaryPlayers ? (
                              <div className="mt-0.5 text-[11px] text-ink-muted">
                                {teamLines.secondaryPlayers}
                              </div>
                            ) : null}
                          </td>
                          <td className="font-scoreboard pb-1.5 pt-3 text-center text-sm text-ink">
                            {entry.played}
                          </td>
                          <td className="font-scoreboard pb-1.5 pt-3 text-center text-sm font-bold text-ink">
                            {entry.wins}
                          </td>
                          <td className="font-scoreboard pb-1.5 pt-3 text-center text-sm text-ink">
                            {entry.losses}
                          </td>
                          <td className="font-scoreboard pb-1.5 pt-3 text-right text-sm font-semibold text-ink">
                            {formatGamePercentage(entry.gamePercentage)}
                          </td>
                        </tr>
                        <tr className="border-b border-border-subtle last:border-b-0">
                          <td colSpan={6} className="pb-3 pt-1">
                            <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onEditTeam(team)}
                                className={`${TEAM_ACTION_CLASS} border-border bg-surface-elevated text-court-blue hover:bg-surface-subtle`}
                              >
                                <Pencil aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                                <span>{copy.common.edit}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onManualTeam(team)}
                                className={`${TEAM_ACTION_CLASS} border-court-navy bg-court-navy text-white hover:bg-court-navy-elevated`}
                              >
                                <Settings2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                                <span>{copy.admin.pools.manualButton}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteTeam(team)}
                                className={`${TEAM_ACTION_CLASS} border-red-200 bg-red-50 text-danger hover:bg-red-100 focus-visible:outline-danger`}
                              >
                                <Trash2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                                <span>{copy.common.delete}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {poolMatches.length > 0 ? (
        <footer className="flex flex-wrap items-center justify-between gap-2 rounded-b-[calc(var(--radius-md)-1px)] border-t border-border-subtle bg-surface-subtle px-4 py-3">
          <button
            type="button"
            onClick={() => onOpenPoolScores(pool)}
            className={`${ADMIN_PRIMARY_BUTTON_CLASS} flex-1 sm:flex-initial`}
          >
            <ClipboardCheck aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{copy.admin.pools.openPoolScoresButton}</span>
            <span className="font-scoreboard rounded bg-pine-elevated px-1.5 py-0.5 text-[11px] text-champagne">
              {completedCount}/{poolMatches.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onDeletePoolMatches(pool)}
            className={`${TEAM_ACTION_CLASS} border-red-200 bg-red-50 text-danger hover:bg-red-100 focus-visible:outline-danger`}
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span>{copy.admin.pools.deleteMatchesButton}</span>
          </button>
        </footer>
      ) : null}
    </section>
  );
}
