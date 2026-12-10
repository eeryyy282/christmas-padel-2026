export interface IsoDateParts {
  year: number;
  monthIndex: number;
  day: number;
}

export interface CalendarDayCell {
  isoDate: string;
  year: number;
  monthIndex: number;
  day: number;
  isCurrentMonth: boolean;
}

export interface TimeHmParts {
  hour: number;
  minute: number;
}

export interface CountdownParts {
  isReached: boolean;
  totalSeconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export const HOURS_24: readonly string[] = Array.from({ length: 24 }, (_, idx) =>
  String(idx).padStart(2, '0'),
);

export const MINUTES_5_STEP: readonly string[] = Array.from({ length: 12 }, (_, idx) =>
  String(idx * 5).padStart(2, '0'),
);

const WIB_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;

export function parseIsoDateParts(isoDate: string): IsoDateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);

  const probe = new Date(Date.UTC(year, monthIndex, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== monthIndex ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, monthIndex, day };
}

export function formatIsoDate(year: number, monthIndex: number, day: number): string {
  const normalized = new Date(Date.UTC(year, monthIndex, day));
  const y = String(normalized.getUTCFullYear()).padStart(4, '0');
  const m = String(normalized.getUTCMonth() + 1).padStart(2, '0');
  const d = String(normalized.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIsoDateWib(nowMs: number = Date.now()): string {
  const wibDate = new Date(nowMs + WIB_UTC_OFFSET_MS);
  return formatIsoDate(wibDate.getUTCFullYear(), wibDate.getUTCMonth(), wibDate.getUTCDate());
}

export function shiftCalendarMonth(
  year: number,
  monthIndex: number,
  deltaMonths: number,
): { year: number; monthIndex: number } {
  const shifted = new Date(Date.UTC(year, monthIndex + deltaMonths, 1));
  return {
    year: shifted.getUTCFullYear(),
    monthIndex: shifted.getUTCMonth(),
  };
}

/**
 * Builds a deterministic 42-cell (6 weeks x 7 days) Monday-first calendar grid.
 */
export function buildCalendarMonthGrid(year: number, monthIndex: number): CalendarDayCell[] {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const mondayFirstOffset = (firstOfMonth.getUTCDay() + 6) % 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const dayOffset = 1 - mondayFirstOffset + i;
    const cellDate = new Date(Date.UTC(year, monthIndex, dayOffset));
    const cellYear = cellDate.getUTCFullYear();
    const cellMonthIndex = cellDate.getUTCMonth();
    const cellDay = cellDate.getUTCDate();

    cells.push({
      isoDate: formatIsoDate(cellYear, cellMonthIndex, cellDay),
      year: cellYear,
      monthIndex: cellMonthIndex,
      day: cellDay,
      isCurrentMonth: cellYear === year && cellMonthIndex === monthIndex,
    });
  }

  return cells;
}

export function parseTimeHmParts(value: string): TimeHmParts | null {
  const match = /^([01]?\d|2[0-3])[:.]([0-5]\d)(?::[0-5]\d)?$/.exec(value.trim());
  if (!match) {
    return null;
  }

  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
  };
}

export function formatTimeHm(hour: number, minute: number): string {
  const safeHour = ((Math.trunc(hour) % 24) + 24) % 24;
  const safeMinute = ((Math.trunc(minute) % 60) + 60) % 60;
  return `${String(safeHour).padStart(2, '0')}:${String(safeMinute).padStart(2, '0')}`;
}

export function stepMinuteInTimeHm(value: string, deltaMinutes: number): string {
  const parts = parseTimeHmParts(value) ?? { hour: 12, minute: 0 };
  const totalMinutes =
    (((parts.hour * 60 + parts.minute + Math.trunc(deltaMinutes)) % 1440) + 1440) % 1440;
  const nextHour = Math.floor(totalMinutes / 60);
  const nextMinute = totalMinutes % 60;
  return formatTimeHm(nextHour, nextMinute);
}

export function computeDurationMinutes(startTime: string, endTime: string): number | null {
  const start = parseTimeHmParts(startTime);
  const end = parseTimeHmParts(endTime);
  if (!start || !end) {
    return null;
  }

  const startTotal = start.hour * 60 + start.minute;
  const endTotal = end.hour * 60 + end.minute;
  if (endTotal < startTotal) {
    return null;
  }

  return endTotal - startTotal;
}

export function parseWibTimeRangeLabel(
  label: string,
): { startTime: string; endTime: string } | null {
  const match =
    /^\s*([01]?\d|2[0-3])[:.]([0-5]\d)\s*[-–—]\s*([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*WIB)?\s*$/i.exec(
      label,
    );
  if (!match) {
    return null;
  }

  return {
    startTime: formatTimeHm(Number(match[1]), Number(match[2])),
    endTime: formatTimeHm(Number(match[3]), Number(match[4])),
  };
}

export function formatWibTimeRangeLabel(
  startTime: string,
  endTime: string,
  suffix = 'WIB',
): string {
  const start = parseTimeHmParts(startTime);
  const end = parseTimeHmParts(endTime);
  if (!start || !end) {
    return `${startTime} - ${endTime} ${suffix}`.trim();
  }

  const startDot = `${String(start.hour).padStart(2, '0')}.${String(start.minute).padStart(2, '0')}`;
  const endDot = `${String(end.hour).padStart(2, '0')}.${String(end.minute).padStart(2, '0')}`;
  return `${startDot} - ${endDot} ${suffix}`.trim();
}

export function buildKickoffTimestampMs(eventDate: string, kickoffTimeHm = '12:00'): number | null {
  const dateParts = parseIsoDateParts(eventDate);
  if (!dateParts) {
    return null;
  }

  const timeParts = parseTimeHmParts(kickoffTimeHm) ?? { hour: 12, minute: 0 };
  return (
    Date.UTC(
      dateParts.year,
      dateParts.monthIndex,
      dateParts.day,
      timeParts.hour,
      timeParts.minute,
    ) - WIB_UTC_OFFSET_MS
  );
}

export function computeCountdownParts(targetMs: number, nowMs: number): CountdownParts {
  if (!Number.isFinite(targetMs) || !Number.isFinite(nowMs) || nowMs >= targetMs) {
    return {
      isReached: true,
      totalSeconds: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }

  const totalSeconds = Math.floor((targetMs - nowMs) / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    isReached: false,
    totalSeconds,
    days,
    hours,
    minutes,
    seconds,
  };
}
