'use client';

import { Check } from 'lucide-react';
import { id as copy } from '@/i18n/id';
import { resolveMatchTeamDisplay } from '@/lib/public-helpers';
import type { MatchStatus, TeamRow } from '@/lib/supabase/types';
import type { ResolvedKnockoutMatch } from '@/lib/tournament-engine';

function getStatusBadgeMeta(
  status: MatchStatus,
  isDarkHeader: boolean,
): { label: string; className: string; showLiveDot: boolean } {
  switch (status) {
    case 'ongoing':
      return {
        label: copy.knockout.matchStatus.ongoing,
        className: 'bg-champagne font-bold text-pine',
        showLiveDot: true,
      };
    case 'completed':
      return {
        label: copy.knockout.matchStatus.completed,
        className: isDarkHeader
          ? 'border border-champagne/40 bg-pine-elevated font-semibold text-champagne'
          : 'border border-emerald-200 bg-emerald-50 font-semibold text-pine',
        showLiveDot: false,
      };
    case 'walkover':
      return {
        label: copy.knockout.matchStatus.walkover,
        className: isDarkHeader
          ? 'border border-rose-300/45 bg-pine-elevated font-semibold text-rose-200'
          : 'border border-berry-border bg-berry-tint font-semibold text-berry',
        showLiveDot: false,
      };
    case 'scheduled':
    default:
      return {
        label: copy.knockout.matchStatus.scheduled,
        className: isDarkHeader
          ? 'border border-pine-border bg-pine-elevated font-medium text-stone-200'
          : 'bg-surface-muted font-medium text-ink-muted',
        showLiveDot: false,
      };
  }
}

interface BracketMatchCardProps {
  match: ResolvedKnockoutMatch;
  teamsById: ReadonlyMap<string, TeamRow>;
  highlight?: boolean;
  hoveredTeamId?: string | null;
  onHoverTeam?: (teamId: string | null) => void;
}

export function BracketMatchCard({
  match,
  teamsById,
  highlight = false,
  hoveredTeamId = null,
  onHoverTeam,
}: BracketMatchCardProps) {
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

  const isGrandFinal = highlight || match.matchCode === 'FINAL';
  const statusMeta = getStatusBadgeMeta(match.status, isGrandFinal);
  const shortLabel = copy.knockout.shortMatchLabels[match.matchCode] ?? match.label;

  const aIsWinner = match.winnerTeamId !== null && match.winnerTeamId === match.teamAId;
  const bIsWinner = match.winnerTeamId !== null && match.winnerTeamId === match.teamBId;
  const hasWinner = aIsWinner || bIsWinner;

  const hasPathMatch =
    hoveredTeamId !== null && (match.teamAId === hoveredTeamId || match.teamBId === hoveredTeamId);

  const renderTeamRow = (
    teamId: string | null,
    display: ReturnType<typeof resolveMatchTeamDisplay>,
    score: number | null,
    isWinner: boolean,
    isLoser: boolean,
  ) => {
    const canTraceTeam = !display.isPlaceholder && teamId !== null;
    const isTeamPathHighlighted = canTraceTeam && hoveredTeamId === teamId;

    const scoreDisplay =
      score !== null
        ? String(score)
        : match.status === 'walkover'
          ? isWinner
            ? copy.pools.columns.wins
            : copy.pools.columns.losses
          : '-';

    const rowSurfaceClass = isTeamPathHighlighted
      ? 'bg-emerald-50/90 px-3 ring-2 ring-inset ring-court-blue'
      : isWinner
        ? 'border-l-[3px] border-l-pine bg-pine/[0.045] pl-[9px] pr-3'
        : 'bg-white px-3';

    const scoreBoxClass = isWinner
      ? `bg-pine font-bold ${isGrandFinal ? 'text-champagne' : 'text-white'}`
      : isTeamPathHighlighted
        ? 'border border-court-blue/40 bg-white font-bold text-pine'
        : isLoser
          ? 'border border-border-subtle bg-surface-subtle font-semibold text-ink-muted'
          : display.isPlaceholder
            ? 'bg-transparent font-medium text-ink-muted'
            : 'border border-border-subtle bg-surface font-bold text-ink';

    return (
      <div
        onMouseEnter={canTraceTeam ? () => onHoverTeam?.(teamId) : undefined}
        onMouseLeave={canTraceTeam ? () => onHoverTeam?.(null) : undefined}
        className={`flex items-center justify-between gap-2.5 py-2.5 transition-colors duration-150 ease-out ${rowSurfaceClass} ${
          canTraceTeam ? 'cursor-pointer' : ''
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className={`truncate font-heading text-xs leading-snug sm:text-[13px] ${
                display.isPlaceholder
                  ? 'italic font-normal text-ink-muted'
                  : isTeamPathHighlighted || isWinner
                    ? 'font-bold text-pine'
                    : isLoser
                      ? 'font-medium text-ink-muted'
                      : 'font-semibold text-ink'
              }`}
            >
              {display.name}
            </span>
            {isWinner ? (
              <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-pine" />
            ) : null}
          </div>
          {display.subtitle ? (
            <div className="mt-0.5 truncate text-[11px] text-ink-muted">{display.subtitle}</div>
          ) : null}
        </div>

        <div
          className={`font-scoreboard inline-flex h-8 min-w-[2.25rem] shrink-0 items-center justify-center rounded px-2 text-xs leading-none ${scoreBoxClass}`}
        >
          {scoreDisplay}
        </div>
      </div>
    );
  };

  return (
    <article
      className={`overflow-hidden rounded-lg border bg-white shadow-2xs transition-colors duration-150 ease-out ${
        hasPathMatch
          ? 'border-court-blue'
          : isGrandFinal
            ? 'border-pine'
            : 'border-border hover:border-pine/45'
      }`}
    >
      <header
        className={`flex items-center justify-between gap-2 px-3 py-2 ${
          isGrandFinal
            ? 'border-t-2 border-t-champagne bg-pine text-white'
            : 'border-b border-border-subtle bg-surface-subtle/70 text-ink'
        }`}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span
            className={`font-heading text-xs font-bold tracking-tight ${
              isGrandFinal ? 'text-champagne' : 'text-pine'
            }`}
          >
            {shortLabel}
          </span>
          <span
            className={`truncate text-[11px] ${isGrandFinal ? 'text-stone-300' : 'text-ink-muted'}`}
          >
            {match.courtName ? `${match.courtName} · ` : ''}
            {copy.knockout.raceToPrefix}{' '}
            <span className="font-scoreboard-inline font-semibold">{match.raceTo}</span>
          </span>
        </div>

        <span
          className={`inline-flex h-5 shrink-0 items-center justify-center gap-1 rounded px-2 text-[10px] leading-none ${statusMeta.className}`}
        >
          {statusMeta.showLiveDot ? (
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
      </header>

      <div className="divide-y divide-border-subtle">
        {renderTeamRow(match.teamAId, teamA, match.scoreA, aIsWinner, hasWinner && !aIsWinner)}
        {renderTeamRow(match.teamBId, teamB, match.scoreB, bIsWinner, hasWinner && !bIsWinner)}
      </div>
    </article>
  );
}
