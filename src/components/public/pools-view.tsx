'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, ChevronDown, Info, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PadelRacketEmblem } from '@/components/ui/padel-illustrations';
import { useFloatingPopover } from '@/components/ui/use-floating-popover';
import { formatMessage } from '@/i18n/format';
import { id as copy } from '@/i18n/id';
import {
  buildTeamSlotBadge,
  buildTeamsByIdMap,
  extractMatchNumber,
  filterPoolsByTeamSearch,
  formatGamePercentage,
  getPoolMatchesSummary,
  resolveMatchTeamDisplay,
  resolveTeamDisplayLines,
} from '@/lib/public-helpers';
import type { MatchStatus, TeamRow } from '@/lib/supabase/types';
import { poolHasStandingActivity, type PoolWithStandings } from '@/lib/tournament-engine';
import { useTournament } from './tournament-provider';

const MATCH_STATUS_META: Record<
  MatchStatus,
  { label: string; className: string; accentBorderClass: string }
> = {
  scheduled: {
    label: copy.knockout.matchStatus.scheduled,
    className: 'border border-border bg-surface-elevated font-medium text-ink-muted',
    accentBorderClass: 'border-l-[#D6D0C4]',
  },
  ongoing: {
    label: copy.knockout.matchStatus.ongoing,
    className: 'bg-champagne font-bold text-pine',
    accentBorderClass: 'border-l-champagne',
  },
  completed: {
    label: copy.knockout.matchStatus.completed,
    className: 'border border-emerald-200 bg-emerald-50 font-semibold text-pine',
    accentBorderClass: 'border-l-pine',
  },
  walkover: {
    label: copy.knockout.matchStatus.walkover,
    className: 'border border-berry-border bg-berry-tint font-semibold text-berry',
    accentBorderClass: 'border-l-berry',
  },
};

