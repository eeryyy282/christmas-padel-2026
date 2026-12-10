import type { Json, RulesConfig, RundownItemRow } from '@/lib/supabase/types';

export type PublicTabKey = 'rundown' | 'pools' | 'bracket';
export type RundownFilterKey = 'all' | 'ongoing' | 'pending' | 'completed';

export interface ActiveRundownSelection {
  item: RundownItemRow;
  mode: 'ongoing' | 'upcoming';
}

const INDONESIAN_WEEKDAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const FALLBACK_RULES_CONFIG: RulesConfig = {
  group_race_to: 4,
  playoff_race_to: 3,
  qf_race_to: 4,
  sf_race_to: 5,
  third_place_race_to: 5,
  final_race_to: 6,
  golden_point: true,
};

export function parseTabParam(raw: string | string[] | null | undefined): PublicTabKey {
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  const normalized = candidate?.trim().toLowerCase();

  if (normalized === 'pools' || normalized === 'bracket' || normalized === 'rundown') {
    return normalized;
  }

  return 'rundown';
}

export function formatTimeWib(timeValue: string): string {
  const trimmed = timeValue.trim();
  const match = /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(trimmed);
  if (!match) {
    return trimmed;
  }

  const hours = (match[1] ?? '').padStart(2, '0');
  const minutes = match[2] ?? '00';
  return `${hours}:${minutes}`;
}

export function formatTimeWindowWib(startTime: string, endTime: string, suffix = 'WIB'): string {
  return `${formatTimeWib(startTime)} - ${formatTimeWib(endTime)} ${suffix}`;
}

export function formatIndonesianDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return isoDate;
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);

  const utcDate = new Date(Date.UTC(year, monthIndex, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== monthIndex ||
    utcDate.getUTCDate() !== day
  ) {
    return isoDate;
  }

  const weekday = INDONESIAN_WEEKDAYS[utcDate.getUTCDay()];
  const month = INDONESIAN_MONTHS[monthIndex];
  if (!weekday || !month) {
    return isoDate;
  }

  return `${weekday}, ${day} ${month} ${year}`;
}

function readPositiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : fallback;
}

export function parseRulesConfig(raw: Json | null | undefined): RulesConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...FALLBACK_RULES_CONFIG };
  }

  const record = raw as Record<string, unknown>;
  return {
    group_race_to: readPositiveNumber(record.group_race_to, FALLBACK_RULES_CONFIG.group_race_to),
    playoff_race_to: readPositiveNumber(
      record.playoff_race_to,
      FALLBACK_RULES_CONFIG.playoff_race_to,
    ),
    qf_race_to: readPositiveNumber(record.qf_race_to, FALLBACK_RULES_CONFIG.qf_race_to),
    sf_race_to: readPositiveNumber(record.sf_race_to, FALLBACK_RULES_CONFIG.sf_race_to),
    third_place_race_to: readPositiveNumber(
      record.third_place_race_to,
      FALLBACK_RULES_CONFIG.third_place_race_to,
    ),
    final_race_to: readPositiveNumber(record.final_race_to, FALLBACK_RULES_CONFIG.final_race_to),
    golden_point:
      typeof record.golden_point === 'boolean'
        ? record.golden_point
        : FALLBACK_RULES_CONFIG.golden_point,
  };
}

export function selectActiveRundownItem(
  items: readonly RundownItemRow[],
): ActiveRundownSelection | null {
  if (items.length === 0) {
    return null;
  }

  const ordered = [...items].sort((a, b) => a.sort_order - b.sort_order);

  const ongoing = ordered.find((item) => item.status === 'ongoing');
  if (ongoing) {
    return { item: ongoing, mode: 'ongoing' };
  }

  const nextPending = ordered.find((item) => item.status === 'pending');
  if (nextPending) {
    return { item: nextPending, mode: 'upcoming' };
  }

  const nextDelayed = ordered.find((item) => item.status === 'delayed');
  if (nextDelayed) {
    return { item: nextDelayed, mode: 'upcoming' };
  }

  return null;
}

export function filterRundownItems(
  items: readonly RundownItemRow[],
  filter: RundownFilterKey,
): RundownItemRow[] {
  const ordered = [...items].sort((a, b) => a.sort_order - b.sort_order);
  if (filter === 'all') {
    return ordered;
  }
  return ordered.filter((item) => item.status === filter);
}
