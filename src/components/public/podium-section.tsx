'use client';

import { id as copy } from '@/i18n/id';
import { resolveMatchTeamDisplay } from '@/lib/public-helpers';
import type { TeamRow } from '@/lib/supabase/types';
import type { PodiumState } from '@/lib/tournament-engine';

interface PodiumSectionProps {
  podium: PodiumState;
  teamsById: ReadonlyMap<string, TeamRow>;
  layout?: 'grid' | 'stack';
}

function TrophyIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 text-optic-lime">
      <path
        d="M6 3h8v4a4 4 0 0 1-8 0V3Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M6 5H4a1.5 1.5 0 0 0 0 3h2m8-3h2a1.5 1.5 0 0 1 0 3h-2M10 11v4m-3 2h6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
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

  return (
    <section aria-label={copy.knockout.stageTitles.podium} className="space-y-3">
      <div
        className={
          layout === 'grid' ? 'grid grid-cols-1 gap-3 sm:grid-cols-3' : 'flex flex-col gap-3'
        }
      >
        {/* Juara 1 (Champion): Deep Court Navy + Optic Padel Lime top bar & trophy accent */}
        <article className="rounded-md border border-court-navy border-t-4 border-t-optic-lime bg-court-navy p-4 text-center text-white">
          <div className="inline-flex items-center justify-center gap-1.5">
            <TrophyIcon />
            <span className="font-scoreboard text-xs font-bold text-optic-lime">#01</span>
          </div>
          <div className="mt-1 text-xs font-semibold text-slate-300">
            {copy.knockout.podium.first}
          </div>
          <div
            className={`mt-2 font-heading text-sm ${
              champion.isPlaceholder ? 'font-normal text-slate-300' : 'font-bold text-white'
            }`}
          >
            {champion.name}
          </div>
          {champion.subtitle ? (
            <div className="mt-0.5 text-xs text-slate-300">{champion.subtitle}</div>
          ) : null}
        </article>

        {/* Juara 2 (Runner-Up): Clean white + dark Court Slate border */}
        <article className="rounded-md border border-border border-t-4 border-t-court-navy bg-surface-elevated p-4 text-center">
          <div className="font-scoreboard text-xs font-bold text-court-navy">#02</div>
          <div className="mt-1 text-xs font-semibold text-ink-muted">
            {copy.knockout.podium.second}
          </div>
          <div
            className={`mt-2 font-heading text-sm ${
              runnerUp.isPlaceholder ? 'font-normal text-ink-muted' : 'font-bold text-ink'
            }`}
          >
            {runnerUp.name}
          </div>
          {runnerUp.subtitle ? (
            <div className="mt-0.5 text-xs text-ink-muted">{runnerUp.subtitle}</div>
          ) : null}
        </article>

        {/* Juara 3: Clean white + crisp bronze border */}
        <article className="rounded-md border border-border border-t-4 border-t-bronze bg-surface-elevated p-4 text-center">
          <div className="font-scoreboard text-xs font-bold text-bronze">#03</div>
          <div className="mt-1 text-xs font-semibold text-ink-muted">
            {copy.knockout.podium.third}
          </div>
          <div
            className={`mt-2 font-heading text-sm ${
              thirdPlace.isPlaceholder ? 'font-normal text-ink-muted' : 'font-bold text-ink'
            }`}
          >
            {thirdPlace.name}
          </div>
          {thirdPlace.subtitle ? (
            <div className="mt-0.5 text-xs text-ink-muted">{thirdPlace.subtitle}</div>
          ) : null}
        </article>
      </div>
    </section>
  );
}
