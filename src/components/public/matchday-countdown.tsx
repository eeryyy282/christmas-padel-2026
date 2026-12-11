'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Radio, Timer } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { id as copy } from '@/i18n/id';
import { buildKickoffTimestampMs, computeCountdownParts } from '@/lib/date-time-helpers';
import { formatTimeWib } from '@/lib/public-helpers';

export interface MatchdayCountdownProps {
  eventDate: string;
  kickoffTimeHm: string;
  hasOngoingSession: boolean;
  allSessionsCompleted: boolean;
}

export function MatchdayCountdown({
  eventDate,
  kickoffTimeHm,
  hasOngoingSession,
  allSessionsCompleted,
}: MatchdayCountdownProps) {
  const normalizedKickoff = formatTimeWib(kickoffTimeHm);
  const targetMs = useMemo(
    () => buildKickoffTimestampMs(eventDate, normalizedKickoff),
    [eventDate, normalizedKickoff],
  );

  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    if (hasOngoingSession || allSessionsCompleted || targetMs === null) {
      return;
    }

    setNowMs(Date.now());
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [allSessionsCompleted, hasOngoingSession, targetMs]);

  if (hasOngoingSession) {
    return (
      <div className="inline-flex h-8 items-center gap-2 rounded border border-champagne/45 bg-pine-elevated px-3 text-xs font-bold text-champagne">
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
        <Radio aria-hidden="true" className="h-3.5 w-3.5" />
        <span>{copy.header.countdown.liveInProgress}</span>
      </div>
    );
  }

  if (allSessionsCompleted) {
    return (
      <div className="inline-flex h-8 items-center gap-2 rounded border border-pine-border bg-pine-elevated px-3 text-xs font-semibold text-stone-200">
        <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-champagne" />
        <span>{copy.header.countdown.eventCompleted}</span>
      </div>
    );
  }

  // Hydration-safe static badge prior to client mount
  if (nowMs === null || targetMs === null) {
    return (
      <div className="inline-flex h-8 items-center gap-2 rounded border border-pine-border bg-pine-elevated px-3 text-xs font-semibold text-stone-200">
        <Timer aria-hidden="true" className="h-3.5 w-3.5 text-champagne" />
        <span>
          {copy.header.countdown.kickoffPrefix} ·{' '}
          <span className="font-scoreboard-inline font-bold text-white">
            {normalizedKickoff} {copy.common.wib}
          </span>
        </span>
      </div>
    );
  }

  const parts = computeCountdownParts(targetMs, nowMs);
  if (parts.isReached) {
    return (
      <div className="inline-flex h-8 items-center gap-2 rounded border border-champagne/35 bg-pine-elevated px-3 text-xs font-semibold text-white">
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
        <span>{copy.header.countdown.eventStarted}</span>
      </div>
    );
  }

  const segments = [
    { value: String(parts.days).padStart(2, '0'), unit: copy.header.countdown.daysShort },
    { value: String(parts.hours).padStart(2, '0'), unit: copy.header.countdown.hoursShort },
    { value: String(parts.minutes).padStart(2, '0'), unit: copy.header.countdown.minutesShort },
    { value: String(parts.seconds).padStart(2, '0'), unit: copy.header.countdown.secondsShort },
  ];

  return (
    <div
      role="timer"
      aria-label={copy.header.countdown.upcomingLabel}
      className="inline-flex min-h-8 flex-wrap items-center gap-2.5 rounded border border-pine-border bg-pine-elevated px-3 py-1"
    >
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-200">
        <Timer aria-hidden="true" className="h-3.5 w-3.5 text-champagne" />
        {copy.header.countdown.upcomingLabel}
      </span>

      <span aria-hidden="true" className="hidden h-3.5 w-px bg-pine-border sm:inline-block" />

      <div className="flex items-center gap-2">
        {segments.map((segment, index) => (
          <div key={segment.unit} className="inline-flex items-baseline gap-1">
            <span className="relative inline-flex overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={segment.value}
                  initial={{ y: 6, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -6, opacity: 0 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="font-scoreboard inline-block text-sm font-bold text-champagne"
                >
                  {segment.value}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="text-[11px] font-medium text-stone-200">{segment.unit}</span>
            {index < segments.length - 1 ? (
              <span aria-hidden="true" className="ml-0.5 text-xs text-stone-400">
                :
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
