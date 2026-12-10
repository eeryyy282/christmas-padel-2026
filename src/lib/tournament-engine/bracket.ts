import type { MatchRow, MatchStage, MatchStatus } from '@/lib/supabase/types';
import { computePlayoffBestTwo } from './playoff';
import { isValidNonNegativeInt, poolHasStandingActivity } from './standings';
import type {
  BracketState,
  BracketValidationError,
  DownstreamConflictResult,
  KnockoutMatchCode,
  KnockoutSeedingMode,
  PodiumState,
  PoolStandingEntry,
  PoolWithStandings,
  ResolvedKnockoutMatch,
} from './types';

interface KnockoutSlotTemplate {
  matchCode: KnockoutMatchCode;
  stage: Exclude<MatchStage, 'group'>;
  label: string;
  defaultRaceTo: number;
  teamAPlaceholder: string;
  teamBPlaceholder: string;
}

export const KNOCKOUT_SLOT_TEMPLATES: readonly KnockoutSlotTemplate[] = [
  {
    matchCode: 'PO-1',
    stage: 'playoff',
    label: 'MATCH PO-1',
    defaultRaceTo: 3,
    teamAPlaceholder: 'RU Grup A',
    teamBPlaceholder: 'RU Grup B',
  },
  {
    matchCode: 'PO-2',
    stage: 'playoff',
    label: 'MATCH PO-2',
    defaultRaceTo: 3,
    teamAPlaceholder: 'RU Grup C',
    teamBPlaceholder: 'RU Grup D',
  },
  {
    matchCode: 'PO-3',
    stage: 'playoff',
    label: 'MATCH PO-3',
    defaultRaceTo: 3,
    teamAPlaceholder: 'RU Grup E',
    teamBPlaceholder: 'RU Grup F',
  },
  {
    matchCode: 'QF-1',
    stage: 'qf',
    label: 'QUARTER FINAL 1',
    defaultRaceTo: 4,
    teamAPlaceholder: 'Juara Grup #1',
    teamBPlaceholder: 'Pemenang PO #1',
  },
  {
    matchCode: 'QF-2',
    stage: 'qf',
    label: 'QUARTER FINAL 2',
    defaultRaceTo: 4,
    teamAPlaceholder: 'Juara Grup #4',
    teamBPlaceholder: 'Juara Grup #5',
  },
  {
    matchCode: 'QF-3',
    stage: 'qf',
    label: 'QUARTER FINAL 3',
    defaultRaceTo: 4,
    teamAPlaceholder: 'Juara Grup #3',
    teamBPlaceholder: 'Juara Grup #6',
  },
  {
    matchCode: 'QF-4',
    stage: 'qf',
    label: 'QUARTER FINAL 4',
    defaultRaceTo: 4,
    teamAPlaceholder: 'Juara Grup #2',
    teamBPlaceholder: 'Pemenang PO #2',
  },
  {
    matchCode: 'SF-1',
    stage: 'sf',
    label: 'SEMI FINAL 1',
    defaultRaceTo: 5,
    teamAPlaceholder: 'Pemenang QF-1',
    teamBPlaceholder: 'Pemenang QF-2',
  },
  {
    matchCode: 'SF-2',
    stage: 'sf',
    label: 'SEMI FINAL 2',
    defaultRaceTo: 5,
    teamAPlaceholder: 'Pemenang QF-3',
    teamBPlaceholder: 'Pemenang QF-4',
  },
  {
    matchCode: '3RD',
    stage: 'third_place',
    label: 'PEREBUTAN JUARA 3',
    defaultRaceTo: 5,
    teamAPlaceholder: 'Kalah SF-1',
    teamBPlaceholder: 'Kalah SF-2',
  },
  {
    matchCode: 'FINAL',
    stage: 'final',
    label: 'GRAND FINAL',
    defaultRaceTo: 6,
    teamAPlaceholder: 'Pemenang SF-1',
    teamBPlaceholder: 'Pemenang SF-2',
  },
];

