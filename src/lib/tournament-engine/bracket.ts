import type { MatchRow, MatchStage, MatchStatus } from '@/lib/supabase/types';
import { isValidNonNegativeInt, poolHasStandingActivity } from './standings';
import type {
  BracketState,
  BracketValidationError,
  DirectQuarterFinalSeedSlot,
  DownstreamConflictResult,
  KnockoutMatchCode,
  PodiumState,
  PoolWithStandings,
  QuarterFinalMatchCode,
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
    matchCode: 'QF-1',
    stage: 'qf',
    label: 'QUARTER FINAL 1',
    defaultRaceTo: 4,
    teamAPlaceholder: 'Juara Pool A',
    teamBPlaceholder: 'Runner-Up Pool B',
  },
  {
    matchCode: 'QF-2',
    stage: 'qf',
    label: 'QUARTER FINAL 2',
    defaultRaceTo: 4,
    teamAPlaceholder: 'Juara Pool C',
    teamBPlaceholder: 'Runner-Up Pool D',
  },
  {
    matchCode: 'QF-3',
    stage: 'qf',
    label: 'QUARTER FINAL 3',
    defaultRaceTo: 4,
    teamAPlaceholder: 'Juara Pool B',
    teamBPlaceholder: 'Runner-Up Pool A',
  },
  {
    matchCode: 'QF-4',
    stage: 'qf',
    label: 'QUARTER FINAL 4',
    defaultRaceTo: 4,
    teamAPlaceholder: 'Juara Pool D',
    teamBPlaceholder: 'Runner-Up Pool C',
  },
  {
    matchCode: 'SF-1',
    stage: 'sf',
    label: 'SEMI FINAL 1',
    defaultRaceTo: 4,
    teamAPlaceholder: 'Pemenang QF-1',
    teamBPlaceholder: 'Pemenang QF-2',
  },
  {
    matchCode: 'SF-2',
    stage: 'sf',
    label: 'SEMI FINAL 2',
    defaultRaceTo: 4,
    teamAPlaceholder: 'Pemenang QF-3',
    teamBPlaceholder: 'Pemenang QF-4',
  },
  {
    matchCode: '3RD',
    stage: 'third_place',
    label: 'PEREBUTAN JUARA 3',
    defaultRaceTo: 4,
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

/**
 * Official 4-Pool direct 8-team cross-pool seeding:
 * - QF-1: Juara Pool A vs Runner-Up Pool B
 * - QF-2: Juara Pool C vs Runner-Up Pool D
 * - QF-3: Juara Pool B vs Runner-Up Pool A
 * - QF-4: Juara Pool D vs Runner-Up Pool C
 * Keeps unplayed pools showing null IDs (so official placeholders render) until pool activity exists.
 */
export function seedDirectEightTeamBracket(
  poolsWithStandings: readonly PoolWithStandings[],
): Record<QuarterFinalMatchCode, DirectQuarterFinalSeedSlot> {
  const poolByCode = new Map<string, PoolWithStandings>(
    poolsWithStandings.map((item) => [item.pool.code.trim().toUpperCase(), item]),
  );

  const getActiveWinnerId = (code: string): string | null => {
    const pool = poolByCode.get(code);
    if (!pool || !poolHasStandingActivity(pool)) {
      return null;
    }
    return pool.winner?.teamId ?? null;
  };

  const getActiveRunnerUpId = (code: string): string | null => {
    const pool = poolByCode.get(code);
    if (!pool || !poolHasStandingActivity(pool)) {
      return null;
    }
    return pool.runnerUp?.teamId ?? null;
  };

  return {
    'QF-1': {
      matchCode: 'QF-1',
      teamAId: getActiveWinnerId('A'),
      teamBId: getActiveRunnerUpId('B'),
      teamAPlaceholder: 'Juara Pool A',
      teamBPlaceholder: 'Runner-Up Pool B',
    },
    'QF-2': {
      matchCode: 'QF-2',
      teamAId: getActiveWinnerId('C'),
      teamBId: getActiveRunnerUpId('D'),
      teamAPlaceholder: 'Juara Pool C',
      teamBPlaceholder: 'Runner-Up Pool D',
    },
    'QF-3': {
      matchCode: 'QF-3',
      teamAId: getActiveWinnerId('B'),
      teamBId: getActiveRunnerUpId('A'),
      teamAPlaceholder: 'Juara Pool B',
      teamBPlaceholder: 'Runner-Up Pool A',
    },
    'QF-4': {
      matchCode: 'QF-4',
      teamAId: getActiveWinnerId('D'),
      teamBId: getActiveRunnerUpId('C'),
      teamAPlaceholder: 'Juara Pool D',
      teamBPlaceholder: 'Runner-Up Pool C',
    },
  };
}

export function resolveBracketState(
  matches: readonly MatchRow[],
  poolsWithStandings: readonly PoolWithStandings[],
): BracketState {
  const sourceByCode = new Map<KnockoutMatchCode, MatchRow>();
  for (const match of matches) {
    if (match.stage !== 'group' && isKnockoutMatchCode(match.match_code)) {
      sourceByCode.set(match.match_code, match);
    }
  }

  const directSeeds = seedDirectEightTeamBracket(poolsWithStandings);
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

  // 1. Resolve Quarter Finals (QF-1..QF-4) from direct 4-pool cross-seeding
  const qf1 = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[0]!,
    directSeeds['QF-1'].teamAId,
    directSeeds['QF-1'].teamBId,
  );
  const qf2 = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[1]!,
    directSeeds['QF-2'].teamAId,
    directSeeds['QF-2'].teamBId,
  );
  const qf3 = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[2]!,
    directSeeds['QF-3'].teamAId,
    directSeeds['QF-3'].teamBId,
  );
  const qf4 = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[3]!,
    directSeeds['QF-4'].teamAId,
    directSeeds['QF-4'].teamBId,
  );

  // 2. Resolve Semi Finals (SF-1: W(QF-1) vs W(QF-2), SF-2: W(QF-3) vs W(QF-4))
  const sf1 = buildResolvedMatch(KNOCKOUT_SLOT_TEMPLATES[4]!, qf1.winnerTeamId, qf2.winnerTeamId);
  const sf2 = buildResolvedMatch(KNOCKOUT_SLOT_TEMPLATES[5]!, qf3.winnerTeamId, qf4.winnerTeamId);

  // 3. Resolve 3rd Place (L(SF-1) vs L(SF-2)) and Grand Final (W(SF-1) vs W(SF-2))
  const thirdPlace = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[6]!,
    sf1.loserTeamId,
    sf2.loserTeamId,
  );
  const grandFinal = buildResolvedMatch(
    KNOCKOUT_SLOT_TEMPLATES[7]!,
    sf1.winnerTeamId,
    sf2.winnerTeamId,
  );

  const podium: PodiumState = {
    championTeamId: grandFinal.winnerTeamId,
    runnerUpTeamId: grandFinal.loserTeamId,
    thirdPlaceTeamId: thirdPlace.winnerTeamId,
  };

  return {
    mode: 'direct_cross_pool',
    matchesByCode: resolvedMap,
    orderedMatches: [qf1, qf2, qf3, qf4, sf1, sf2, thirdPlace, grandFinal],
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
