'use client';

import { id as copy } from '@/i18n/id';
import { resolveMatchTeamDisplay } from '@/lib/public-helpers';
import type { MatchStatus, TeamRow } from '@/lib/supabase/types';
import type { ResolvedKnockoutMatch } from '@/lib/tournament-engine';

function getStatusBadgeMeta(
  status: MatchStatus,
  isDarkHeader: boolean,
): { label: string; className: string } {
  switch (status) {
    case 'ongoing':
      return {
        label: copy.knockout.matchStatus.ongoing,
        className: 'bg-optic-lime font-bold text-court-navy',
      };
    case 'completed':
      return {
        label: copy.knockout.matchStatus.completed,
        className: isDarkHeader
          ? 'border border-optic-lime/40 bg-court-navy-elevated font-semibold text-optic-lime'
          : 'border border-emerald-200 bg-emerald-50 font-semibold text-success',
      };
    case 'walkover':
      return {
        label: copy.knockout.matchStatus.walkover,
        className: isDarkHeader
          ? 'border border-amber-400/40 bg-court-navy-elevated font-semibold text-amber-300'
          : 'border border-amber-200 bg-amber-50 font-semibold text-warning',
      };
    case 'scheduled':
    default:
      return {
        label: copy.knockout.matchStatus.scheduled,
        className: isDarkHeader
          ? 'border border-white/15 bg-court-navy-elevated font-medium text-slate-200'
          : 'bg-surface-muted font-medium text-ink-muted',
      };
  }
}

interface BracketMatchCardProps {
  match: ResolvedKnockoutMatch;
  teamsById: ReadonlyMap<string, TeamRow>;
  highlight?: boolean;
}

export function BracketMatchCard({ match, teamsById, highlight = false }: BracketMatchCardProps) {
  const teamA = resolveMatchTeamDisplay(
    match.teamAId,
    match.teamAPlaceholder,
    teamsById,
    copy.common.tbd,
  );
  const teamB = resolveMatchTeamDisplay(
    match.teamBId,
    match.teamBPlaceholder,
    teamsById,
    copy.common.tbd,
  );

  const isOngoing = match.status === 'ongoing';
  const isDarkHeader = isOngoing || highlight;
  const statusMeta = getStatusBadgeMeta(match.status, isDarkHeader);

  const aIsWinner = match.winnerTeamId !== null && match.winnerTeamId === match.teamAId;
  const bIsWinner = match.winnerTeamId !== null && match.winnerTeamId === match.teamBId;
  const hasWinner = aIsWinner || bIsWinner;

  const renderTeamRow = (
    display: ReturnType<typeof resolveMatchTeamDisplay>,
    score: number | null,
    isWinner: boolean,
    isLoser: boolean,
  ) => {
    const scoreDisplay =
      score !== null
        ? String(score)
        : match.status === 'walkover'
          ? isWinner
            ? copy.pools.columns.wins
            : copy.pools.columns.losses
          : '—';

    return (
      <div
        className={`flex items-center justify-between gap-2 px-3 py-2 transition-colors duration-150 ease-out ${
          isWinner ? 'bg-surface-subtle' : 'bg-surface-elevated'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div
            className={`truncate font-heading text-xs leading-snug ${
              display.isPlaceholder
                ? 'font-normal text-ink-muted'
                : isWinner
                  ? 'font-bold text-ink'
                  : isLoser
                    ? 'font-medium text-ink-muted'
                    : 'font-semibold text-ink'
            }`}
          >
            {display.name}
          </div>
          {display.subtitle ? (
            <div className="truncate text-[11px] text-ink-muted">{display.subtitle}</div>
          ) : null}
        </div>

        <div
          className={`font-scoreboard flex min-w-[2.25rem] items-center justify-center rounded px-2 py-1 text-xs font-bold ${
            isWinner
              ? 'bg-court-navy text-optic-lime'
              : 'border border-border-subtle bg-surface text-ink'
          }`}
        >
          {scoreDisplay}
        </div>
      </div>
    );
  };

  return (
    <article
      className={`overflow-hidden rounded-md border bg-surface-elevated ${
        isDarkHeader ? 'border-court-navy' : 'border-border'
      }`}
    >
      <header
        className={`flex items-center justify-between gap-2 px-3 py-2 ${
          isDarkHeader
            ? 'bg-court-navy text-white'
            : 'border-b border-border-subtle bg-surface-subtle text-ink'
        }`}
      >
        <div className="min-w-0">
          <div
            className={`truncate text-[11px] font-bold tracking-tight ${
              isDarkHeader ? 'text-white' : 'text-ink'
            }`}
          >
            {match.label}
          </div>
          <div
            className={`font-scoreboard truncate text-[10px] ${
              isDarkHeader ? 'text-slate-300' : 'text-ink-muted'
            }`}
          >
            {copy.knockout.raceToPrefix} {match.raceTo}
            {match.courtName ? ` · ${match.courtName}` : ''}
          </div>
        </div>
        <span
          className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[10px] ${statusMeta.className}`}
        >
          {statusMeta.label}
        </span>
      </header>

      <div className="divide-y divide-border-subtle">
        {renderTeamRow(teamA, match.scoreA, aIsWinner, hasWinner && !aIsWinner)}
        {renderTeamRow(teamB, match.scoreB, bIsWinner, hasWinner && !bIsWinner)}
      </div>

      {match.isManualOverride ? (
        <footer className="border-t border-border-subtle bg-surface-subtle px-3 py-1.5 text-[11px] text-ink-muted">
          <span className="font-semibold text-ink">{copy.knockout.overrideBadge}</span>
          {match.overrideReason ? <span> · {match.overrideReason}</span> : null}
        </footer>
      ) : null}
    </article>
  );
}