const KNOCKOUT_DEPENDENCY_GRAPH: Record<KnockoutMatchCode, readonly KnockoutMatchCode[]> = {
  'PO-1': ['QF-1', 'QF-4'],
  'PO-2': ['QF-1', 'QF-4'],
  'PO-3': ['QF-1', 'QF-4'],
  'QF-1': ['SF-1'],
  'QF-2': ['SF-1'],
  'QF-3': ['SF-2'],
  'QF-4': ['SF-2'],
  'SF-1': ['FINAL', '3RD'],
  'SF-2': ['FINAL', '3RD'],
  '3RD': [],
  FINAL: [],
};

const CONFLICT_DISPLAY_ORDER: readonly KnockoutMatchCode[] = [
  'PO-1',
  'PO-2',
  'PO-3',
  'QF-1',
  'QF-2',
  'QF-3',
  'QF-4',
  'SF-1',
  'SF-2',
  'FINAL',
  '3RD',
];

function isKnockoutMatchCode(code: string): code is KnockoutMatchCode {
  return code in KNOCKOUT_DEPENDENCY_GRAPH;
}

export function validateKnockoutMatch(
  matchCode: string,
  teamAId: string | null,
  teamBId: string | null,
  scoreA: number | null,
  scoreB: number | null,
  status: MatchStatus,
  winnerTeamId: string | null,
  isManualOverride: boolean,
): BracketValidationError[] {
  const errors: BracketValidationError[] = [];

  if (teamAId !== null && teamBId !== null && teamAId === teamBId) {
    errors.push({
      code: 'SAME_TEAM_MATCHUP',
      matchCode,
      detail: `Match ${matchCode} assigns the same team (${teamAId}) to both slots.`,
    });
  }

  const scoreAInvalid = scoreA !== null && !isValidNonNegativeInt(scoreA);
  const scoreBInvalid = scoreB !== null && !isValidNonNegativeInt(scoreB);
  if (scoreAInvalid || scoreBInvalid) {
    errors.push({
      code: 'INVALID_NEGATIVE_OR_NAN_SCORE',
      matchCode,
      detail: `Match ${matchCode} contains a negative, non-integer, or NaN score.`,
    });
  }

  if (status === 'completed' && !isManualOverride) {
    if (scoreA === null || scoreB === null) {
      errors.push({
        code: 'MISSING_COMPLETED_SCORES',
        matchCode,
        detail: `Completed knockout match ${matchCode} is missing score_a or score_b.`,
      });
    } else if (!scoreAInvalid && !scoreBInvalid && scoreA === scoreB) {
      errors.push({
        code: 'KNOCKOUT_TIE_NOT_ALLOWED',
        matchCode,
        detail: `Completed knockout match ${matchCode} cannot end in a tie (${scoreA}-${scoreB}).`,
      });
    }
  }

  if (
    winnerTeamId !== null &&
    teamAId !== null &&
    teamBId !== null &&
    winnerTeamId !== teamAId &&
    winnerTeamId !== teamBId
  ) {
    errors.push({
      code: 'WINNER_NOT_PARTICIPANT',
      matchCode,
      detail: `Winner ${winnerTeamId} is not a participant in match ${matchCode}.`,
    });
  }

  return errors;
}

function resolveWinnerAndLoser(
  teamAId: string | null,
  teamBId: string | null,
  scoreA: number | null,
  scoreB: number | null,
  status: MatchStatus,
  persistedWinnerId: string | null,
  isManualOverride: boolean,
  hasValidationErrors: boolean,
): { winnerTeamId: string | null; loserTeamId: string | null } {
  if (hasValidationErrors) {
    return { winnerTeamId: null, loserTeamId: null };
  }

  if (isManualOverride && persistedWinnerId) {
    if (teamAId && persistedWinnerId === teamAId) {
      return { winnerTeamId: teamAId, loserTeamId: teamBId };
    }
    if (teamBId && persistedWinnerId === teamBId) {
      return { winnerTeamId: teamBId, loserTeamId: teamAId };
    }
    return { winnerTeamId: persistedWinnerId, loserTeamId: null };
  }

  if (status === 'walkover') {
    if (!persistedWinnerId) {
      return { winnerTeamId: null, loserTeamId: null };
    }
    if (teamAId && persistedWinnerId === teamAId) {
      return { winnerTeamId: teamAId, loserTeamId: teamBId };
    }
    if (teamBId && persistedWinnerId === teamBId) {
      return { winnerTeamId: teamBId, loserTeamId: teamAId };
    }
    return { winnerTeamId: null, loserTeamId: null };
  }

  if (status !== 'completed') {
    return { winnerTeamId: null, loserTeamId: null };
  }

  if (!teamAId || !teamBId || !isValidNonNegativeInt(scoreA) || !isValidNonNegativeInt(scoreB)) {
    return { winnerTeamId: null, loserTeamId: null };
  }

  if (scoreA > scoreB) {
    return { winnerTeamId: teamAId, loserTeamId: teamBId };
  }
  if (scoreB > scoreA) {
    return { winnerTeamId: teamBId, loserTeamId: teamAId };
  }

  return { winnerTeamId: null, loserTeamId: null };
}

