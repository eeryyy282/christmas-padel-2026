'use client';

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
      <div className="inline-flex min-h-8 max-w-full items-center gap-2 rounded border border-champagne/45 bg-pine-elevated px-3 py-1 text-xs font-bold leading-snug whitespace-normal break-words text-champagne">
        <span className="relative flex h-2 w-2 shrink-0">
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
      <div className="inline-flex min-h-8 max-w-full items-center gap-2 rounded border border-pine-border bg-pine-elevated px-3 py-1 text-xs font-semibold leading-snug whitespace-normal break-words text-stone-200">
        <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-champagne" />
        <span>{copy.header.countdown.eventCompleted}</span>
      </div>
    );
  }

  // Hydration-safe static badge prior to client mount (identical h-8 height to live timer)
  if (nowMs === null || targetMs === null) {
    return (
      <div className="inline-flex min-h-8 max-w-full items-center gap-2 rounded border border-pine-border bg-pine-elevated px-3 py-1 text-xs font-semibold leading-snug whitespace-normal break-words text-stone-200">
        <Timer aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-champagne" />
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
      <div className="inline-flex min-h-8 max-w-full items-center gap-2 rounded border border-champagne/35 bg-pine-elevated px-3 py-1 text-xs font-semibold leading-snug whitespace-normal break-words text-white">
        <span className="relative flex h-2 w-2 shrink-0">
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
      className="no-scrollbar inline-flex h-8 max-w-full shrink-0 items-center gap-2 overflow-x-auto overflow-y-hidden whitespace-nowrap rounded border border-pine-border bg-pine-elevated px-2.5 [overflow-anchor:none] sm:gap-2.5 sm:px-3"
    >
      <span className="hidden items-center gap-1.5 text-xs font-semibold text-stone-200 sm:inline-flex">
        <Timer aria-hidden="true" className="h-3.5 w-3.5 text-champagne" />
        {copy.header.countdown.upcomingLabel}
      </span>
      <Timer aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-champagne sm:hidden" />

      <span aria-hidden="true" className="hidden h-3.5 w-px bg-pine-border sm:inline-block" />

      <div className="flex items-center gap-1.5 sm:gap-2">
        {segments.map((segment, index) => (
          <div key={segment.unit} className="inline-flex items-baseline gap-0.5 sm:gap-1">
            <span className="font-scoreboard inline-block w-[2ch] text-center text-xs font-bold leading-none text-champagne sm:text-sm">
              {segment.value}
            </span>
            <span className="text-[10px] font-medium leading-none text-stone-200 sm:text-[11px]">
              {segment.unit}
            </span>
            {index < segments.length - 1 ? (
              <span aria-hidden="true" className="ml-0.5 text-xs leading-none text-stone-400">
                :
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
