'use client';

import {
  BronzeMedalArt,
  ChampionTrophyArt,
  SilverMedalArt,
} from '@/components/ui/padel-illustrations';
import { id as copy } from '@/i18n/id';
import { resolveMatchTeamDisplay } from '@/lib/public-helpers';
import type { TeamRow } from '@/lib/supabase/types';
import type { PodiumState } from '@/lib/tournament-engine';

interface PodiumSectionProps {
  podium: PodiumState;
  teamsById: ReadonlyMap<string, TeamRow>;
  layout?: 'grid' | 'stack';
}

export function PodiumSection({ podium, teamsById, layout = 'grid' }: PodiumSectionProps) {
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

  const isSteppedGrid = layout === 'grid';

  return (
    <section aria-label={copy.knockout.stageTitles.podium}>
      <div
        className={
          isSteppedGrid
            ? 'flex flex-col gap-3.5 sm:grid sm:grid-cols-3 sm:items-end sm:gap-4'
            : 'flex flex-col gap-3'
        }
      >
        {/* #01 Champion Centerpiece (DOM first for accessibility; centered & tallest on sm+ grid) */}
        <article
          className={`relative flex flex-col items-center justify-between overflow-hidden rounded-md border border-court-navy bg-court-navy text-center text-white shadow-sm ${
            isSteppedGrid ? 'p-5 sm:order-2 sm:min-h-[252px]' : 'p-4'
          }`}
        >
          {/* Metallic Gold-to-Lime Championship Top Accent Bar */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-amber-500 via-amber-300 to-optic-lime"
          />

          {/* Architectural Court Corner Hairlines */}
          <svg
            aria-hidden="true"
            viewBox="0 0 240 120"
            fill="none"
            className="pointer-events-none absolute inset-x-0 top-0 h-24 w-full opacity-15"
          >
            <path d="M12 36 V14 H44" stroke="#FDE68A" strokeWidth="1.25" />
            <path d="M228 36 V14 H196" stroke="#C8F526" strokeWidth="1.25" />
          </svg>

          {/* Subtle Periodic Diagonal Metallic Light-Sheen Sweep (disabled under reduced motion) */}
          <div
            aria-hidden="true"
            className="animate-podium-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/10 to-transparent"
          />

          <div className="relative z-10 flex flex-col items-center">
            <ChampionTrophyArt className={isSteppedGrid ? 'h-13 w-13' : 'h-11 w-11'} />

            <span className="font-scoreboard mt-2 inline-flex h-6 items-center justify-center rounded border border-amber-300/40 bg-court-navy-elevated px-2.5 text-[11px] font-bold leading-none text-amber-300">
              #01
            </span>

            <div className="mt-1.5 text-[11px] font-semibold tracking-wide text-amber-200/90">
              {copy.knockout.podium.championEyebrow}
            </div>
            <div className="text-xs font-bold text-white">{copy.knockout.podium.first}</div>
          </div>

          <div className="relative z-10 mt-3 w-full border-t border-white/10 pt-2.5">
            <div
              className={`font-heading leading-snug ${
                isSteppedGrid ? 'text-base' : 'text-sm'
              } ${champion.isPlaceholder ? 'font-normal text-slate-300' : 'font-bold text-white'}`}
            >
              {champion.name}
            </div>
            {champion.subtitle ? (
              <div className="mt-0.5 truncate text-xs text-optic-lime">{champion.subtitle}</div>
            ) : null}
          </div>
        </article>

        {/* #02 Runner-Up (Left medium pedestal on sm+ stepped grid) */}
        <article
          className={`relative flex flex-col items-center justify-between overflow-hidden rounded-md border border-slate-300 bg-surface-elevated text-center ${
            isSteppedGrid ? 'p-4 sm:order-1 sm:min-h-[214px]' : 'p-3.5'
          }`}
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-slate-400 via-slate-300 to-slate-500"
          />

          <div className="flex flex-col items-center">
            <SilverMedalArt className={isSteppedGrid ? 'h-10 w-10' : 'h-9 w-9'} />
            <span className="font-scoreboard mt-1.5 inline-flex h-6 items-center justify-center rounded border border-slate-300 bg-slate-100 px-2.5 text-[11px] font-bold leading-none text-slate-700">
              #02
            </span>
            <div className="mt-1 text-[11px] font-medium text-ink-muted">
              {copy.knockout.podium.runnerUpEyebrow}
            </div>
            <div className="text-xs font-bold text-ink">{copy.knockout.podium.second}</div>
          </div>

          <div className="mt-2.5 w-full border-t border-border-subtle pt-2">
            <div
              className={`font-heading text-sm leading-snug ${
                runnerUp.isPlaceholder ? 'font-normal text-ink-muted' : 'font-bold text-ink'
              }`}
            >
              {runnerUp.name}
            </div>
            {runnerUp.subtitle ? (
              <div className="mt-0.5 truncate text-xs text-ink-muted">{runnerUp.subtitle}</div>
            ) : null}
          </div>
        </article>

        {/* #03 Third Place (Right lower pedestal on sm+ stepped grid) */}
        <article
          className={`relative flex flex-col items-center justify-between overflow-hidden rounded-md border border-amber-300/90 bg-surface-elevated text-center ${
            isSteppedGrid ? 'p-4 sm:order-3 sm:min-h-[198px]' : 'p-3.5'
          }`}
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-700 via-amber-500 to-amber-700"
          />

          <div className="flex flex-col items-center">
            <BronzeMedalArt className={isSteppedGrid ? 'h-10 w-10' : 'h-9 w-9'} />
            <span className="font-scoreboard mt-1.5 inline-flex h-6 items-center justify-center rounded border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-bold leading-none text-amber-800">
              #03
            </span>
            <div className="mt-1 text-[11px] font-medium text-ink-muted">
              {copy.knockout.podium.thirdPlaceEyebrow}
            </div>
            <div className="text-xs font-bold text-ink">{copy.knockout.podium.third}</div>
          </div>

          <div className="mt-2.5 w-full border-t border-border-subtle pt-2">
            <div
              className={`font-heading text-sm leading-snug ${
                thirdPlace.isPlaceholder ? 'font-normal text-ink-muted' : 'font-bold text-ink'
              }`}
            >
              {thirdPlace.name}
            </div>
            {thirdPlace.subtitle ? (
              <div className="mt-0.5 truncate text-xs text-ink-muted">{thirdPlace.subtitle}</div>
            ) : null}
          </div>
        </article>
      </div>
    </section>
  );
}
