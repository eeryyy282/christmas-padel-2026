'use client';

import { useId, useMemo } from 'react';
import { id as copy } from '@/i18n/id';
import {
  buildTeamsByIdMap,
  formatPlayerPairSubtitle,
  formatSignedDiff,
  getPoolMatchesSummary,
  resolveMatchTeamDisplay,
} from '@/lib/public-helpers';
import type { MatchStatus, TeamRow } from '@/lib/supabase/types';
import { poolHasStandingActivity, type PoolWithStandings } from '@/lib/tournament-engine';
import { useTournament } from './tournament-provider';

const MATCH_STATUS_META: Record<MatchStatus, { label: string; className: string }> = {
  scheduled: {
    label: copy.knockout.matchStatus.scheduled,
    className: 'bg-surface-muted font-medium text-ink-muted',
  },
  ongoing: {
    label: copy.knockout.matchStatus.ongoing,
    className: 'bg-optic-lime font-bold text-court-navy',
  },
  completed: {
    label: copy.knockout.matchStatus.completed,
    className: 'bg-emerald-50 font-semibold text-success border border-emerald-200',
  },
  walkover: {
    label: copy.knockout.matchStatus.walkover,
    className: 'bg-amber-50 font-semibold text-warning border border-amber-200',
  },
};

function PoolCard({
  poolData,
  teamsById,
  matches,
}: {
  poolData: PoolWithStandings;
  teamsById: ReadonlyMap<string, TeamRow>;
  matches: ReturnType<typeof getPoolMatchesSummary>;
}) {
  const { pool, standings } = poolData;
  const expectedTotal = matches.totalCount > 0 ? matches.totalCount : 6;
  const showQualificationMarkers = poolHasStandingActivity(poolData) || matches.completedCount > 0;

  return (
    <article className="flex flex-col overflow-hidden rounded-md border border-border bg-surface-elevated">
      <header className="flex items-center justify-between gap-2 bg-court-navy px-4 py-3 text-white">
        <h3 className="text-base font-bold tracking-tight text-white">{pool.name}</h3>
        <span
          className={`font-scoreboard text-xs font-semibold ${
            matches.completedCount > 0 ? 'text-optic-lime' : 'text-slate-300'
          }`}
        >
          {matches.completedCount}/{expectedTotal} {copy.pools.matchesProgressLabel}
        </span>
      </header>

      <div className="flex-1 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            {copy.pools.tableCaptionPrefix} {pool.name}
          </caption>
          <thead>
            <tr className="border-b border-border-subtle bg-surface-subtle text-xs font-semibold text-ink-muted">
              <th scope="col" className="w-8 py-2 pl-4 pr-1">
                {copy.pools.columns.rank}
              </th>
              <th scope="col" className="px-2 py-2">
                {copy.pools.columns.pair}
              </th>
              <th scope="col" className="w-8 px-1.5 py-2 text-right">
                {copy.pools.columns.played}
              </th>
              <th scope="col" className="w-8 px-1.5 py-2 text-right">
                {copy.pools.columns.wins}
              </th>
              <th scope="col" className="w-8 px-1.5 py-2 text-right">
                {copy.pools.columns.losses}
              </th>
              <th scope="col" className="w-11 py-2 pl-1.5 pr-4 text-right">
                {copy.pools.columns.gameDiff}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {standings.map((entry) => {
              const subtitle = formatPlayerPairSubtitle(entry.player1Name, entry.player2Name);
              const isQualifiedWinner = showQualificationMarkers && entry.rank === 1;
              const isQualifiedRunnerUp = showQualificationMarkers && entry.rank === 2;

              const rowBgClass = isQualifiedWinner
                ? 'bg-slate-50'
                : isQualifiedRunnerUp
                  ? 'bg-amber-50/35'
                  : 'bg-surface-elevated';

              const leftBorderClass = isQualifiedWinner
                ? 'border-l-4 border-l-court-navy pl-3'
                : isQualifiedRunnerUp
                  ? 'border-l-4 border-l-bronze pl-3'
                  : 'pl-4';

              const diffColorClass =
                entry.gameDiff > 0
                  ? 'text-success'
                  : entry.gameDiff < 0
                    ? 'text-danger'
                    : 'text-ink-muted';

              return (
                <tr key={entry.teamId} className={`align-top ${rowBgClass}`}>
                  <th
                    scope="row"
                    className={`font-scoreboard py-2.5 pr-1 text-xs font-semibold text-ink ${leftBorderClass}`}
                  >
                    {entry.rank}
                  </th>
                  <td className="px-2 py-2.5">
                    <div className="font-heading text-sm font-semibold leading-snug text-ink">
                      {entry.displayName}
                    </div>
                    {subtitle ? (
                      <div className="mt-0.5 text-xs text-ink-muted">{subtitle}</div>
                    ) : null}

                    {entry.isManualOverride || entry.needsRefereeDecision ? (
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {entry.isManualOverride ? (
                          <span
                            title={entry.overrideNote ?? undefined}
                            className="inline-flex items-center rounded border border-border bg-surface-subtle px-1.5 py-0.5 text-[11px] font-medium text-ink-muted"
                          >
                            {copy.pools.badges.manualOverride}
                          </span>
                        ) : null}
                        {entry.needsRefereeDecision ? (
                          <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-warning">
                            {copy.pools.badges.refereeDecision}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    {entry.isManualOverride && entry.overrideNote ? (
                      <p className="mt-0.5 text-[11px] text-ink-muted">{entry.overrideNote}</p>
                    ) : null}
                  </td>
                  <td className="font-scoreboard px-1.5 py-2.5 text-right text-xs font-medium text-ink-muted">
                    {entry.played}
                  </td>
                  <td className="font-scoreboard px-1.5 py-2.5 text-right text-xs font-bold text-ink">
                    {entry.wins}
                  </td>
                  <td className="font-scoreboard px-1.5 py-2.5 text-right text-xs font-medium text-ink-muted">
                    {entry.losses}
                  </td>
                  <td
                    className={`font-scoreboard py-2.5 pl-1.5 pr-4 text-right text-xs font-bold ${diffColorClass}`}
                  >
                    {formatSignedDiff(entry.gameDiff)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <details className="pool-disclosure border-t border-border-subtle bg-surface-subtle">
        <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 px-4 py-2.5 text-xs font-semibold text-ink transition-colors duration-150 ease-out hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-court-blue">
          <span className="inline-flex items-center gap-2">
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              className="pool-disclosure-chevron h-3.5 w-3.5 text-ink-muted"
            >
              <path
                d="M4 6l4 4 4-4"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>
              {copy.pools.actions.viewMatches} ({matches.totalCount})
            </span>
          </span>
          <span className="font-scoreboard text-[11px] font-medium text-ink-muted">
            {matches.completedCount}/{expectedTotal}
          </span>
        </summary>

        <div className="border-t border-border-subtle bg-surface-elevated px-4 py-3">
          {matches.matches.length === 0 ? (
            <p className="text-xs text-ink-muted">{copy.pools.matchesEmpty}</p>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {matches.matches.map((match) => {
                const teamA = resolveMatchTeamDisplay(
                  match.team_a_id,
                  match.team_a_placeholder,
                  teamsById,
                  copy.common.tbd,
                );
                const teamB = resolveMatchTeamDisplay(
                  match.team_b_id,
                  match.team_b_placeholder,
                  teamsById,
                  copy.common.tbd,
                );
                const statusMeta = MATCH_STATUS_META[match.status];
                const hasScores = match.score_a !== null && match.score_b !== null;
                const aWon =
                  match.winner_team_id !== null && match.winner_team_id === match.team_a_id;
                const bWon =
                  match.winner_team_id !== null && match.winner_team_id === match.team_b_id;

                return (
                  <li key={match.id} className="py-2 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                      <span className="font-scoreboard font-medium">
                        {match.match_code}
                        {match.court_name ? ` · ${match.court_name}` : ''}
                      </span>
                      <span
                        className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
                      <span
                        className={`truncate ${
                          aWon
                            ? 'font-bold text-ink'
                            : teamA.isPlaceholder
                              ? 'text-ink-muted'
                              : 'text-ink'
                        }`}
                      >
                        {teamA.name}
                      </span>

                      <span
                        className={`font-scoreboard rounded px-2 py-0.5 text-center font-bold ${
                          hasScores
                            ? 'bg-court-navy text-optic-lime'
                            : 'bg-surface-muted text-ink-muted'
                        }`}
                      >
                        {hasScores ? `${match.score_a} - ${match.score_b}` : copy.common.vs}
                      </span>

                      <span
                        className={`truncate text-right ${
                          bWon
                            ? 'font-bold text-ink'
                            : teamB.isPlaceholder
                              ? 'text-ink-muted'
                              : 'text-ink'
                        }`}
                      >
                        {teamB.name}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </details>
    </article>
  );
}

export function PoolsView() {
  const { poolStandings, snapshot } = useTournament();
  const headingId = useId();

  const teamsById = useMemo(() => buildTeamsByIdMap(snapshot.teams), [snapshot.teams]);

  const poolMatchesByPoolId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getPoolMatchesSummary>>();
    for (const item of poolStandings) {
      map.set(item.pool.id, getPoolMatchesSummary(item.pool.id, snapshot.matches));
    }
    return map;
  }, [poolStandings, snapshot.matches]);

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h2 id={headingId} className="text-lg font-bold tracking-tight text-ink">
          {copy.pools.title}
        </h2>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-border bg-surface-elevated px-3 py-2 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-2 font-semibold text-ink">
            <span aria-hidden="true" className="inline-block h-3 w-1 rounded-xs bg-court-navy" />
            {copy.pools.legend.rankOne}
          </span>
          <span className="inline-flex items-center gap-2 font-semibold text-ink">
            <span aria-hidden="true" className="inline-block h-3 w-1 rounded-xs bg-bronze" />
            {copy.pools.legend.rankTwo}
          </span>
          <span className="font-scoreboard text-[11px] text-ink-muted">
            {copy.pools.legend.columnsNote}
          </span>
        </div>
      </div>

      {poolStandings.length === 0 ? (
        <div className="rounded-md border border-border bg-surface-elevated p-6 text-sm text-ink-muted">
          {copy.pools.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {poolStandings.map((poolData) => (
            <PoolCard
              key={poolData.pool.id}
              poolData={poolData}
              teamsById={teamsById}
              matches={
                poolMatchesByPoolId.get(poolData.pool.id) ?? {
                  matches: [],
                  completedCount: 0,
                  totalCount: 0,
                }
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