export function seedGroupWinners(
  poolsWithStandings: readonly PoolWithStandings[],
  mode: KnockoutSeedingMode,
): Array<PoolStandingEntry | null> {
  const orderedPools = [...poolsWithStandings].sort(
    (a, b) => a.pool.sort_order - b.pool.sort_order,
  );

  if (mode === 'pool_order') {
    const seededByPoolOrder: Array<PoolStandingEntry | null> = [];
    for (let index = 0; index < 6; index += 1) {
      const poolItem = orderedPools[index];
      seededByPoolOrder.push(
        poolItem && poolHasStandingActivity(poolItem) ? (poolItem.winner ?? null) : null,
      );
    }
    return seededByPoolOrder;
  }

  const activeWinners = orderedPools
    .filter(
      (item): item is PoolWithStandings & { winner: PoolStandingEntry } =>
        poolHasStandingActivity(item) && item.winner !== null,
    )
    .map((item) => ({
      winner: item.winner,
      poolOrder: item.pool.sort_order,
    }));

  activeWinners.sort((a, b) => {
    if (b.winner.wins !== a.winner.wins) {
      return b.winner.wins - a.winner.wins;
    }
    if (b.winner.gameDiff !== a.winner.gameDiff) {
      return b.winner.gameDiff - a.winner.gameDiff;
    }
    if (b.winner.gamesWon !== a.winner.gamesWon) {
      return b.winner.gamesWon - a.winner.gamesWon;
    }
    return a.poolOrder - b.poolOrder;
  });

  const seeded: Array<PoolStandingEntry | null> = [];
  for (let index = 0; index < 6; index += 1) {
    seeded.push(activeWinners[index]?.winner ?? null);
  }
  return seeded;
}

