import type { TeamRow } from '@/lib/supabase/types';
import type {
  GenerateRoundRobinInput,
  GenerateRoundRobinResult,
  GroupFixtureInsert,
} from './types';

function buildBalancedPairings(orderedTeams: readonly TeamRow[]): Array<[TeamRow, TeamRow]> {
  const count = orderedTeams.length;
  if (count < 2) {
    return [];
  }

  // Standard 3-round balanced schedule for 4-team pools (no pair plays twice in the same round)
  if (count === 4) {
    const [t1, t2, t3, t4] = orderedTeams;
    if (t1 && t2 && t3 && t4) {
      return [
        [t1, t2],
        [t3, t4],
        [t1, t3],
        [t2, t4],
        [t1, t4],
        [t2, t3],
      ];
    }
  }

  // General deterministic circle-method round-robin for other pool sizes
  const participants: Array<TeamRow | null> = [...orderedTeams];
  if (participants.length % 2 === 1) {
    participants.push(null);
  }

  const n = participants.length;
  const pairings: Array<[TeamRow, TeamRow]> = [];

  for (let round = 0; round < n - 1; round += 1) {
    for (let i = 0; i < n / 2; i += 1) {
      const home = participants[i];
      const away = participants[n - 1 - i];
      if (home && away) {
        pairings.push([home, away]);
      }
    }

    const last = participants.pop();
    if (last !== undefined) {
      participants.splice(1, 0, last);
    }
  }

  return pairings;
}

export function generateRoundRobinFixtures(
  input: GenerateRoundRobinInput,
): GenerateRoundRobinResult {
  const { tournamentId, pool, teams, existingMatches = [], raceTo = 4 } = input;

  const poolTeams = [...teams]
    .filter((team) => team.pool_id === pool.id)
    .sort((a, b) => {
      const slotA = a.slot_number ?? Number.MAX_SAFE_INTEGER;
      const slotB = b.slot_number ?? Number.MAX_SAFE_INTEGER;
      if (slotA !== slotB) {
        return slotA - slotB;
      }
      return a.id.localeCompare(b.id);
    });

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
      label: `GRUP ${normalizedPoolCode} - MATCH ${matchNumber}`,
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
