import type { TeamRow } from '@/lib/supabase/types';
import type {
  GenerateRoundRobinInput,
  GenerateRoundRobinResult,
  GroupFixtureInsert,
} from './types';

function compareTeamOrder(a: TeamRow, b: TeamRow): number {
  const slotA = a.slot_number ?? Number.MAX_SAFE_INTEGER;
  const slotB = b.slot_number ?? Number.MAX_SAFE_INTEGER;
  if (slotA !== slotB) {
    return slotA - slotB;
  }
  return a.id.localeCompare(b.id);
}

/**
 * Deterministic circle-method round-robin scheduler supporting any pool size from 2 to 8+ teams:
 * - 4 teams -> 3 balanced court rounds (6 matches total)
 * - 5 teams -> 5 balanced court rounds with 1 rotating bye per round (10 matches total)
 * No team is ever scheduled twice within the same round.
 */
function buildBalancedPairings(orderedTeams: readonly TeamRow[]): Array<[TeamRow, TeamRow]> {
  const count = orderedTeams.length;
  if (count < 2) {
    return [];
  }

  const participants: Array<TeamRow | null> = [...orderedTeams];
  if (participants.length % 2 === 1) {
    participants.push(null);
  }

  const n = participants.length;
  const rounds: Array<Array<[TeamRow, TeamRow]>> = [];

  for (let round = 0; round < n - 1; round += 1) {
    const roundMatches: Array<[TeamRow, TeamRow]> = [];

    for (let i = 0; i < n / 2; i += 1) {
      const first = participants[i];
      const second = participants[n - 1 - i];
      if (first && second) {
        const orderedPair: [TeamRow, TeamRow] =
          compareTeamOrder(first, second) <= 0 ? [first, second] : [second, first];
        roundMatches.push(orderedPair);
      }
    }

    rounds.push(roundMatches);

    const last = participants.pop();
    if (last !== undefined) {
      participants.splice(1, 0, last);
    }
  }

  // Reverse round order so Round 1 opens naturally with Slot 1 vs Slot 2
  rounds.reverse();
  for (const roundMatches of rounds) {
    roundMatches.sort((pairA, pairB) => {
      const firstCmp = compareTeamOrder(pairA[0], pairB[0]);
      if (firstCmp !== 0) {
        return firstCmp;
      }
      return compareTeamOrder(pairA[1], pairB[1]);
    });
  }

  return rounds.flat();
}

export function generateRoundRobinFixtures(
  input: GenerateRoundRobinInput,
): GenerateRoundRobinResult {
  const { tournamentId, pool, teams, existingMatches = [], raceTo = 4 } = input;

  const poolTeams = [...teams].filter((team) => team.pool_id === pool.id).sort(compareTeamOrder);

  const existingCodes = new Set<string>(
    existingMatches
      .filter((match) => match.tournament_id === tournamentId)
      .map((match) => match.match_code),
  );

  const pairings = buildBalancedPairings(poolTeams);
  const normalizedPoolCode = pool.code.toUpperCase();

  const toInsert: GroupFixtureInsert[] = [];
  const skippedExistingCodes: string[] = [];
  const allFixtureCodes: string[] = [];

  pairings.forEach(([teamA, teamB], index) => {
    const matchNumber = index + 1;
    const matchCode = `GRP-${normalizedPoolCode}-${matchNumber}`;
    allFixtureCodes.push(matchCode);

    if (existingCodes.has(matchCode)) {
      skippedExistingCodes.push(matchCode);
      return;
    }

    toInsert.push({
      tournament_id: tournamentId,
      stage: 'group',
      pool_id: pool.id,
      match_code: matchCode,
      label: `POOL ${normalizedPoolCode} - MATCH ${matchNumber}`,
      court_name: null,
      race_to: raceTo,
      team_a_id: teamA.id,
      team_b_id: teamB.id,
      team_a_placeholder: teamA.display_name,
      team_b_placeholder: teamB.display_name,
      status: 'scheduled',
      sort_order: matchNumber,
    });
  });

  return {
    toInsert,
    skippedExistingCodes,
    allFixtureCodes,
  };
}

function extractMatchCodeSuffix(matchCode: string): number {
  const match = /(\d+)\s*$/.exec(matchCode.trim());
  if (!match) {
    return 0;
  }
  const parsed = Number(match[1]);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
}

function canonicalPairKey(teamAId: string, teamBId: string): string {
  return teamAId < teamBId ? `${teamAId}::${teamBId}` : `${teamBId}::${teamAId}`;
}

/**
 * Computes ONLY missing unordered round-robin pairings for a pool without modifying or
 * overwriting any existing group matches or scores. Newly generated codes start after
 * the highest existing match_code suffix / sort_order to guarantee zero collisions.
 */
export function computeMissingGroupFixtures(input: GenerateRoundRobinInput): GroupFixtureInsert[] {
  const { tournamentId, pool, teams, existingMatches = [], raceTo = 4 } = input;

  const poolTeams = [...teams].filter((team) => team.pool_id === pool.id).sort(compareTeamOrder);
  if (poolTeams.length < 2) {
    return [];
  }

  const tournamentMatches = existingMatches.filter((match) => match.tournament_id === tournamentId);
  const poolExistingMatches = tournamentMatches.filter(
    (match) => match.stage === 'group' && match.pool_id === pool.id,
  );

  const existingPairKeys = new Set<string>();
  let maxCodeSuffix = 0;
  let maxSortOrder = 0;

  for (const match of poolExistingMatches) {
    if (match.team_a_id && match.team_b_id) {
      existingPairKeys.add(canonicalPairKey(match.team_a_id, match.team_b_id));
    }
    maxCodeSuffix = Math.max(maxCodeSuffix, extractMatchCodeSuffix(match.match_code));
    maxSortOrder = Math.max(maxSortOrder, match.sort_order);
  }

  const usedCodes = new Set<string>(tournamentMatches.map((match) => match.match_code));
  const normalizedPoolCode = pool.code.toUpperCase();
  const pairings = buildBalancedPairings(poolTeams);

  let nextNumber = Math.max(maxCodeSuffix, maxSortOrder, poolExistingMatches.length) + 1;
  const missingFixtures: GroupFixtureInsert[] = [];

  for (const [teamA, teamB] of pairings) {
    const pairKey = canonicalPairKey(teamA.id, teamB.id);
    if (existingPairKeys.has(pairKey)) {
      continue;
    }
    existingPairKeys.add(pairKey);

    while (usedCodes.has(`GRP-${normalizedPoolCode}-${nextNumber}`)) {
      nextNumber += 1;
    }

    const matchCode = `GRP-${normalizedPoolCode}-${nextNumber}`;
    usedCodes.add(matchCode);

    missingFixtures.push({
      tournament_id: tournamentId,
      stage: 'group',
      pool_id: pool.id,
      match_code: matchCode,
      label: `POOL ${normalizedPoolCode} - MATCH ${nextNumber}`,
      court_name: null,
      race_to: raceTo,
      team_a_id: teamA.id,
      team_b_id: teamB.id,
      team_a_placeholder: teamA.display_name,
      team_b_placeholder: teamB.display_name,
      status: 'scheduled',
      sort_order: nextNumber,
    });

    nextNumber += 1;
  }

  return missingFixtures;
}
