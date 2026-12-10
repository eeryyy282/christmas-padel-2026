'use client';

import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  ClipboardCheck,
  Clock,
  GitBranch,
  MapPin,
  Trophy,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { PadelRacketEmblem } from '@/components/ui/padel-illustrations';
import { id as copy } from '@/i18n/id';
import {
  classifyRundownPhase,
  filterRundownItems,
  formatTimeWindowWib,
  type RundownFilterKey,
  type RundownPhaseCategory,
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
    className: 'bg-optic-lime font-bold text-court-navy ring-1 ring-inset ring-court-navy/20',
  },
  pending: {
    label: copy.rundown.status.pending,
    className: 'border border-border bg-surface-subtle font-medium text-ink-muted',
  },
  completed: {
    label: copy.rundown.status.completed,
    className: 'border border-emerald-200 bg-emerald-50 font-semibold text-success',
  },
  delayed: {
    label: copy.rundown.status.delayed,
    className: 'border border-amber-200 bg-amber-50 font-semibold text-warning',
  },
};

const PHASE_VISUAL_META: Record<
  RundownPhaseCategory,
  { label: string; icon: LucideIcon; badgeClass: string }
> = {
  checkin: {
    label: copy.rundown.phases.checkin,
    icon: ClipboardCheck,
    badgeClass: 'border-border-subtle bg-surface-subtle text-ink-muted',
  },
  group: {
    label: copy.rundown.phases.group,
    icon: Users,
    badgeClass: 'border-blue-200/80 bg-blue-50/80 text-court-blue',
  },
  knockout: {
    label: copy.rundown.phases.knockout,
    icon: GitBranch,
    badgeClass: 'border-slate-300 bg-slate-100 text-court-navy',
  },
  championship: {
    label: copy.rundown.phases.championship,
    icon: Trophy,
    badgeClass: 'border-amber-300/80 bg-amber-50 text-amber-800',
  },
};

function StatusBadge({ status }: { status: RundownStatus }) {
  const style = STATUS_BADGE_STYLES[status];
  return (
    <span className={`inline-flex items-center rounded px-2.5 py-1 text-xs ${style.className}`}>
      {style.label}
    </span>
  );
}

