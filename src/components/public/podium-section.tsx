'use client';

import { Award, Medal, Trophy } from 'lucide-react';
import { id as copy } from '@/i18n/id';
import { resolveMatchTeamDisplay } from '@/lib/public-helpers';
import type { TeamRow } from '@/lib/supabase/types';
import type { PodiumState } from '@/lib/tournament-engine';

interface PodiumSectionProps {
  podium: PodiumState;
  teamsById: ReadonlyMap<string, TeamRow>;
}

export function PodiumSection({ podium, teamsById }: PodiumSectionProps) {
  const hasAnyWinner = Boolean(
    podium.championTeamId || podium.runnerUpTeamId || podium.thirdPlaceTeamId,
  );

  if (!hasAnyWinner) {
    return (
      <section
        aria-label={copy.knockout.stageTitles.podium}
        className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-border bg-white px-4 py-2.5 shadow-2xs"
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-pine">
          <Trophy aria-hidden="true" className="h-4 w-4 shrink-0 text-pine" />
          <span>{copy.knockout.stageTitles.podium}</span>
        </span>
        <span className="text-xs text-ink-muted">{copy.knockout.podium.upcomingBanner}</span>
      </section>
    );
  }

  const champion = resolveMatchTeamDisplay(
    podium.championTeamId,
    copy.knockout.podium.pendingFinal,
    teamsById,
    copy.knockout.podium.pendingFinal,
  );
  const runnerUp = resolveMatchTeamDisplay(
    podium.runnerUpTeamId,
    copy.knockout.podium.pendingFinal,
    teamsById,
    copy.knockout.podium.pendingFinal,
  );
  const thirdPlace = resolveMatchTeamDisplay(
    podium.thirdPlaceTeamId,
    copy.knockout.podium.pendingThird,
    teamsById,
    copy.knockout.podium.pendingThird,
  );

  return (
    <section aria-label={copy.knockout.stageTitles.podium}>
      <div className="grid grid-cols-2 items-stretch gap-2.5 md:grid-cols-3 md:gap-3.5">
        {/* #1 Champion (Full width on mobile top row, column 1 on md+) */}
        <article className="relative col-span-2 flex flex-col justify-between overflow-hidden rounded-lg border border-pine-border bg-pine px-4 py-3 text-white shadow-xs md:col-span-1">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-champagne" />

          <div className="flex items-center gap-1.5 pt-0.5">
            <Trophy aria-hidden="true" className="h-4 w-4 shrink-0 text-champagne" />
            <span className="text-[11px] font-bold tracking-wide text-champagne">
              {copy.knockout.podium.firstBadge}
            </span>
          </div>

          <div className="mt-1.5 min-w-0">
            <div
              className={`truncate font-heading text-sm leading-snug sm:text-base ${
                champion.isPlaceholder
                  ? 'italic font-normal text-stone-300'
                  : 'font-bold text-white'
              }`}
            >
              {champion.name}
            </div>
            {champion.subtitle ? (
              <div className="mt-0.5 truncate text-xs text-champagne">{champion.subtitle}</div>
            ) : null}
          </div>
        </article>

        {/* #2 Runner-Up */}
        <article className="relative col-span-1 flex flex-col justify-between overflow-hidden rounded-lg border border-border bg-white px-3.5 py-3 shadow-2xs">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-slate-400" />

          <div className="flex items-center gap-1.5 pt-0.5">
            <Medal aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500" />
            <span className="text-[11px] font-bold tracking-wide text-ink-muted">
              {copy.knockout.podium.secondBadge}
            </span>
          </div>

          <div className="mt-1.5 min-w-0">
            <div
              className={`truncate font-heading text-xs leading-snug sm:text-sm ${
                runnerUp.isPlaceholder ? 'italic font-normal text-ink-muted' : 'font-bold text-ink'
              }`}
            >
              {runnerUp.name}
            </div>
            {runnerUp.subtitle ? (
              <div className="mt-0.5 truncate text-[11px] text-ink-muted">{runnerUp.subtitle}</div>
            ) : null}
          </div>
        </article>

        {/* #3 Third Place */}
        <article className="relative col-span-1 flex flex-col justify-between overflow-hidden rounded-lg border border-border bg-white px-3.5 py-3 shadow-2xs">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-amber-600" />

          <div className="flex items-center gap-1.5 pt-0.5">
            <Award aria-hidden="true" className="h-4 w-4 shrink-0 text-amber-700" />
            <span className="text-[11px] font-bold tracking-wide text-amber-800">
              {copy.knockout.podium.thirdBadge}
            </span>
          </div>

          <div className="mt-1.5 min-w-0">
            <div
              className={`truncate font-heading text-xs leading-snug sm:text-sm ${
                thirdPlace.isPlaceholder
                  ? 'italic font-normal text-ink-muted'
                  : 'font-bold text-ink'
              }`}
            >
              {thirdPlace.name}
            </div>
            {thirdPlace.subtitle ? (
              <div className="mt-0.5 truncate text-[11px] text-ink-muted">
                {thirdPlace.subtitle}
              </div>
            ) : null}
          </div>
        </article>
      </div>
    </section>
  );
}