export function resolveBracketState(
  matches: readonly MatchRow[],
  poolsWithStandings: readonly PoolWithStandings[],
  options: { mode?: KnockoutSeedingMode } = {},
): BracketState {
  const mode: KnockoutSeedingMode = options.mode ?? 'performance';

  const sourceByCode = new Map<KnockoutMatchCode, MatchRow>();
  for (const match of matches) {
    if (match.stage !== 'group' && isKnockoutMatchCode(match.match_code)) {
      sourceByCode.set(match.match_code, match);
    }
  }

  const poolByCode = new Map<string, PoolWithStandings>(
    poolsWithStandings.map((item) => [item.pool.code.toUpperCase(), item]),
  );

  const allPoolStandings: PoolStandingEntry[] = poolsWithStandings.flatMap(
    (item) => item.standings,
  );
  const seededGroupWinners = seedGroupWinners(poolsWithStandings, mode);
  const validationErrors: BracketValidationError[] = [];
  const resolvedMap = {} as Record<KnockoutMatchCode, ResolvedKnockoutMatch>;

  const buildResolvedMatch = (
    template: KnockoutSlotTemplate,
    derivedTeamAId: string | null,
    derivedTeamBId: string | null,
  ): ResolvedKnockoutMatch => {
    const source = sourceByCode.get(template.matchCode);
    const isManualOverride = source?.is_manual_override ?? false;

    const teamAId = isManualOverride
      ? (source?.team_a_id ?? null)
      : (source?.team_a_id ?? derivedTeamAId ?? null);
    const teamBId = isManualOverride
      ? (source?.team_b_id ?? null)
      : (source?.team_b_id ?? derivedTeamBId ?? null);

    const scoreA = source?.score_a ?? null;
    const scoreB = source?.score_b ?? null;
    const status: MatchStatus = source?.status ?? 'scheduled';
    const persistedWinnerId = source?.winner_team_id ?? null;

    const errors = validateKnockoutMatch(
      template.matchCode,
      teamAId,
      teamBId,
      scoreA,
      scoreB,
      status,
      persistedWinnerId,
      isManualOverride,
    );
    validationErrors.push(...errors);

    const { winnerTeamId, loserTeamId } = resolveWinnerAndLoser(
      teamAId,
      teamBId,
      scoreA,
      scoreB,
      status,
      persistedWinnerId,
      isManualOverride,
      errors.length > 0,
    );

    const resolved: ResolvedKnockoutMatch = {
      matchCode: template.matchCode,
      stage: template.stage,
      sourceMatchId: source?.id ?? null,
      label: source?.label ?? template.label,
      courtName: source?.court_name ?? null,
      raceTo: source?.race_to ?? template.defaultRaceTo,
      teamAId,
      teamBId,
      teamAPlaceholder: source?.team_a_placeholder ?? template.teamAPlaceholder,
      teamBPlaceholder: source?.team_b_placeholder ?? template.teamBPlaceholder,
      scoreA,
      scoreB,
      winnerTeamId,
      loserTeamId,
      status,
      isManualOverride,
      overrideReason: source?.override_reason ?? null,
    };

    resolvedMap[template.matchCode] = resolved;
    return resolved;
  };

  const getActivePoolRunnerUpId = (code: string): string | null => {
    const pool = poolByCode.get(code);
    if (!pool || !poolHasStandingActivity(pool)) {
      return null;
    }
    return pool.runnerUp?.teamId ?? null;
  };

  // 1. Resolve Play-Off Runner-Up matches (PO-1: RU A vs B, PO-2: RU C vs D, PO-3: RU E vs F)
  const po1 = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[0]!,
    getActivePoolRunnerUpId('A'),
    getActivePoolRunnerUpId('B'),
  );
  const po2 = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[1]!,
    getActivePoolRunnerUpId('C'),
    getActivePoolRunnerUpId('D'),
  );
  const po3 = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[2]!,
    getActivePoolRunnerUpId('E'),
    getActivePoolRunnerUpId('F'),
  );

  // Build effective Play-Off MatchRows with resolved participant IDs so computePlayoffBestTwo works cleanly
  const effectivePlayoffRows: MatchRow[] = [po1, po2, po3].map((resolved, idx) => {
    const source = sourceByCode.get(resolved.matchCode);
    return {
      id: source?.id ?? `derived-${resolved.matchCode}`,
      tournament_id: source?.tournament_id ?? '',
      stage: 'playoff',
      pool_id: null,
      match_code: resolved.matchCode,
      label: resolved.label,
      court_name: resolved.courtName,
      race_to: resolved.raceTo,
      team_a_id: resolved.teamAId,
      team_b_id: resolved.teamBId,
      team_a_placeholder: resolved.teamAPlaceholder,
      team_b_placeholder: resolved.teamBPlaceholder,
      score_a: resolved.scoreA,
      score_b: resolved.scoreB,
      winner_team_id: resolved.winnerTeamId,
      status: resolved.status,
      is_manual_override: resolved.isManualOverride,
      override_reason: resolved.overrideReason,
      sort_order: idx + 1,
      updated_at: source?.updated_at ?? '',
    };
  });

  const qfSourceMatches = matches.filter((match) => match.stage === 'qf');
  const playoffBestTwo = computePlayoffBestTwo(
    effectivePlayoffRows,
    allPoolStandings,
    qfSourceMatches,
  );

  // 2. Resolve Quarter Finals (QF-1..QF-4)
  // QF-1: Group Winner #1 vs Play-Off Ticket #1
  // QF-2: Group Winner #4 vs Group Winner #5
  // QF-3: Group Winner #3 vs Group Winner #6
  // QF-4: Group Winner #2 vs Play-Off Ticket #2
  const qf1 = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[3]!,
    seededGroupWinners[0]?.teamId ?? null,
    playoffBestTwo.ticketOneTeamId,
  );
  const qf2 = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[4]!,
    seededGroupWinners[3]?.teamId ?? null,
    seededGroupWinners[4]?.teamId ?? null,
  );
  const qf3 = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[5]!,
    seededGroupWinners[2]?.teamId ?? null,
    seededGroupWinners[5]?.teamId ?? null,
  );
  const qf4 = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[6]!,
    seededGroupWinners[1]?.teamId ?? null,
    playoffBestTwo.ticketTwoTeamId,
  );

  // 3. Resolve Semi Finals (SF-1: W(QF-1) vs W(QF-2), SF-2: W(QF-3) vs W(QF-4))
  const sf1 = buildResolvedMatch(KNOCKOUT_SLOT_TEMPLATES[7]!, qf1.winnerTeamId, qf2.winnerTeamId);
  const sf2 = buildResolvedMatch(KNOCKOUT_SLOT_TEMPLATES[8]!, qf3.winnerTeamId, qf4.winnerTeamId);

  // 4. Resolve 3rd Place (L(SF-1) vs L(SF-2)) and Grand Final (W(SF-1) vs W(SF-2))
  const thirdPlace = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[9]!,
    sf1.loserTeamId,
    sf2.loserTeamId,
  );
  const grandFinal = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[10]!,
    sf1.winnerTeamId,
    sf2.winnerTeamId,
  );

  const podium: PodiumState = {
    championTeamId: grandFinal.winnerTeamId,
    runnerUpTeamId: grandFinal.loserTeamId,
    thirdPlaceTeamId: thirdPlace.winnerTeamId,
  };

  return {
    mode,
    matchesByCode: resolvedMap,
    orderedMatches: [po1, po2, po3, qf1, qf2, qf3, qf4, sf1, sf2, thirdPlace, grandFinal],
    playoffBestTwo,
    podium,
    validationErrors,
  };
}

