'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Calendar,
  ChevronDown,
  Clock,
  LayoutGrid,
  MapPin,
  ScrollText,
  SlidersHorizontal,
  User,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { PadelCourtHeroArt, PadelRacketEmblem } from '@/components/ui/padel-illustrations';
import { id as copy } from '@/i18n/id';
import {
  buildTabUrl,
  compareRundownItemsChronologically,
  formatIndonesianDate,
  formatTimeWib,
  formatTimeWindowWib,
} from '@/lib/public-helpers';
import { MatchdayCountdown } from './matchday-countdown';
import { useTournament, type RealtimeConnectionStatus } from './tournament-provider';

const CONNECTION_META: Record<
  RealtimeConnectionStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  live: {
    label: copy.common.live,
    dotClass: 'bg-champagne',
    textClass: 'text-white',
  },
  syncing: {
    label: copy.common.syncing,
    dotClass: 'bg-amber-400',
    textClass: 'text-stone-200',
  },
  offline: {
    label: copy.common.offline,
    dotClass: 'bg-rose-400',
    textClass: 'text-rose-200',
  },
};

export interface EventHeaderProps {
  onOpenFullRules?: () => void;
}

export function EventHeader({ onOpenFullRules }: EventHeaderProps) {
  const { snapshot, effectiveRundownItems, connectionStatus, rulesConfig, activeRundown } =
    useTournament();
  const { tournament, matches } = snapshot;
  const [isRulesOpen, setIsRulesOpen] = useState(false);

  const formattedDate = formatIndonesianDate(tournament.event_date);
  const connection = CONNECTION_META[connectionStatus];
  const categoryBadgeLabel =
    rulesConfig.announcement.categoryLabel || copy.header.defaultCategoryBadge;

  const kickoffTimeHm = useMemo(() => {
    if (effectiveRundownItems.length === 0) {
      return '12:00';
    }
    const sorted = [...effectiveRundownItems].sort(compareRundownItemsChronologically);
    return sorted[0] ? formatTimeWib(sorted[0].start_time) : '12:00';
  }, [effectiveRundownItems]);

  const hasOngoingActivity = useMemo(
    () =>
      effectiveRundownItems.some((item) => item.status === 'ongoing') ||
      matches.some((match) => match.status === 'ongoing'),
    [effectiveRundownItems, matches],
  );

  const allSessionsCompleted = useMemo(
    () =>
      effectiveRundownItems.length > 0 &&
      effectiveRundownItems.every((item) => item.status === 'completed'),
    [effectiveRundownItems],
  );

  const stageRules = [
    { label: copy.header.raceToStages.group, raceTo: rulesConfig.group_race_to },
    { label: copy.header.raceToStages.qf, raceTo: rulesConfig.qf_race_to },
    { label: copy.header.raceToStages.sf, raceTo: rulesConfig.sf_race_to },
    { label: copy.header.raceToStages.thirdPlace, raceTo: rulesConfig.third_place_race_to },
    { label: copy.header.raceToStages.final, raceTo: rulesConfig.final_race_to, isFinal: true },
  ];

  const handleNavigateFullRules = () => {
    setIsRulesOpen(false);
    if (onOpenFullRules) {
      onOpenFullRules();
      return;
    }
    if (typeof window !== 'undefined') {
      const nextUrl = buildTabUrl(
        window.location.pathname,
        window.location.search,
        'rules',
        window.location.hash,
      );
      window.history.replaceState(null, '', nextUrl);
    }
  };

  return (
    <header className="court-header-pattern relative overflow-hidden border-b border-pine-border text-white [overflow-anchor:none]">
      <div className="relative mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-6">
        {/* Mobile (< lg) Subtle Right-Anchored Court Illustration Overlay with Soft Left-to-Right Mask */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 top-11 z-0 w-64 [mask-image:linear-gradient(to_right,transparent_0%,rgba(0,0,0,0.45)_38%,black_100%)] sm:right-2 sm:top-8 sm:w-80 lg:hidden"
        >
          <PadelCourtHeroArt courtOpacityClass="opacity-25" className="h-auto w-full opacity-90" />
        </div>

        {/* Top Broadcast Utility Bar */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-2.5">
            <PadelRacketEmblem variant="dark" className="h-7 w-7" />
            <span className="font-heading text-xs font-bold tracking-wide text-stone-200">
              {copy.header.eyebrow}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              role="status"
              aria-live="polite"
              aria-label={copy.header.connectionLabel}
              className="inline-flex h-8 items-center gap-2 rounded border border-pine-border bg-pine-elevated px-2.5 text-xs font-medium leading-none"
            >
              <span className="relative flex h-2 w-2">
                {connectionStatus === 'live' ? (
                  <span
                    aria-hidden="true"
                    className="animate-live-radar absolute inline-flex h-full w-full rounded-full bg-champagne"
                  />
                ) : null}
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-2 w-2 rounded-full ${connection.dotClass}`}
                />
              </span>
              <span className={connection.textClass}>{connection.label}</span>
            </div>

            <Link
              href="/admin"
              className="inline-flex h-8 items-center gap-1 rounded border border-white/25 bg-white/5 px-3 text-xs font-semibold leading-none text-white transition-colors duration-150 ease-out hover:border-champagne hover:text-champagne focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne"
            >
              <span>{copy.header.adminLink}</span>
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Desktop 2-Column Editorial Hero */}
        <div className="relative z-10 mt-4 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-3.5 lg:col-span-7">
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-[2rem]">
              {tournament.title}
            </h1>

            {/* Uniform Optical text-sm Metadata Strip */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-stone-200">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-champagne" />
                <span>{tournament.venue}</span>
              </span>

              <span className="inline-flex items-center gap-1.5">
                <Calendar aria-hidden="true" className="h-4 w-4 shrink-0 text-stone-300" />
                <span>{formattedDate}</span>
              </span>

              <span className="inline-flex items-center gap-1.5 text-white">
                <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-stone-300" />
                <span className="font-scoreboard-inline font-medium">
                  {tournament.time_range_label}
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5">
                <LayoutGrid aria-hidden="true" className="h-4 w-4 shrink-0 text-stone-300" />
                <span>
                  <span className="font-scoreboard-inline font-semibold text-white">
                    {tournament.court_count}
                  </span>{' '}
                  {copy.header.courtsLabel}
                </span>
              </span>
            </div>

            {/* Countdown + Refined Festive Category Badge */}
            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <span className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-md border border-berry-border bg-berry-tint px-2.5 py-1 text-xs font-bold leading-snug whitespace-normal break-words text-berry">
                <Award aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{categoryBadgeLabel}</span>
              </span>

              <MatchdayCountdown
                eventDate={tournament.event_date}
                kickoffTimeHm={kickoffTimeHm}
                hasOngoingSession={hasOngoingActivity}
                allSessionsCompleted={allSessionsCompleted}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-pine-border pt-3 text-xs text-stone-200">
              <span className="font-medium text-white">{tournament.format_label}</span>

              {rulesConfig.golden_point ? (
                <>
                  <span aria-hidden="true" className="text-stone-400">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-champagne">
                    <Zap aria-hidden="true" className="h-3.5 w-3.5" />
                    {copy.header.goldenPointLabel}
                  </span>
                </>
              ) : null}

              <button
                type="button"
                aria-expanded={isRulesOpen}
                onClick={() => setIsRulesOpen((prev) => !prev)}
                className="inline-flex h-7 items-center gap-1.5 rounded border border-white/20 bg-pine-elevated px-2.5 text-xs font-semibold leading-none text-white transition-colors duration-150 hover:border-champagne hover:text-champagne focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne"
              >
                <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{isRulesOpen ? copy.header.hideRules : copy.header.viewRules}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                    isRulesOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Right Column (lg+): Full Bespoke Festive Padel Club Court Vector Art */}
          <div className="hidden lg:col-span-5 lg:flex lg:justify-end">
            <PadelCourtHeroArt className="h-auto w-full max-w-[360px]" />
          </div>
        </div>

        {/* Interactive Collapsible Race-To Breakdown Drawer + Direct "Buka Peraturan Lengkap" Action */}
        <AnimatePresence initial={false}>
          {isRulesOpen ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 overflow-hidden"
            >
              <div className="mt-3 rounded-md border border-pine-border bg-pine-elevated p-3.5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-bold tracking-wide text-white">
                      {copy.header.rulesPopoverTitle}
                    </h2>
                    <p className="mt-0.5 text-xs font-medium text-champagne">
                      {rulesConfig.golden_point
                        ? copy.header.goldenPointActiveNote
                        : copy.header.goldenPointInactiveNote}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleNavigateFullRules}
                    className="inline-flex h-8 items-center gap-1.5 rounded bg-champagne px-3 text-xs font-bold leading-none text-pine transition-colors duration-150 hover:bg-champagne-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne"
                  >
                    <ScrollText aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                    <span>{copy.header.openFullRules}</span>
                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {stageRules.map((rule) => (
                    <div
                      key={rule.label}
                      className={`rounded border px-2.5 py-2 ${
                        rule.isFinal ? 'border-champagne/40 bg-pine' : 'border-pine-border bg-pine'
                      }`}
                    >
                      <div className="truncate text-[11px] font-medium text-stone-300">
                        {rule.label}
                      </div>
                      <div className="mt-0.5 text-xs font-bold text-white">
                        {copy.knockout.raceToPrefix}{' '}
                        <span className="font-scoreboard text-sm text-champagne">
                          {rule.raceTo}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Active / Next Session Broadcast Banner */}
        {activeRundown ? (
          <section
            aria-label={
              activeRundown.mode === 'ongoing'
                ? copy.header.activeSessionPrefix
                : copy.header.nextSessionPrefix
            }
            className={`relative z-10 mt-4 rounded-md border border-pine-border border-l-4 bg-pine-elevated px-4 py-3 ${
              activeRundown.mode === 'ongoing' ? 'border-l-champagne' : 'border-l-stone-400'
            }`}
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      activeRundown.mode === 'ongoing' ? 'text-champagne' : 'text-stone-300'
                    }`}
                  >
                    {activeRundown.mode === 'ongoing' ? (
                      <span className="relative flex h-2 w-2">
                        <span
                          aria-hidden="true"
                          className="animate-live-radar absolute inline-flex h-full w-full rounded-full bg-champagne"
                        />
                        <span
                          aria-hidden="true"
                          className="relative inline-flex h-2 w-2 rounded-full bg-champagne"
                        />
                      </span>
                    ) : null}
                    {activeRundown.mode === 'ongoing'
                      ? copy.header.activeSessionPrefix
                      : copy.header.nextSessionPrefix}
                  </span>

                  <span className="text-xs font-semibold text-stone-200">
                    <span className="font-scoreboard-inline">
                      {formatTimeWindowWib(
                        activeRundown.item.start_time,
                        activeRundown.item.end_time,
                        copy.common.wib,
                      )}
                    </span>
                  </span>
                </div>
                <p className="font-heading text-base font-bold leading-snug text-white">
                  {activeRundown.item.title}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-200 sm:shrink-0 sm:text-right">
                {activeRundown.item.area_court ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-champagne" />
                    <span className="font-medium text-white">{activeRundown.item.area_court}</span>
                  </span>
                ) : null}
                {activeRundown.item.pic ? (
                  <span className="inline-flex items-center gap-1.5">
                    <User aria-hidden="true" className="h-3.5 w-3.5 text-stone-300" />
                    <span>{activeRundown.item.pic}</span>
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
