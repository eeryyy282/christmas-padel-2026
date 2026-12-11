'use client';

import { id as copy } from '@/i18n/id';
import { formatSignedDiff, resolveMatchTeamDisplay } from '@/lib/public-helpers';
import type { TeamRow } from '@/lib/supabase/types';
import type { PlayoffBestTwoResult, PlayoffCandidate } from '@/lib/tournament-engine';

interface PlayoffSummaryCardProps {
  playoffResult: PlayoffBestTwoResult;
  teamsById: ReadonlyMap<string, TeamRow>;
}

export function PlayoffSummaryCard({ playoffResult, teamsById }: PlayoffSummaryCardProps) {
  const candidateByTeamId = new Map<string, PlayoffCandidate>(
    playoffResult.candidates.map((candidate) => [candidate.teamId, candidate]),
  );

  const ticketOneDisplay = resolveMatchTeamDisplay(
    playoffResult.ticketOneTeamId,
    null,
    teamsById,
    copy.common.tbd,
  );
  const ticketTwoDisplay = resolveMatchTeamDisplay(
    playoffResult.ticketTwoTeamId,
    null,
    teamsById,
    copy.common.tbd,
  );

  const ticketOneStats = playoffResult.ticketOneTeamId
    ? candidateByTeamId.get(playoffResult.ticketOneTeamId)
    : undefined;
  const ticketTwoStats = playoffResult.ticketTwoTeamId
    ? candidateByTeamId.get(playoffResult.ticketTwoTeamId)
    : undefined;

  const tiedNames = playoffResult.tiedCandidateIds.map(
    (teamId) => resolveMatchTeamDisplay(teamId, null, teamsById, teamId).name,
  );

  return (
    <section
      aria-label={copy.knockout.stageTitles.bestTwoSummary}
      className="overflow-hidden rounded-md border border-court-navy bg-surface-elevated"
    >
      {/* Stacked Premier Court dark header strip so the full title never gets squeezed */}
      <header className="border-t-2 border-t-optic-lime bg-court-navy px-3.5 py-2.5 text-white">
        <h3 className="text-xs font-bold leading-snug tracking-tight text-white">
          {copy.knockout.stageTitles.bestTwoSummary}
        </h3>
        <div className="font-scoreboard mt-1 text-[11px] font-semibold text-optic-lime">
          {playoffResult.completedCount}/3 {copy.knockout.bestTwoProgressLabel}
        </div>
      </header>

      <div className="p-3.5">
        <div>
          <div className="text-[10px] font-bold tracking-wide text-ink-muted uppercase">
            {copy.knockout.bestTwoCriteriaLabel}
          </div>
          <ol className="mt-1.5 flex flex-wrap gap-1.5">
            {copy.knockout.bestTwoCriteriaSteps.map((step, index) => (
              <li
                key={step}
                className="inline-flex items-center gap-1.5 rounded border border-border-subtle bg-surface-subtle px-2 py-1 text-[11px] font-medium text-ink"
              >
                <span className="font-scoreboard inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-court-navy text-[10px] font-bold leading-none text-optic-lime">
                  {index + 1}
                </span>
                <span className="leading-none">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-3 space-y-2">
          <div className="rounded border border-border-subtle bg-surface-subtle px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold leading-none text-court-navy">
                {copy.knockout.ticketLabels.ticketOne}
              </span>
              <span className="font-scoreboard-inline inline-flex h-5 shrink-0 items-center justify-center rounded border border-court-navy/20 bg-surface-elevated px-2 text-[10px] font-bold leading-none text-court-navy">
                {copy.knockout.ticketLabels.ticketOneTarget}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span
                className={`min-w-0 truncate text-xs ${
                  ticketOneDisplay.isPlaceholder ? 'text-ink-muted' : 'font-bold text-ink'
                }`}
              >
                {ticketOneDisplay.name}
              </span>
              {ticketOneStats ? (
                <span className="font-scoreboard inline-flex h-5 shrink-0 items-center justify-center rounded bg-court-navy px-2 text-[10px] font-bold leading-none text-optic-lime">
                  {copy.knockout.scoreDiffLabel} {formatSignedDiff(ticketOneStats.playoffScoreDiff)}
                </span>
              ) : null}
            </div>
          </div>

          <div className="rounded border border-border-subtle bg-surface-subtle px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold leading-none text-court-navy">
                {copy.knockout.ticketLabels.ticketTwo}
              </span>
              <span className="font-scoreboard-inline inline-flex h-5 shrink-0 items-center justify-center rounded border border-court-navy/20 bg-surface-elevated px-2 text-[10px] font-bold leading-none text-court-navy">
                {copy.knockout.ticketLabels.ticketTwoTarget}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span
                className={`min-w-0 truncate text-xs ${
                  ticketTwoDisplay.isPlaceholder ? 'text-ink-muted' : 'font-bold text-ink'
                }`}
              >
                {ticketTwoDisplay.name}
              </span>
              {ticketTwoStats ? (
                <span className="font-scoreboard inline-flex h-5 shrink-0 items-center justify-center rounded bg-court-navy px-2 text-[10px] font-bold leading-none text-optic-lime">
                  {copy.knockout.scoreDiffLabel} {formatSignedDiff(ticketTwoStats.playoffScoreDiff)}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {!playoffResult.isComplete ? (
          <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
            {copy.knockout.bestTwoPending}
          </p>
        ) : null}

        {playoffResult.requiresManualResolution ? (
          <div
            role="status"
            className="mt-3 rounded border border-amber-200 border-l-4 border-l-warning bg-amber-50/60 px-3 py-2 text-[11px] text-ink"
          >
            <p className="font-semibold text-warning">{copy.knockout.bestTwoManualNotice}</p>
            {tiedNames.length > 0 ? (
              <p className="mt-1 font-bold text-ink">{tiedNames.join(' · ')}</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
