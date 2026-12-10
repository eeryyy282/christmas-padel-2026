'use client';

import { useId, useMemo, useState } from 'react';
import { id as copy } from '@/i18n/id';
import {
  filterRundownItems,
  formatTimeWindowWib,
  type RundownFilterKey,
} from '@/lib/public-helpers';
import type { RundownStatus } from '@/lib/supabase/types';
import { useTournament } from './tournament-provider';

const FILTER_OPTIONS: readonly { key: RundownFilterKey; label: string }[] = [
  { key: 'all', label: copy.rundown.filters.all },
  { key: 'ongoing', label: copy.rundown.filters.ongoing },
  { key: 'pending', label: copy.rundown.filters.pending },
  { key: 'completed', label: copy.rundown.filters.completed },
];

const STATUS_BADGE_STYLES: Record<RundownStatus, { label: string; className: string }> = {
  ongoing: {
    label: copy.rundown.status.ongoing,
    className: 'bg-optic-lime font-bold text-court-navy',
  },
  pending: {
    label: copy.rundown.status.pending,
    className: 'bg-surface-muted font-medium text-ink-muted',
  },
  completed: {
    label: copy.rundown.status.completed,
    className: 'bg-emerald-50 font-semibold text-success border border-emerald-200',
  },
  delayed: {
    label: copy.rundown.status.delayed,
    className: 'bg-amber-50 font-semibold text-warning border border-amber-200',
  },
};

function StatusBadge({ status }: { status: RundownStatus }) {
  const style = STATUS_BADGE_STYLES[status];
  return (
    <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs ${style.className}`}>
      {style.label}
    </span>
  );
}

export function RundownView() {
  const { snapshot } = useTournament();
  const [activeFilter, setActiveFilter] = useState<RundownFilterKey>('all');
  const headingId = useId();

  const filteredItems = useMemo(
    () => filterRundownItems(snapshot.rundownItems, activeFilter),
    [activeFilter, snapshot.rundownItems],
  );

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id={headingId} className="text-lg font-bold tracking-tight text-ink">
          {copy.rundown.title}
        </h2>

        <div
          role="group"
          aria-label={copy.rundown.filterLabel}
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          {FILTER_OPTIONS.map((option) => {
            const isActive = activeFilter === option.key;
            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveFilter(option.key)}
                className={`flex-none rounded px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue ${
                  isActive
                    ? 'bg-court-navy text-white'
                    : 'border border-border bg-surface-elevated text-ink-muted hover:border-court-navy/40 hover:text-ink'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {snapshot.rundownItems.length === 0 ? (
        <div className="rounded-md border border-border bg-surface-elevated p-6 text-sm text-ink-muted">
          {copy.rundown.empty}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-md border border-border bg-surface-elevated p-6 text-sm text-ink-muted">
          {copy.rundown.emptyFiltered}
        </div>
      ) : (
        <>
          {/* Mobile (< md): Stacked timeline cards on a 4-point grid */}
          <ol className="space-y-3 md:hidden">
            {filteredItems.map((item) => {
              const isOngoing = item.status === 'ongoing';
              return (
                <li
                  key={item.id}
                  className={`rounded-md border border-border p-4 transition-colors duration-150 ease-out ${
                    isOngoing
                      ? 'border-l-4 border-l-court-navy bg-slate-100/80'
                      : 'bg-surface-elevated'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-scoreboard text-sm font-semibold text-ink">
                        {formatTimeWindowWib(item.start_time, item.end_time, copy.common.wib)}
                      </span>
                      <span className="font-scoreboard text-xs text-ink-muted">
                        {item.duration_minutes} {copy.common.minutesShort}
                      </span>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>

                  <h3 className="mt-2 text-base font-semibold text-ink">{item.title}</h3>

                  {item.details ? (
                    <p className="mt-1 text-sm leading-relaxed text-ink-muted">{item.details}</p>
                  ) : null}

                  {item.notes ? (
                    <p className="mt-2 text-xs text-ink-muted">
                      <span className="font-medium text-ink">{copy.common.notes}:</span>{' '}
                      {item.notes}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border-subtle pt-2 text-xs text-ink-muted">
                    {item.area_court ? (
                      <span>
                        <span className="font-medium text-ink">{copy.rundown.columns.area}:</span>{' '}
                        {item.area_court}
                      </span>
                    ) : null}
                    {item.pic ? (
                      <span>
                        <span className="font-medium text-ink">{copy.rundown.columns.pic}:</span>{' '}
                        {item.pic}
                      </span>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Desktop (>= md): Semantic accessible data table with Deep Court Navy header */}
          <div
            tabIndex={0}
            role="region"
            aria-labelledby={headingId}
            className="hidden overflow-x-auto rounded-md border border-border bg-surface-elevated md:block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
          >
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">{copy.rundown.tableCaption}</caption>
              <thead>
                <tr className="bg-court-navy text-xs font-semibold text-slate-100">
                  <th scope="col" className="w-48 px-4 py-3">
                    {copy.rundown.columns.time}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {copy.rundown.columns.session}
                  </th>
                  <th scope="col" className="w-44 px-4 py-3">
                    {copy.rundown.columns.area}
                  </th>
                  <th scope="col" className="w-44 px-4 py-3">
                    {copy.rundown.columns.pic}
                  </th>
                  <th scope="col" className="w-32 px-4 py-3">
                    {copy.rundown.columns.status}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredItems.map((item) => {
                  const isOngoing = item.status === 'ongoing';
                  return (
                    <tr
                      key={item.id}
                      className={`align-top transition-colors duration-150 ease-out ${
                        isOngoing
                          ? 'bg-slate-100/80'
                          : 'bg-surface-elevated hover:bg-surface-subtle'
                      }`}
                    >
                      <th
                        scope="row"
                        className={`px-4 py-3 font-normal ${
                          isOngoing ? 'border-l-4 border-l-court-navy pl-3' : ''
                        }`}
                      >
                        <div className="font-scoreboard font-semibold text-ink">
                          {formatTimeWindowWib(item.start_time, item.end_time, copy.common.wib)}
                        </div>
                        <div className="font-scoreboard mt-0.5 text-xs text-ink-muted">
                          {item.duration_minutes} {copy.common.minutesShort}
                        </div>
                      </th>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-ink">{item.title}</div>
                        {item.details ? (
                          <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                            {item.details}
                          </p>
                        ) : null}
                        {item.notes ? (
                          <p className="mt-1 text-xs text-ink-muted">
                            <span className="font-medium text-ink">{copy.common.notes}:</span>{' '}
                            {item.notes}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink">{item.area_court || '—'}</td>
                      <td className="px-4 py-3 text-xs text-ink-muted">{item.pic || '—'}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
