'use client';

import Link from 'next/link';
import { id as copy } from '@/i18n/id';
import { formatIndonesianDate, formatTimeWindowWib } from '@/lib/public-helpers';
import { useTournament, type RealtimeConnectionStatus } from './tournament-provider';

const CONNECTION_META: Record<
  RealtimeConnectionStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  live: {
    label: copy.common.live,
    dotClass: 'bg-optic-lime',
    textClass: 'text-white',
  },
  syncing: {
    label: copy.common.syncing,
    dotClass: 'bg-amber-400',
    textClass: 'text-slate-200',
  },
  offline: {
    label: copy.common.offline,
    dotClass: 'bg-red-400',
    textClass: 'text-red-200',
  },
};

export function EventHeader() {
  const { snapshot, connectionStatus, rulesConfig, activeRundown } = useTournament();
  const { tournament } = snapshot;

  const formattedDate = formatIndonesianDate(tournament.event_date);
  const connection = CONNECTION_META[connectionStatus];
  const rt = copy.header.raceToShort;

  const ruleChips = [
    `${rt.group} ${rt.prefix}${rulesConfig.group_race_to}`,
    `${rt.playoff} ${rt.prefix}${rulesConfig.playoff_race_to}`,
    `${rt.qf} ${rt.prefix}${rulesConfig.qf_race_to}`,
    `${rt.sf} ${rt.prefix}${rulesConfig.sf_race_to}`,
    `${rt.thirdPlace} ${rt.prefix}${rulesConfig.third_place_race_to}`,
    `${rt.final} ${rt.prefix}${rulesConfig.final_race_to}`,
  ];

  return (
    <header className="court-header-pattern border-b border-court-navy-elevated text-white">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {tournament.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-300">
              <span className="font-semibold text-white">{tournament.venue}</span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span>{formattedDate}</span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="font-scoreboard text-white">{tournament.time_range_label}</span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="font-scoreboard text-slate-200">
                {tournament.court_count} {copy.header.courtsLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <div
              role="status"
              aria-live="polite"
              aria-label={copy.header.connectionLabel}
              className="inline-flex items-center gap-2 rounded border border-white/15 bg-court-navy-elevated px-2.5 py-1.5 text-xs font-medium"
            >
              <span
                aria-hidden="true"
                className={`inline-block h-2 w-2 rounded-full ${connection.dotClass}`}
              />
              <span className={connection.textClass}>{connection.label}</span>
            </div>

            <Link
              href="/admin"
              className="inline-flex items-center rounded border border-white/25 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-150 ease-out hover:border-optic-lime hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-optic-lime"
            >
              {copy.header.adminLink}
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3 text-xs">
          <span className="rounded border border-white/15 bg-court-navy-elevated px-2.5 py-1 font-medium text-white">
            {tournament.format_label}
          </span>

          {ruleChips.map((chip) => (
            <span
              key={chip}
              className="font-scoreboard rounded border border-white/10 bg-court-navy-elevated/80 px-2 py-1 text-[11px] text-slate-200"
            >
              {chip}
            </span>
          ))}

          {rulesConfig.golden_point ? (
            <span className="rounded border border-optic-lime/40 bg-court-navy-elevated px-2.5 py-1 text-[11px] font-semibold text-optic-lime">
              {copy.header.goldenPointLabel}
            </span>
          ) : null}
        </div>

        {activeRundown ? (
          <section
            aria-label={
              activeRundown.mode === 'ongoing'
                ? copy.header.activeSessionPrefix
                : copy.header.nextSessionPrefix
            }
            className={`mt-4 rounded-md border border-white/10 border-l-4 bg-court-navy-elevated px-4 py-3 ${
              activeRundown.mode === 'ongoing' ? 'border-l-optic-lime' : 'border-l-slate-400'
            }`}
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span
                    className={`text-xs font-bold ${
                      activeRundown.mode === 'ongoing' ? 'text-optic-lime' : 'text-slate-300'
                    }`}
                  >
                    {activeRundown.mode === 'ongoing'
                      ? copy.header.activeSessionPrefix
                      : copy.header.nextSessionPrefix}
                  </span>
                  <span className="font-scoreboard text-xs font-medium text-slate-200">
                    {formatTimeWindowWib(
                      activeRundown.item.start_time,
                      activeRundown.item.end_time,
                      copy.common.wib,
                    )}
                  </span>
                </div>
                <p className="text-sm font-bold text-white sm:text-base">
                  {activeRundown.item.title}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 sm:shrink-0 sm:text-right">
                {activeRundown.item.area_court ? (
                  <span>
                    <span className="font-semibold text-white">{copy.rundown.columns.area}:</span>{' '}
                    {activeRundown.item.area_court}
                  </span>
                ) : null}
                {activeRundown.item.pic ? (
                  <span>
                    <span className="font-semibold text-white">{copy.rundown.columns.pic}:</span>{' '}
                    {activeRundown.item.pic}
                  </span>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </header>
  );
}
