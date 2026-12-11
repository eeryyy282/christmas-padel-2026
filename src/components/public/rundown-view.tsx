'use client';

import { motion } from 'framer-motion';
import { AlertTriangle, Check, Clock, MapPin, User } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { PadelRacketEmblem } from '@/components/ui/padel-illustrations';
import { RundownPhaseBadge } from '@/components/ui/rundown-phase-badge';
import { id as copy } from '@/i18n/id';
import {
  classifyRundownPhase,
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
    className: 'bg-champagne font-bold text-pine ring-1 ring-inset ring-pine/25',
  },
  pending: {
    label: copy.rundown.status.pending,
    className: 'border border-border bg-surface-subtle font-medium text-ink-muted',
  },
  completed: {
    label: copy.rundown.status.completed,
    className: 'border border-emerald-200 bg-emerald-50 font-semibold text-pine',
  },
  delayed: {
    label: copy.rundown.status.delayed,
    className: 'border border-amber-200 bg-amber-50 font-semibold text-warning',
  },
};

function StatusBadge({ status }: { status: RundownStatus }) {
  const style = STATUS_BADGE_STYLES[status];
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center justify-center rounded px-2.5 text-xs leading-none ${style.className}`}
    >
      {style.label}
    </span>
  );
}

function TimelineRailNode({ status }: { status: RundownStatus }) {
  if (status === 'completed') {
    return (
      <span
        aria-hidden="true"
        className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-pine bg-pine text-champagne shadow-2xs"
      >
        <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
      </span>
    );
  }

  if (status === 'ongoing') {
    return (
      <span className="relative flex h-6 w-6 items-center justify-center">
        <span
          aria-hidden="true"
          className="animate-live-radar absolute inline-flex h-full w-full rounded-full bg-pine/35"
        />
        <span
          aria-hidden="true"
          className="relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-pine bg-pine shadow-xs"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-champagne" />
        </span>
      </span>
    );
  }

  if (status === 'delayed') {
    return (
      <span
        aria-hidden="true"
        className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-amber-500 bg-amber-50 text-warning"
      >
        <AlertTriangle className="h-3 w-3" />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-border bg-surface-elevated"
    >
      <span className="h-2 w-2 rounded-full bg-border" />
    </span>
  );
}

/**
 * Per-item progressive vertical rail segment linking the exact bottom edge of
 * Node[i] (top-10 = 40px) to the exact top edge of Node[i+1] (-bottom-4 = 100% + 16px)
 * with zero gap and zero overlap over node icons.
 */
function TimelineConnectorSegment({
  currentStatus,
  nextStatus,
}: {
  currentStatus: RundownStatus;
  nextStatus: RundownStatus;
}) {
  // 1. Segment leading into an ongoing ("Berlangsung") session: animated Champagne Gold flow
  if (nextStatus === 'ongoing') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-4 left-3 top-10 z-0 w-[3px] -translate-x-1/2 overflow-hidden rounded-full bg-pine/20 ring-1 ring-pine/35 sm:left-4"
      >
        <motion.span
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformOrigin: 'top' }}
          className="animate-timeline-flow block h-full w-full bg-champagne"
        />
      </div>
    );
  }

  // 2. Segment adjacent to a delayed ("Tertunda") session: crisp amber dashed/tinted connector
  if (currentStatus === 'delayed' || nextStatus === 'delayed') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-4 left-3 top-10 z-0 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-amber-500 bg-amber-100/80 sm:left-4"
      />
    );
  }

  // 3. Segment below a completed session leading into a completed session: solid Deep Pine Emerald
  if (currentStatus === 'completed' && nextStatus === 'completed') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-4 left-3 top-10 z-0 w-0.5 -translate-x-1/2 overflow-hidden bg-border sm:left-4"
      >
        <motion.span
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformOrigin: 'top' }}
          className="block h-full w-full bg-pine"
        />
      </div>
    );
  }

  // 4. Upcoming pending segments: muted warm stone (#E5E0D8) ready to illuminate
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-4 left-3 top-10 z-0 w-0.5 -translate-x-1/2 bg-border transition-colors duration-300 sm:left-4"
    />
  );
}

const TIMELINE_LIST_VARIANTS = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.03,
    },
  },
};

const TIMELINE_ITEM_VARIANTS = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: 'easeOut' as const },
  },
};

export function RundownView() {
  const { effectiveRundownItems } = useTournament();
  const [activeFilter, setActiveFilter] = useState<RundownFilterKey>('all');
  const headingId = useId();

  const totalSessions = effectiveRundownItems.length;
  const completedSessions = useMemo(
    () => effectiveRundownItems.filter((item) => item.status === 'completed').length,
    [effectiveRundownItems],
  );
  const progressPct = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;

  const filteredItems = useMemo(
    () => filterRundownItems(effectiveRundownItems, activeFilter),
    [activeFilter, effectiveRundownItems],
  );

  return (
    <section aria-labelledby={headingId} className="space-y-5">
      {/* Matchday Progress Header + Status Filter Chips */}
      <div className="rounded-md border border-border bg-surface-elevated p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id={headingId} className="text-lg font-bold tracking-tight text-ink">
              {copy.rundown.title}
            </h2>

            {totalSessions > 0 ? (
              <span className="inline-flex h-6 items-center gap-1.5 rounded bg-pine px-2.5 text-xs font-semibold leading-none text-white">
                <span className="font-scoreboard font-bold leading-none text-champagne">
                  {completedSessions}/{totalSessions}
                </span>
                <span className="leading-none text-stone-200">{copy.rundown.progressLabel}</span>
              </span>
            ) : null}
          </div>

          <div
            role="group"
            aria-label={copy.rundown.filterLabel}
            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto overflow-y-hidden"
          >
            {FILTER_OPTIONS.map((option) => {
              const isActive = activeFilter === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveFilter(option.key)}
                  className={`relative flex-none rounded px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue ${
                    isActive
                      ? 'text-white'
                      : 'border border-border bg-surface-subtle text-ink-muted hover:border-pine/40 hover:text-ink'
                  }`}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="public-rundown-filter-pill"
                      transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      className="absolute inset-0 rounded bg-pine"
                    />
                  ) : null}
                  <span className="relative z-10">{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated Festive Padel Club Completion Bar */}
        {totalSessions > 0 ? (
          <div className="mt-3.5 flex items-center gap-3">
            <div
              role="progressbar"
              aria-label={copy.rundown.progressAriaLabel}
              aria-valuemin={0}
              aria-valuemax={totalSessions}
              aria-valuenow={completedSessions}
              className="h-2 flex-1 overflow-hidden rounded-full bg-pine"
            >
              <motion.div
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full bg-champagne"
              />
            </div>
            <span className="font-scoreboard w-10 text-right text-xs font-bold text-pine">
              {progressPct}%
            </span>
          </div>
        ) : null}
      </div>

      {totalSessions === 0 ? (
        <div className="flex items-center gap-3 rounded-md border border-border bg-surface-elevated p-6 text-sm text-ink-muted">
          <PadelRacketEmblem variant="light" className="h-9 w-9" />
          <span>{copy.rundown.empty}</span>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex items-center gap-3 rounded-md border border-border bg-surface-elevated p-6 text-sm text-ink-muted">
          <PadelRacketEmblem variant="light" className="h-9 w-9" />
          <span>{copy.rundown.emptyFiltered}</span>
        </div>
      ) : (
        /* Progressive Vertical Broadcast Timeline with Per-Segment Connected Rails */
        <motion.ol
          key={activeFilter}
          role="list"
          variants={TIMELINE_LIST_VARIANTS}
          initial="hidden"
          animate="visible"
          className="list-none"
        >
          {filteredItems.map((item, index) => {
            const isOngoing = item.status === 'ongoing';
            const isCompleted = item.status === 'completed';
            const phaseKey = classifyRundownPhase(item);
            const nextItem = filteredItems[index + 1];

            return (
              <motion.li
                key={item.id}
                variants={TIMELINE_ITEM_VARIANTS}
                className="relative pb-3 pl-9 last:pb-0 sm:pl-11"
              >
                {nextItem ? (
                  <TimelineConnectorSegment
                    currentStatus={item.status}
                    nextStatus={nextItem.status}
                  />
                ) : null}

                <div className="absolute left-3 top-4 z-10 -translate-x-1/2 sm:left-4">
                  <TimelineRailNode status={item.status} />
                </div>

                <article
                  className={`rounded-md border p-4 transition-all duration-150 ease-out sm:px-5 sm:py-4 ${
                    isOngoing
                      ? 'border-pine border-l-4 border-l-pine bg-surface-elevated shadow-xs'
                      : isCompleted
                        ? 'border-border bg-surface-subtle/90 hover:border-pine/35 hover:bg-surface-elevated'
                        : 'border-border bg-surface-elevated hover:border-pine/45 hover:shadow-2xs'
                  }`}
                >
                  <div className="flex flex-col gap-3 md:grid md:grid-cols-[192px_1fr_auto] md:items-start md:gap-5">
                    {/* Time Window & Duration Block */}
                    <div className="flex flex-wrap items-center justify-between gap-2 md:block">
                      <div>
                        <div className="font-scoreboard text-sm font-bold text-pine">
                          {formatTimeWindowWib(item.start_time, item.end_time, copy.common.wib)}
                        </div>
                        <div className="mt-1.5 inline-flex h-6 items-center gap-1 rounded border border-border-subtle bg-surface-subtle px-2 text-xs leading-none text-ink-muted">
                          <Clock aria-hidden="true" className="h-3 w-3 shrink-0" />
                          <span className="leading-none">
                            <span className="font-scoreboard-inline font-semibold text-ink">
                              {item.duration_minutes}
                            </span>{' '}
                            {copy.common.minutesShort}
                          </span>
                        </div>
                      </div>

                      <div className="md:hidden">
                        <StatusBadge status={item.status} />
                      </div>
                    </div>

                    {/* Session Phase Tag, Focal Title, Description & Metadata Chips */}
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <RundownPhaseBadge phase={phaseKey} />
                      </div>

                      <h3
                        className={`font-heading text-[15px] font-bold leading-snug sm:text-base ${
                          isCompleted ? 'text-ink/85' : 'text-ink'
                        }`}
                      >
                        {item.title}
                      </h3>

                      {item.details ? (
                        <p className="text-sm leading-relaxed text-ink-muted">{item.details}</p>
                      ) : null}

                      {item.notes ? (
                        <p className="text-xs text-ink-muted">
                          <span className="font-semibold text-ink">{copy.common.notes}:</span>{' '}
                          {item.notes}
                        </p>
                      ) : null}

                      {item.area_court || item.pic ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                          {item.area_court ? (
                            <span className="inline-flex min-h-6 max-w-full items-center gap-1.5 rounded border border-border-subtle bg-surface-subtle px-2.5 py-1 font-medium leading-snug whitespace-normal break-words text-ink">
                              <MapPin
                                aria-hidden="true"
                                className="h-3.5 w-3.5 shrink-0 text-pine"
                              />
                              <span>{item.area_court}</span>
                            </span>
                          ) : null}
                          {item.pic ? (
                            <span className="inline-flex min-h-6 max-w-full items-center gap-1.5 rounded border border-border-subtle bg-surface-subtle px-2.5 py-1 leading-snug whitespace-normal break-words text-ink-muted">
                              <User
                                aria-hidden="true"
                                className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                              />
                              <span>{item.pic}</span>
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    {/* Desktop Status Column */}
                    <div className="hidden md:flex md:justify-end">
                      <StatusBadge status={item.status} />
                    </div>
                  </div>
                </article>
              </motion.li>
            );
          })}
        </motion.ol>
      )}
    </section>
  );
}
