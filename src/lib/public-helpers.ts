import type { Json, MatchRow, RulesConfig, RundownItemRow, TeamRow } from '@/lib/supabase/types';
import type {
  BracketState,
  PoolWithStandings,
  ResolvedKnockoutMatch,
} from '@/lib/tournament-engine';

export type PublicTabKey = 'rundown' | 'pools' | 'bracket';
export type AdminTabKey = 'rundown' | 'pools' | 'knockout' | 'settings';
export type RundownFilterKey = 'all' | 'ongoing' | 'pending' | 'completed';
export type BracketMobileStageKey = 'playoff' | 'qf' | 'sf' | 'final';
export type RundownPhaseCategory = 'agenda' | 'group' | 'knockout' | 'final';

export interface EffectiveRundownItem extends RundownItemRow {
  rawStatus: RundownItemRow['status'];
  isAutoTimed: boolean;
}

export interface PoolSearchFilterResult {
  filteredPools: PoolWithStandings[];
  matchedTeamIds: ReadonlySet<string>;
  totalMatchedTeams: number;
  isFiltering: boolean;
}

export interface ActiveRundownSelection {
  item: EffectiveRundownItem;
  mode: 'ongoing' | 'upcoming';
}

export interface ResolvedTeamDisplay {
  name: string;
  subtitle: string | null;
  isPlaceholder: boolean;
}

export interface PoolMatchesSummary {
  matches: MatchRow[];
  completedCount: number;
  totalCount: number;
}