function collectTransitiveDescendants(startCode: KnockoutMatchCode): KnockoutMatchCode[] {
  const visited = new Set<KnockoutMatchCode>();
  const queue: KnockoutMatchCode[] = [...KNOCKOUT_DEPENDENCY_GRAPH[startCode]];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || visited.has(current)) {
      continue;
    }
    visited.add(current);
    for (const child of KNOCKOUT_DEPENDENCY_GRAPH[current]) {
      if (!visited.has(child)) {
        queue.push(child);
      }
    }
  }

  return CONFLICT_DISPLAY_ORDER.filter((code) => visited.has(code));
}

function isMatchAlreadyPlayed(match: MatchRow | undefined): boolean {
  if (!match) {
    return false;
  }

  return (
    match.status !== 'scheduled' ||
    match.score_a !== null ||
    match.score_b !== null ||
    match.winner_team_id !== null
  );
}

export function detectDownstreamConflicts(
  editedMatchCode: KnockoutMatchCode,
  matches: readonly MatchRow[],
): DownstreamConflictResult {
  const matchByCode = new Map<KnockoutMatchCode, MatchRow>();
  for (const match of matches) {
    if (isKnockoutMatchCode(match.match_code)) {
      matchByCode.set(match.match_code, match);
    }
  }

  const allDescendants = collectTransitiveDescendants(editedMatchCode);
  const playedSet = new Set<KnockoutMatchCode>();
  const affectedSet = new Set<KnockoutMatchCode>();
  const manuallyLockedSet = new Set<KnockoutMatchCode>();

  for (const descendantCode of allDescendants) {
    const match = matchByCode.get(descendantCode);
    if (isMatchAlreadyPlayed(match)) {
      playedSet.add(descendantCode);
      affectedSet.add(descendantCode);

      for (const transitiveChild of collectTransitiveDescendants(descendantCode)) {
        affectedSet.add(transitiveChild);
      }
    }
  }

  for (const affectedCode of affectedSet) {
    if (matchByCode.get(affectedCode)?.is_manual_override) {
      manuallyLockedSet.add(affectedCode);
    }
  }

  const playedMatchCodes = CONFLICT_DISPLAY_ORDER.filter((code) => playedSet.has(code));
  const affectedMatchCodes = CONFLICT_DISPLAY_ORDER.filter((code) => affectedSet.has(code));
  const manuallyLockedMatchCodes = CONFLICT_DISPLAY_ORDER.filter((code) =>
    manuallyLockedSet.has(code),
  );

  return {
    hasConflict: playedMatchCodes.length > 0,
    affectedMatchCodes,
    playedMatchCodes,
    manuallyLockedMatchCodes,
  };
}