function ColumnLegendPopover() {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const { portalTarget, position } = useFloatingPopover({
    isOpen,
    onClose: () => setIsOpen(false),
    triggerRef,
    menuRef: popoverRef,
    preferredWidth: 320,
    estimatedHeight: 300,
    align: 'right',
    restoreFocusOnEscape: true,
  });

  const items = [
    { abbr: copy.pools.columns.played, desc: copy.pools.columnDescriptions.played },
    { abbr: copy.pools.columns.wins, desc: copy.pools.columnDescriptions.wins },
    { abbr: copy.pools.columns.losses, desc: copy.pools.columnDescriptions.losses },
    { abbr: copy.pools.columns.gamePercentage, desc: copy.pools.columnDescriptions.gamePercentage },
  ];

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex h-10 items-center gap-1.5 rounded border px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue ${
          isOpen
            ? 'border-pine bg-pine text-white'
            : 'border-border bg-surface-elevated text-ink hover:border-pine/45'
        }`}
      >
        <Info
          aria-hidden="true"
          className={`h-3.5 w-3.5 ${isOpen ? 'text-champagne' : 'text-court-blue'}`}
        />
        <span>{copy.pools.infoButtonLabel}</span>
      </button>

      {portalTarget && position
        ? createPortal(
            <AnimatePresence>
              {isOpen ? (
                <motion.div
                  ref={popoverRef}
                  role="dialog"
                  aria-label={copy.pools.infoPopoverTitle}
                  data-floating-portal="true"
                  initial={{
                    opacity: 0,
                    y: position.placement === 'top' ? 4 : -4,
                    scale: 0.98,
                  }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{
                    opacity: 0,
                    y: position.placement === 'top' ? 4 : -4,
                    scale: 0.98,
                  }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    position: 'fixed',
                    left: position.left,
                    width: position.width,
                    maxHeight: position.maxHeight,
                    ...(position.placement === 'top'
                      ? { bottom: position.anchorBottom }
                      : { top: position.top }),
                  }}
                  className="z-[70] overflow-y-auto rounded-md border border-border bg-surface-elevated p-3.5 shadow-lg"
                >
                  <div className="mb-2.5 border-b border-border-subtle pb-1.5 text-xs font-bold text-ink">
                    {copy.pools.infoPopoverTitle}
                  </div>
                  <dl className="space-y-2 text-xs">
                    {items.map((item) => (
                      <div key={item.abbr} className="flex items-center gap-2.5">
                        <dt className="font-scoreboard inline-flex h-6 min-w-[2rem] shrink-0 items-center justify-center rounded bg-pine px-1.5 text-[11px] font-bold leading-none text-champagne">
                          {item.abbr}
                        </dt>
                        <dd className="leading-snug text-ink-muted">{item.desc}</dd>
                      </div>
                    ))}
                  </dl>

                  <div className="mt-3 rounded border border-pine-border bg-pine p-2.5 text-white">
                    <div className="text-[11px] font-bold text-champagne">
                      {copy.pools.formulaTitle}
                    </div>
                    <div className="font-scoreboard mt-1 text-[11px] font-semibold text-white">
                      {copy.pools.formulaExpression}
                    </div>
                    <p className="mt-1.5 border-t border-white/10 pt-1.5 text-[11px] leading-snug text-stone-200">
                      {copy.pools.tieBreakerOrderLabel}
                    </p>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            portalTarget,
          )
        : null}
    </div>
  );
}

function PoolCard({
  poolData,
  teamsById,
  matches,
  matchedTeamIds,
}: {
  poolData: PoolWithStandings;
  teamsById: ReadonlyMap<string, TeamRow>;
  matches: ReturnType<typeof getPoolMatchesSummary>;
  matchedTeamIds: ReadonlySet<string>;
}) {
  const { pool, standings } = poolData;
  const [isMatchesOpen, setIsMatchesOpen] = useState(false);
  const disclosureId = useId();

  const teamCount = standings.length;
  const defaultFixtureCount = teamCount >= 2 ? (teamCount * (teamCount - 1)) / 2 : 6;
  const expectedTotal = matches.totalCount > 0 ? matches.totalCount : defaultFixtureCount;
  const completionPct =
    expectedTotal > 0
      ? Math.min(100, Math.round((matches.completedCount / expectedTotal) * 100))
      : 0;
  const showQualificationMarkers = poolHasStandingActivity(poolData) || matches.completedCount > 0;

  return (
    <article className="flex flex-col overflow-hidden rounded-md border border-border bg-surface-elevated transition-all duration-150 ease-out hover:border-pine/45 hover:shadow-xs">
      {/* Deep Pine Emerald Header + 3px Champagne Gold Completion Progress Bar */}
      <header className="bg-pine text-white">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="font-heading inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-pine-border bg-pine-elevated text-xs font-bold leading-none text-champagne"
            >
              {pool.code}
            </span>
            <h3 className="truncate text-sm font-bold tracking-wide text-white">{pool.name}</h3>
          </div>

          <span
            className={`text-xs font-medium ${
              matches.completedCount > 0 ? 'text-champagne' : 'text-stone-300'
            }`}
          >
            <span className="font-scoreboard-inline font-semibold">
              {matches.completedCount}/{expectedTotal}
            </span>{' '}
            {copy.pools.matchesShortLabel}
          </span>
        </div>

        {/* 3px Completion Progress Bar along header bottom edge */}
        <div className="h-[3px] w-full bg-pine-elevated">
          <div
            style={{ width: `${completionPct}%` }}
            className="h-full bg-champagne transition-[width] duration-300 ease-out"
          />
        </div>
      </header>

      <div className="flex-1 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            {copy.pools.tableCaptionPrefix} {pool.name}
          </caption>
          <thead>
            <tr className="border-b border-border-subtle bg-surface-subtle text-xs font-semibold text-ink-muted">
              <th scope="col" className="w-10 py-2 pl-3.5 pr-1">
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
              <th scope="col" className="w-16 py-2 pl-1.5 pr-3.5 text-right">
                {copy.pools.columns.gamePercentage}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {standings.map((entry) => {
              const teamRow = teamsById.get(entry.teamId);
              const slotBadge = buildTeamSlotBadge(pool.code, teamRow?.slot_number, entry.rank);
              const teamLines = resolveTeamDisplayLines({
                display_name: entry.displayName,
                player_1_name: entry.player1Name,
                player_2_name: entry.player2Name,
              });
              const isQualifiedWinner = showQualificationMarkers && entry.rank === 1;
              const isQualifiedRunnerUp = showQualificationMarkers && entry.rank === 2;
              const isSearchHit = matchedTeamIds.has(entry.teamId);
              const hasTeamActivity = entry.played > 0 || entry.isManualOverride;
              const percentageLabel = formatGamePercentage(entry.gamePercentage);

              const rowBgClass = isSearchHit
                ? 'bg-emerald-50/90 ring-2 ring-inset ring-court-blue'
                : isQualifiedWinner
                  ? 'bg-emerald-50/45'
                  : isQualifiedRunnerUp
                    ? 'bg-amber-50/35'
                    : 'bg-surface-elevated';

              const leftBorderClass = isQualifiedWinner
                ? 'border-l-4 border-l-pine pl-2.5'
                : isQualifiedRunnerUp
                  ? 'border-l-4 border-l-champagne-dark pl-2.5'
                  : 'pl-3.5';

              let rankPillClass = 'text-ink-muted';
              if (isQualifiedWinner) {
                rankPillClass = 'bg-pine font-bold text-champagne';
              } else if (isQualifiedRunnerUp) {
                rankPillClass = 'border border-amber-300 bg-amber-100 font-bold text-amber-900';
              }

              return (
                <tr
                  key={entry.teamId}
                  className={`align-top transition-colors duration-150 hover:bg-surface-subtle/90 ${rowBgClass}`}
                >
                  <th scope="row" className={`py-2.5 pr-1 font-normal ${leftBorderClass}`}>
                    <span
                      className={`font-scoreboard inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs font-semibold leading-none ${rankPillClass}`}
                    >
                      {entry.rank}
                    </span>
                  </th>

                  <td className="px-2 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-scoreboard inline-flex h-5 min-w-[1.85rem] shrink-0 items-center justify-center rounded border border-border-subtle bg-surface-subtle px-1.5 text-[11px] font-semibold leading-none text-ink-muted">
                        {slotBadge}
                      </span>
                      <span
                        className={`font-heading text-sm font-semibold leading-snug ${
                          isSearchHit ? 'font-bold text-pine' : 'text-ink'
                        }`}
                      >
                        {teamLines.primaryName}
                      </span>
                    </div>

                    {teamLines.secondaryPlayers ? (
                      <div className="mt-0.5 pl-7 text-xs text-ink-muted">
                        {teamLines.secondaryPlayers}
                      </div>
                    ) : null}

                    {entry.isManualOverride || entry.needsRefereeDecision ? (
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-7">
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
                      <p className="mt-0.5 pl-7 text-[11px] text-ink-muted">{entry.overrideNote}</p>
                    ) : null}
                  </td>

                  <td className="font-scoreboard px-1.5 py-2.5 text-right text-sm font-medium text-ink-muted">
                    {entry.played}
                  </td>
                  <td className="font-scoreboard px-1.5 py-2.5 text-right text-sm font-bold text-ink">
                    {entry.wins}
                  </td>
                  <td className="font-scoreboard px-1.5 py-2.5 text-right text-sm font-medium text-ink-muted">
                    {entry.losses}
                  </td>
                  <td
                    title={`${entry.gamesWon}–${entry.gamesLost} game`}
                    className="py-2.5 pl-1.5 pr-3.5 text-right"
                  >
                    {hasTeamActivity ? (
                      <span
                        className={`font-scoreboard inline-flex h-6 min-w-[3.25rem] items-center justify-center rounded border px-1.5 text-xs font-bold leading-none ${
                          entry.gamePercentage >= 50
                            ? 'border-emerald-200 bg-emerald-50 text-pine'
                            : 'border-border bg-surface-subtle text-ink-muted'
                        }`}
                      >
                        {percentageLabel}
                      </span>
                    ) : (
                      <span className="font-scoreboard text-sm font-medium text-ink-muted">
                        {percentageLabel}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Smooth Animated Match History Mini-Scoreboard Drawer */}
      <div className="border-t border-border-subtle bg-surface-subtle">
        <button
          type="button"
          aria-expanded={isMatchesOpen}
          aria-controls={disclosureId}
          onClick={() => setIsMatchesOpen((prev) => !prev)}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2.5 text-xs font-semibold text-ink transition-colors duration-150 ease-out hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-court-blue"
        >
          <span className="inline-flex items-center gap-2">
            <ChevronDown
              aria-hidden="true"
              className={`h-3.5 w-3.5 text-ink-muted transition-transform duration-150 ${
                isMatchesOpen ? 'rotate-180' : ''
              }`}
            />
            <span>
              {isMatchesOpen ? copy.pools.actions.hideMatches : copy.pools.actions.viewMatches} (
              <span className="font-scoreboard-inline">{matches.totalCount}</span>)
            </span>
          </span>
          <span className="font-scoreboard-inline text-xs font-medium text-ink-muted">
            {matches.completedCount}/{expectedTotal}
          </span>
        </button>

        <AnimatePresence initial={false}>
          {isMatchesOpen ? (
            <motion.div
              id={disclosureId}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="border-t border-border-subtle bg-surface-elevated p-3">
                {matches.matches.length === 0 ? (
                  <div className="flex items-center gap-2.5 rounded border border-dashed border-border bg-surface-subtle px-3 py-2.5 text-xs text-ink-muted">
                    <PadelRacketEmblem variant="light" className="h-7 w-7" />
                    <span>{copy.pools.matchesEmpty}</span>
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {matches.matches.map((match, matchIndex) => {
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
                      const matchNum = extractMatchNumber(match.match_code, matchIndex + 1);

                      return (
                        <li
                          key={match.id}
                          className={`overflow-hidden rounded-md border border-border border-l-[3px] bg-surface-elevated transition-colors duration-150 hover:border-pine/45 ${statusMeta.accentBorderClass}`}
                        >
                          {/* Compact Mini Broadcast Header Bar */}
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-surface-subtle px-3 py-1.5">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="font-scoreboard inline-flex shrink-0 items-center rounded bg-pine px-2 py-0.5 text-[10px] font-bold tracking-wide text-champagne">
                                {formatMessage(copy.pools.matchNumberLabel, { n: matchNum })}
                              </span>
                              <span className="font-scoreboard truncate text-[11px] font-semibold text-ink-muted">
                                {match.match_code}
                              </span>
                            </div>

                            <span
                              className={`inline-flex shrink-0 items-center gap-1.5 rounded px-2 py-0.5 text-[10px] leading-snug ${statusMeta.className}`}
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
                              <span>{statusMeta.label}</span>
                            </span>
                          </div>

                          {/* Symmetric 3-Column Mini Broadcast Scoreboard Body */}
                          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-3 py-2.5 sm:gap-3">
                            <div className="min-w-0">
                              <div className="flex items-start gap-1">
                                {aWon ? (
                                  <CheckCircle2
                                    aria-hidden="true"
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine"
                                  />
                                ) : null}
                                <span
                                  className={`break-words text-xs leading-snug ${
                                    aWon
                                      ? 'font-bold text-pine'
                                      : teamA.isPlaceholder
                                        ? 'text-ink-muted'
                                        : 'font-semibold text-ink'
                                  }`}
                                >
                                  {teamA.name}
                                </span>
                              </div>
                              {teamA.subtitle ? (
                                <div className="mt-0.5 truncate text-[10px] text-ink-muted">
                                  {teamA.subtitle}
                                </div>
                              ) : null}
                            </div>

                            {hasScores ? (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded border border-border-subtle bg-surface-subtle px-1.5 py-1">
                                <span
                                  className={`font-scoreboard inline-flex h-6 min-w-[1.65rem] items-center justify-center rounded px-1.5 text-xs font-bold leading-none ${
                                    aWon
                                      ? 'bg-pine text-champagne'
                                      : 'border border-border-subtle bg-surface-elevated text-ink'
                                  }`}
                                >
                                  {match.score_a}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="text-[10px] font-bold text-ink-muted"
                                >
                                  -
                                </span>
                                <span
                                  className={`font-scoreboard inline-flex h-6 min-w-[1.65rem] items-center justify-center rounded px-1.5 text-xs font-bold leading-none ${
                                    bWon
                                      ? 'bg-pine text-champagne'
                                      : 'border border-border-subtle bg-surface-elevated text-ink'
                                  }`}
                                >
                                  {match.score_b}
                                </span>
                              </span>
                            ) : match.status === 'walkover' ? (
                              <span className="font-scoreboard inline-flex h-6 shrink-0 items-center justify-center rounded border border-berry-border bg-berry-tint px-2 text-[11px] font-bold leading-none text-berry">
                                {copy.knockout.matchStatus.walkover}
                              </span>
                            ) : (
                              <span className="font-scoreboard inline-flex h-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface-subtle px-2.5 text-[10px] font-bold uppercase tracking-wider leading-none text-ink-muted">
                                {copy.common.vs}
                              </span>
                            )}

                            <div className="min-w-0 text-right">
                              <div className="flex items-start justify-end gap-1">
                                <span
                                  className={`break-words text-xs leading-snug ${
                                    bWon
                                      ? 'font-bold text-pine'
                                      : teamB.isPlaceholder
                                        ? 'text-ink-muted'
                                        : 'font-semibold text-ink'
                                  }`}
                                >
                                  {teamB.name}
                                </span>
                                {bWon ? (
                                  <CheckCircle2
                                    aria-hidden="true"
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine"
                                  />
                                ) : null}
                              </div>
                              {teamB.subtitle ? (
                                <div className="mt-0.5 truncate text-[10px] text-ink-muted">
                                  {teamB.subtitle}
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </article>
  );
}

export function PoolsView() {
  const { poolStandings, snapshot } = useTournament();
  const headingId = useId();
  const searchInputId = useId();

  const [rawSearch, setRawSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const trimmed = rawSearch.trim();
    if (!trimmed) {
      setDebouncedSearch('');
      return;
    }

    const timerId = window.setTimeout(() => {
      setDebouncedSearch(rawSearch);
    }, 140);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [rawSearch]);

  const teamsById = useMemo(() => buildTeamsByIdMap(snapshot.teams), [snapshot.teams]);

  const poolMatchesByPoolId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getPoolMatchesSummary>>();
    for (const item of poolStandings) {
      map.set(item.pool.id, getPoolMatchesSummary(item.pool.id, snapshot.matches));
    }
    return map;
  }, [poolStandings, snapshot.matches]);

  const searchResult = useMemo(
    () => filterPoolsByTeamSearch(poolStandings, teamsById, debouncedSearch),
    [debouncedSearch, poolStandings, teamsById],
  );

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      {/* Group Stage Control Bar: Title + Qualification Pathway Chips + Single-Clear Search + Column Info Popover */}
      <div className="rounded-md border border-border bg-surface-elevated p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id={headingId} className="text-lg font-bold tracking-tight text-ink">
              {copy.pools.title}
            </h2>

            {/* Official Direct Qualification Tags: [1] Juara Pool | 8 Besar & [2] Runner-Up | 8 Besar */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex max-w-full items-stretch divide-x divide-border overflow-hidden rounded-md border border-border bg-surface-elevated font-semibold">
                <span className="inline-flex items-center gap-2 px-2.5 py-1.5 text-ink">
                  <span className="font-scoreboard inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-pine text-xs font-bold leading-none text-champagne">
                    1
                  </span>
                  <span className="leading-snug">{copy.pools.pathway.winnerBadge}</span>
                </span>
                <span className="inline-flex items-center bg-surface-subtle px-2.5 py-1.5 font-bold leading-snug text-pine">
                  {copy.pools.pathway.winnerTarget}
                </span>
              </span>

              <span className="inline-flex max-w-full items-stretch divide-x divide-amber-200 overflow-hidden rounded-md border border-amber-200 bg-surface-elevated font-semibold">
                <span className="inline-flex items-center gap-2 bg-amber-50/45 px-2.5 py-1.5 text-ink">
                  <span className="font-scoreboard inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-amber-300 bg-amber-100 text-xs font-bold leading-none text-amber-900">
                    2
                  </span>
                  <span className="leading-snug">{copy.pools.pathway.runnerUpBadge}</span>
                </span>
                <span className="inline-flex items-center bg-amber-100/80 px-2.5 py-1.5 font-bold leading-snug text-amber-900">
                  {copy.pools.pathway.runnerUpTarget}
                </span>
              </span>
            </div>
          </div>

          {/* Quick Search (type="text" + role="searchbox" -> single custom X clear button only) + Legend Popover */}
          <div className="flex items-center gap-2">
            <search className="relative min-w-0 flex-1 sm:w-64 lg:w-72">
              <label htmlFor={searchInputId} className="sr-only">
                {copy.pools.searchAriaLabel}
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              />
              <input
                id={searchInputId}
                type="text"
                role="searchbox"
                aria-label={copy.pools.searchAriaLabel}
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={rawSearch}
                onChange={(e) => setRawSearch(e.target.value)}
                placeholder={copy.pools.searchPlaceholder}
                className="h-10 w-full rounded border border-border bg-surface-subtle pl-9 pr-8 text-xs text-ink transition-colors duration-150 placeholder:text-ink-muted hover:border-pine/45 focus:bg-surface-elevated focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue"
              />
              {rawSearch ? (
                <button
                  type="button"
                  aria-label={copy.pools.clearSearchAria}
                  onClick={() => {
                    setRawSearch('');
                    setDebouncedSearch('');
                  }}
                  className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-court-blue"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </search>

            <ColumnLegendPopover />
          </div>
        </div>

        {searchResult.isFiltering && searchResult.totalMatchedTeams > 0 ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-2.5 text-xs font-medium text-court-blue"
          >
            <span className="font-scoreboard-inline font-bold">
              {searchResult.totalMatchedTeams}
            </span>{' '}
            {copy.pools.searchResultCountSuffix}
          </div>
        ) : null}
      </div>

      {poolStandings.length === 0 ? (
        <div className="flex items-center gap-3 rounded-md border border-border bg-surface-elevated p-6 text-sm text-ink-muted">
          <PadelRacketEmblem variant="light" className="h-9 w-9" />
          <span>{copy.pools.empty}</span>
        </div>
      ) : searchResult.filteredPools.length === 0 ? (
        <div className="flex flex-col items-start justify-between gap-4 rounded-md border border-border bg-surface-elevated p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <PadelRacketEmblem variant="light" className="h-9 w-9" />
            <div>
              <h3 className="text-sm font-bold text-ink">{copy.pools.searchEmptyTitle}</h3>
              <p className="mt-0.5 text-xs text-ink-muted">{copy.pools.searchEmptyDescription}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setRawSearch('');
              setDebouncedSearch('');
            }}
            className="inline-flex h-10 shrink-0 items-center rounded bg-pine px-3.5 text-xs font-bold text-white transition-colors hover:bg-pine-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
          >
            {copy.pools.resetSearchButton}
          </button>
        </div>
      ) : (
        /* Symmetrical 1-col mobile -> 2x2 md+ grid for 4 Pools (supports additional pools cleanly) */
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
          {searchResult.filteredPools.map((poolData) => (
            <PoolCard
              key={poolData.pool.id}
              poolData={poolData}
              teamsById={teamsById}
              matchedTeamIds={searchResult.matchedTeamIds}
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