export interface GroupedKnockoutStages {
  playoff: [ResolvedKnockoutMatch, ResolvedKnockoutMatch, ResolvedKnockoutMatch];
  qf: [ResolvedKnockoutMatch, ResolvedKnockoutMatch, ResolvedKnockoutMatch, ResolvedKnockoutMatch];
  sf: [ResolvedKnockoutMatch, ResolvedKnockoutMatch];
  thirdPlace: ResolvedKnockoutMatch;
  final: ResolvedKnockoutMatch;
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

export function parseAdminTabParam(raw: string | string[] | null | undefined): AdminTabKey {
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  const normalized = candidate?.trim().toLowerCase();

  if (
    normalized === 'rundown' ||
    normalized === 'pools' ||
    normalized === 'knockout' ||
    normalized === 'settings'
  ) {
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

export function compareRundownItemsChronologically(
  a: Pick<RundownItemRow, 'id' | 'sort_order' | 'start_time' | 'end_time'>,
  b: Pick<RundownItemRow, 'id' | 'sort_order' | 'start_time' | 'end_time'>,
): number {
  const startCmp = formatTimeWib(a.start_time).localeCompare(formatTimeWib(b.start_time));
  if (startCmp !== 0) {
    return startCmp;
  }

  const endCmp = formatTimeWib(a.end_time).localeCompare(formatTimeWib(b.end_time));
  if (endCmp !== 0) {
    return endCmp;
  }

  if (a.sort_order !== b.sort_order) {
    return a.sort_order - b.sort_order;
  }

  return a.id.localeCompare(b.id);
}

const WIB_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;

export function parseWibTimeToMinutes(timeValue: string): number | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(timeValue.trim());
  if (!match) {
    return null;
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

export function getWibClockSnapshot(nowDate: Date): { wibDateIso: string; wibMinutes: number } {
  const wibTime = new Date(nowDate.getTime() + WIB_UTC_OFFSET_MS);
  const year = String(wibTime.getUTCFullYear()).padStart(4, '0');
  const month = String(wibTime.getUTCMonth() + 1).padStart(2, '0');
  const day = String(wibTime.getUTCDate()).padStart(2, '0');
  const wibMinutes = wibTime.getUTCHours() * 60 + wibTime.getUTCMinutes();

  return {
    wibDateIso: `${year}-${month}-${day}`,
    wibMinutes,
  };
}

export function classifyRundownPhase(
  input: string | (Pick<RundownItemRow, 'title'> & { details?: string | null }),
): RundownPhaseCategory {
  const rawTitle = typeof input === 'string' ? input : input.title;
  const rawDetails = typeof input === 'string' ? '' : (input.details ?? '');
  const titleText = rawTitle.toLowerCase();
  const combined = `${titleText} ${rawDetails.toLowerCase()}`;

  if (
    /\b(registrasi|check-?in|opening|briefing|warm-?up|persiapan|door\s*prize|istirahat|refreshment)\b/i.test(
      titleText,
    )
  ) {
    return 'agenda';
  }

  if (
    /\b(quarter\s*final|semi\s*final|8\s*besar|4\s*besar|play-?off|runner[\s-]*up)\b/i.test(
      titleText,
    )
  ) {
    return 'knockout';
  }

  if (/\b(final|juara\s*3|awarding|closing|podium)\b/i.test(titleText)) {
    return 'final';
  }

  if (/\b(penyisihan|grup|pool|round[\s-]*robin)\b/i.test(combined)) {
    return 'group';
  }

  return 'agenda';
}

/**
 * Evaluates effective rundown item statuses in Asia/Jakarta (UTC+7 / WIB).
 * Explicit DB statuses ('ongoing', 'completed', 'delayed') always take priority;
 * 'pending' items automatically progress to 'ongoing' or 'completed' based on WIB clock.
 */
export function resolveEffectiveRundownItems(
  items: readonly RundownItemRow[],
  eventDate: string,
  nowDate: Date | null,
): EffectiveRundownItem[] {
  const ordered = [...items].sort(compareRundownItemsChronologically);
  const cleanEventDate = eventDate.trim();

  if (!nowDate || Number.isNaN(nowDate.getTime()) || !/^\d{4}-\d{2}-\d{2}$/.test(cleanEventDate)) {
    return ordered.map((item) => ({
      ...item,
      rawStatus: item.status,
      isAutoTimed: false,
    }));
  }

  const { wibDateIso, wibMinutes } = getWibClockSnapshot(nowDate);

  let lastManualOngoingIdx = -1;
  ordered.forEach((item, idx) => {
    if (item.status === 'ongoing') {
      lastManualOngoingIdx = idx;
    }
  });

  return ordered.map((item, idx) => {
    if (item.status !== 'pending') {
      return {
        ...item,
        rawStatus: item.status,
        isAutoTimed: false,
      };
    }

    if (wibDateIso < cleanEventDate) {
      return {
        ...item,
        rawStatus: 'pending',
        isAutoTimed: false,
      };
    }

    if (wibDateIso > cleanEventDate) {
      return {
        ...item,
        status: 'completed',
        rawStatus: 'pending',
        isAutoTimed: true,
      };
    }

    const startMin = parseWibTimeToMinutes(item.start_time);
    const endMin = parseWibTimeToMinutes(item.end_time);
    if (startMin === null || endMin === null) {
      return {
        ...item,
        rawStatus: 'pending',
        isAutoTimed: false,
      };
    }

    if (wibMinutes >= endMin) {
      return {
        ...item,
        status: 'completed',
        rawStatus: 'pending',
        isAutoTimed: true,
      };
    }

    if (wibMinutes >= startMin && wibMinutes < endMin && lastManualOngoingIdx <= idx) {
      return {
        ...item,
        status: 'ongoing',
        rawStatus: 'pending',
        isAutoTimed: true,
      };
    }

    return {
      ...item,
      rawStatus: 'pending',
      isAutoTimed: false,
    };
  });
}

function toEffectiveItem(item: RundownItemRow | EffectiveRundownItem): EffectiveRundownItem {
  if ('isAutoTimed' in item && 'rawStatus' in item) {
    return item;
  }
  return {
    ...item,
    rawStatus: item.status,
    isAutoTimed: false,
  };
}

export function selectActiveRundownItem(
  items: readonly (RundownItemRow | EffectiveRundownItem)[],
): ActiveRundownSelection | null {
  if (items.length === 0) {
    return null;
  }

  const ordered = items.map(toEffectiveItem).sort(compareRundownItemsChronologically);

  const manualOngoing = ordered.find((item) => item.status === 'ongoing' && !item.isAutoTimed);
  if (manualOngoing) {
    return { item: manualOngoing, mode: 'ongoing' };
  }

  const autoOngoing = ordered.find((item) => item.status === 'ongoing');
  if (autoOngoing) {
    return { item: autoOngoing, mode: 'ongoing' };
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

export function filterRundownItems<T extends RundownItemRow>(
  items: readonly T[],
  filter: RundownFilterKey,
): T[] {
  const ordered = [...items].sort(compareRundownItemsChronologically);
  if (filter === 'all') {
    return ordered;
  }
  return ordered.filter((item) => item.status === filter);
}

export function formatPlayerPairSubtitle(
  player1Name: string | null | undefined,
  player2Name: string | null | undefined,
): string | null {
  const p1 = player1Name?.trim() ?? '';
  const p2 = player2Name?.trim() ?? '';

  if (p1 && p2) {
    return `${p1} / ${p2}`;
  }
  if (p1) {
    return p1;
  }
  if (p2) {
    return p2;
  }
  return null;
}

export function formatSignedDiff(diff: number): string {
  if (diff > 0) {
    return `+${diff}`;
  }
  return `${diff}`;
}

export function buildTeamsByIdMap(teams: readonly TeamRow[]): Map<string, TeamRow> {
  return new Map(teams.map((team) => [team.id, team]));
}

export function resolveMatchTeamDisplay(
  teamId: string | null,
  placeholder: string | null,
  teamsById: ReadonlyMap<string, TeamRow>,
  fallbackLabel: string,
): ResolvedTeamDisplay {
  if (teamId) {
    const team = teamsById.get(teamId);
    if (team) {
      return {
        name: team.display_name,
        subtitle: formatPlayerPairSubtitle(team.player_1_name, team.player_2_name),
        isPlaceholder: false,
      };
    }
  }

  const trimmedPlaceholder = placeholder?.trim() ?? '';
  return {
    name: trimmedPlaceholder || fallbackLabel,
    subtitle: null,
    isPlaceholder: true,
  };
}

export function getPoolMatchesSummary(
  poolId: string,
  matches: readonly MatchRow[],
): PoolMatchesSummary {
  const poolMatches = matches
    .filter((match) => match.stage === 'group' && match.pool_id === poolId)
    .sort((a, b) => a.sort_order - b.sort_order);

  const completedCount = poolMatches.filter(
    (match) => match.status === 'completed' || match.status === 'walkover',
  ).length;

  return {
    matches: poolMatches,
    completedCount,
    totalCount: poolMatches.length,
  };
}

export function buildTeamSlotBadge(
  poolCode: string,
  slotNumber: number | null | undefined,
  fallbackRank: number,
): string {
  const cleanCode = poolCode.trim().toUpperCase();
  const slot =
    typeof slotNumber === 'number' && Number.isInteger(slotNumber) && slotNumber > 0
      ? slotNumber
      : fallbackRank;
  return `${cleanCode}${slot}`;
}

export function filterPoolsByTeamSearch(
  poolStandings: readonly PoolWithStandings[],
  teamsById: ReadonlyMap<string, TeamRow>,
  rawQuery: string,
): PoolSearchFilterResult {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return {
      filteredPools: [...poolStandings],
      matchedTeamIds: new Set<string>(),
      totalMatchedTeams: 0,
      isFiltering: false,
    };
  }

  const matchedTeamIds = new Set<string>();
  const filteredPools: PoolWithStandings[] = [];

  for (const poolItem of poolStandings) {
    const poolNameMatch =
      poolItem.pool.name.toLowerCase().includes(query) ||
      poolItem.pool.code.toLowerCase() === query;

    let poolHasTeamMatch = false;

    for (const entry of poolItem.standings) {
      const teamRow = teamsById.get(entry.teamId);
      const slotBadge = buildTeamSlotBadge(
        poolItem.pool.code,
        teamRow?.slot_number,
        entry.rank,
      ).toLowerCase();

      const isMatch =
        entry.displayName.toLowerCase().includes(query) ||
        entry.player1Name.toLowerCase().includes(query) ||
        entry.player2Name.toLowerCase().includes(query) ||
        slotBadge.includes(query);

      if (isMatch) {
        matchedTeamIds.add(entry.teamId);
        poolHasTeamMatch = true;
      }
    }

    if (poolHasTeamMatch || poolNameMatch) {
      filteredPools.push(poolItem);
    }
  }

  return {
    filteredPools,
    matchedTeamIds,
    totalMatchedTeams: matchedTeamIds.size,
    isFiltering: true,
  };
}

export function groupKnockoutMatchesByStage(bracketState: BracketState): GroupedKnockoutStages {
  const byCode = bracketState.matchesByCode;
  return {
    playoff: [byCode['PO-1'], byCode['PO-2'], byCode['PO-3']],
    qf: [byCode['QF-1'], byCode['QF-2'], byCode['QF-3'], byCode['QF-4']],
    sf: [byCode['SF-1'], byCode['SF-2']],
    thirdPlace: byCode['3RD'],
    final: byCode.FINAL,
  };
}