function TimelineRailNode({ status }: { status: RundownStatus }) {
  if (status === 'completed') {
    return (
      <span
        aria-hidden="true"
        className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-court-navy bg-court-navy text-white shadow-2xs"
      >
        <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
      </span>
    );
  }

  if (status === 'ongoing') {
    return (
      <span className="relative flex h-6 w-6 items-center justify-center">
        <span
          aria-hidden="true"
          className="animate-live-radar absolute inline-flex h-full w-full rounded-full bg-court-navy/35"
        />
        <span
          aria-hidden="true"
          className="relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-court-navy bg-court-navy shadow-xs"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-optic-lime" />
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
      <span className="h-2 w-2 rounded-full bg-slate-300" />
    </span>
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
  const { snapshot } = useTournament();
  const [activeFilter, setActiveFilter] = useState<RundownFilterKey>('all');
  const headingId = useId();

  const totalSessions = snapshot.rundownItems.length;
  const completedSessions = useMemo(
    () => snapshot.rundownItems.filter((item) => item.status === 'completed').length,
    [snapshot.rundownItems],
  );
  const progressPct = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;

  const filteredItems = useMemo(
    () => filterRundownItems(snapshot.rundownItems, activeFilter),
    [activeFilter, snapshot.rundownItems],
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
              <span className="inline-flex items-center gap-1.5 rounded bg-court-navy px-2.5 py-1 text-xs font-semibold text-white">
                <span className="font-scoreboard font-bold text-optic-lime">
                  {completedSessions}/{totalSessions}
                </span>
                <span className="text-slate-200">{copy.rundown.progressLabel}</span>
              </span>
            ) : null}
          </div>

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
                  className={`relative flex-none rounded px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue ${
                    isActive
                      ? 'text-white'
                      : 'border border-border bg-surface-subtle text-ink-muted hover:border-court-navy/40 hover:text-ink'
                  }`}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="public-rundown-filter-pill"
                      transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      className="absolute inset-0 rounded bg-court-navy"
                    />
                  ) : null}
                  <span className="relative z-10">{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated Premier Court Completion Bar */}
        {totalSessions > 0 ? (
          <div className="mt-3.5 flex items-center gap-3">
            <div
              role="progressbar"
              aria-label={copy.rundown.progressAriaLabel}
              aria-valuemin={0}
              aria-valuemax={totalSessions}
              aria-valuenow={completedSessions}
              className="h-2 flex-1 overflow-hidden rounded-full bg-court-navy"
            >
              <motion.div
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full bg-optic-lime"
              />
            </div>
            <span className="font-scoreboard w-10 text-right text-xs font-bold text-court-navy">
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
        /* Cohesive Vertical Broadcast Timeline */
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute bottom-5 left-3 top-5 w-0.5 -translate-x-1/2 bg-border sm:left-4"
          />

          <motion.ol
            key={activeFilter}
            role="list"
            variants={TIMELINE_LIST_VARIANTS}
            initial="hidden"
            animate="visible"
            className="space-y-3"
          >
            {filteredItems.map((item) => {
              const isOngoing = item.status === 'ongoing';
              const isCompleted = item.status === 'completed';
              const phaseKey = classifyRundownPhase(item);
              const phaseMeta = PHASE_VISUAL_META[phaseKey];
              const PhaseIcon = phaseMeta.icon;

              return (
                <motion.li
                  key={item.id}
                  variants={TIMELINE_ITEM_VARIANTS}
                  className="relative pl-9 sm:pl-11"
                >
                  <div className="absolute left-3 top-4 -translate-x-1/2 sm:left-4">
                    <TimelineRailNode status={item.status} />
                  </div>

                  <article
                    className={`rounded-md border p-4 transition-all duration-150 ease-out sm:px-5 sm:py-4 ${
                      isOngoing
                        ? 'border-court-navy border-l-4 border-l-court-navy bg-surface-elevated shadow-xs'
                        : isCompleted
                          ? 'border-border bg-surface-subtle/90 hover:border-court-navy/35 hover:bg-surface-elevated'
                          : 'border-border bg-surface-elevated hover:border-court-navy/45 hover:shadow-2xs'
                    }`}
                  >
                    <div className="flex flex-col gap-3 md:grid md:grid-cols-[192px_1fr_auto] md:items-start md:gap-5">
                      {/* Time Window & Duration Block */}
                      <div className="flex items-center justify-between gap-2 md:block">
                        <div>
                          <div className="font-scoreboard text-sm font-bold text-court-navy">
                            {formatTimeWindowWib(item.start_time, item.end_time, copy.common.wib)}
                          </div>
                          <div className="mt-1 inline-flex items-center gap-1 rounded border border-border-subtle bg-surface-subtle px-2 py-0.5 text-xs text-ink-muted">
                            <Clock aria-hidden="true" className="h-3 w-3 shrink-0" />
                            <span>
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
                          <span
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${phaseMeta.badgeClass}`}
                          >
                            <PhaseIcon aria-hidden="true" className="h-3 w-3 shrink-0" />
                            <span>{phaseMeta.label}</span>
                          </span>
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
                              <span className="inline-flex items-center gap-1.5 rounded border border-border-subtle bg-surface-subtle px-2.5 py-1 font-medium text-ink">
                                <MapPin
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5 shrink-0 text-court-navy"
                                />
                                <span>{item.area_court}</span>
                              </span>
                            ) : null}
                            {item.pic ? (
                              <span className="inline-flex items-center gap-1.5 rounded border border-border-subtle bg-surface-subtle px-2.5 py-1 text-ink-muted">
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
        </div>
      )}
    </section>
  );
}
