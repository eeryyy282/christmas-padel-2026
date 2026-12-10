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
    dotClass: 'bg-success',
    textClass: 'text-ink',
  },
  syncing: {
    label: copy.common.syncing,
    dotClass: 'bg-warning',
    textClass: 'text-ink-muted',
  },
  offline: {
    label: copy.common.offline,
    dotClass: 'bg-danger',
    textClass: 'text-danger',
  },
};

export function EventHeader() {
  const { snapshot, connectionStatus, rulesConfig, activeRundown } = useTournament();
  const { tournament } = snapshot;

  const formattedDate = formatIndonesianDate(tournament.event_date);
  const connection = CONNECTION_META[connectionStatus];
  const rt = copy.header.raceToShort;

  const rulesSummary = [
    `${rt.group} ${rt.prefix}${rulesConfig.group_race_to}`,
    `${rt.playoff} ${rt.prefix}${rulesConfig.playoff_race_to}`,
    `${rt.qf} ${rt.prefix}${rulesConfig.qf_race_to}`,
    `${rt.sf} ${rt.prefix}${rulesConfig.sf_race_to}`,
    `${rt.thirdPlace} ${rt.prefix}${rulesConfig.third_place_race_to}`,
    `${rt.final} ${rt.prefix}${rulesConfig.final_race_to}`,
  ].join(' · ');

  return (
    <header className="border-b border-border bg-surface-elevated">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {tournament.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
              <span className="font-medium text-ink">{tournament.venue}</span>
              <span aria-hidden="true">·</span>
              <span>{formattedDate}</span>
              <span aria-hidden="true">·</span>
              <span className="font-scoreboard text-ink">{tournament.time_range_label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-scoreboard">
                {tournament.court_count} {copy.header.courtsLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <div
              role="status"
              aria-live="polite"
              aria-label={copy.header.connectionLabel}
              className="inline-flex items-center gap-2 text-xs font-medium"
            >
              <span
                aria-hidden="true"
                className={`inline-block h-2 w-2 rounded-full ${connection.dotClass}`}
              />
              <span className={connection.textClass}>{connection.label}</span>
            </div>

            <Link
              href="/admin"
              className="text-xs font-medium text-ink-muted underline-offset-4 transition-colors duration-150 ease-out hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {copy.header.adminLink}
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-3 text-xs text-ink-muted">
          <span className="font-medium text-ink">{tournament.format_label}</span>
          <span aria-hidden="true">·</span>
          <span className="font-scoreboard">{rulesSummary}</span>
          {rulesConfig.golden_point ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-ink">{copy.header.goldenPointLabel}</span>
            </>
          ) : null}
        </div>

        {activeRundown ? (
          <section
            aria-label={
              activeRundown.mode === 'ongoing'
                ? copy.header.activeSessionPrefix
                : copy.header.nextSessionPrefix
            }
            className={`mt-4 rounded-md border border-border border-l-4 px-4 py-3 ${
              activeRundown.mode === 'ongoing'
                ? 'border-l-accent bg-accent-subtle/40'
                : 'border-l-ink bg-surface'
            }`}
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span
                    className={`text-xs font-semibold ${
                      activeRundown.mode === 'ongoing' ? 'text-accent' : 'text-ink-muted'
                    }`}
                  >
                    {activeRundown.mode === 'ongoing'
                      ? copy.header.activeSessionPrefix
                      : copy.header.nextSessionPrefix}
                  </span>
                  <span className="font-scoreboard text-xs font-medium text-ink">
                    {formatTimeWindowWib(
                      activeRundown.item.start_time,
                      activeRundown.item.end_time,
                      copy.common.wib,
                    )}
                  </span>
                </div>
                <p className="text-sm font-semibold text-ink sm:text-base">
                  {activeRundown.item.title}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted sm:shrink-0 sm:text-right">
                {activeRundown.item.area_court ? (
                  <span>
                    <span className="font-medium text-ink">{copy.rundown.columns.area}:</span>{' '}
                    {activeRundown.item.area_court}
                  </span>
                ) : null}
                {activeRundown.item.pic ? (
                  <span>
                    <span className="font-medium text-ink">{copy.rundown.columns.pic}:</span>{' '}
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
