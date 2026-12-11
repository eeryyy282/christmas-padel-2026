import { describe, expect, it } from 'vitest';
import type { MatchRow, PoolRow, TeamRow } from '@/lib/supabase/types';
import { generateRoundRobinFixtures } from '../fixtures';

const TOURNAMENT_ID = '00000000-0000-4000-8000-000000000001';

const POOL_A: PoolRow = {
  id: 'pool-A',
  tournament_id: TOURNAMENT_ID,
  code: 'A',
  name: 'POOL A',
  sort_order: 1,
};

function makePoolTeams(count: number, poolId = POOL_A.id): TeamRow[] {
  return Array.from({ length: count }, (_, idx) => {
    const slot = idx + 1;
    return {
      id: `team-A${slot}`,
      tournament_id: TOURNAMENT_ID,
      pool_id: poolId,
      display_name: `Tim A${slot}`,
      player_1_name: '',
      player_2_name: '',
      slot_number: slot,
      manual_wins: null,
      manual_losses: null,
      manual_game_diff: null,
      manual_rank: null,
      override_note: null,
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    };
  });
}

describe('generateRoundRobinFixtures — Circle-Method Dynamic N-Team Scheduler (2..8 Teams)', () => {
  it('generates 6 balanced round-robin matches for a 4-team pool across 3 non-overlapping rounds', () => {
    const result = generateRoundRobinFixtures({
      tournamentId: TOURNAMENT_ID,
      pool: POOL_A,
      teams: makePoolTeams(4),
      raceTo: 4,
    });

    expect(result.toInsert).toHaveLength(6);
    expect(result.allFixtureCodes).toEqual([
      'GRP-A-1',
      'GRP-A-2',
      'GRP-A-3',
      'GRP-A-4',
      'GRP-A-5',
      'GRP-A-6',
    ]);

    // Check 3 rounds of 2 simultaneous matches: no team plays twice in the same round
    for (let roundIdx = 0; roundIdx < 3; roundIdx += 1) {
      const m1 = result.toInsert[roundIdx * 2]!;
      const m2 = result.toInsert[roundIdx * 2 + 1]!;
      const roundParticipants = new Set([m1.team_a_id, m1.team_b_id, m2.team_a_id, m2.team_b_id]);
      expect(roundParticipants.size).toBe(4);
    }
  });

  it('generates 10 balanced round-robin matches for a 5-team pool across 5 rounds with 1 rotating bye', () => {
    const result = generateRoundRobinFixtures({
      tournamentId: TOURNAMENT_ID,
      pool: POOL_A,
      teams: makePoolTeams(5),
      raceTo: 4,
    });

    expect(result.toInsert).toHaveLength(10);
    expect(result.allFixtureCodes).toHaveLength(10);
    expect(result.allFixtureCodes[0]).toBe('GRP-A-1');
    expect(result.allFixtureCodes[9]).toBe('GRP-A-10');

    // Every unordered pair of the 5 teams appears once (5 * 4 / 2 = 10)
    const uniquePairs = new Set(
      result.toInsert.map((fixture) => [fixture.team_a_id, fixture.team_b_id].sort().join('::')),
    );
    expect(uniquePairs.size).toBe(10);

    // Each of the 5 rounds schedules 2 simultaneous matches (4 distinct teams, 1 team resting)
    for (let roundIdx = 0; roundIdx < 5; roundIdx += 1) {
      const m1 = result.toInsert[roundIdx * 2]!;
      const m2 = result.toInsert[roundIdx * 2 + 1]!;
      const roundParticipants = new Set([m1.team_a_id, m1.team_b_id, m2.team_a_id, m2.team_b_id]);
      expect(roundParticipants.size).toBe(4);
    }
  });

  it('supports every pool size from 2 through 8 teams with exact N*(N-1)/2 unique pairings', () => {
    for (let teamCount = 2; teamCount <= 8; teamCount += 1) {
      const expectedMatchCount = (teamCount * (teamCount - 1)) / 2;
      const result = generateRoundRobinFixtures({
        tournamentId: TOURNAMENT_ID,
        pool: POOL_A,
        teams: makePoolTeams(teamCount),
        raceTo: 4,
      });

      expect(result.toInsert).toHaveLength(expectedMatchCount);
      const uniquePairs = new Set(
        result.toInsert.map((fixture) => [fixture.team_a_id, fixture.team_b_id].sort().join('::')),
      );
      expect(uniquePairs.size).toBe(expectedMatchCount);
      expect(result.toInsert.every((f) => f.team_a_id !== f.team_b_id)).toBe(true);
    }
  });

  it('preserves idempotency by skipping existing match_code entries and returns empty for < 2 teams', () => {
    const emptyResult = generateRoundRobinFixtures({
      tournamentId: TOURNAMENT_ID,
      pool: POOL_A,
      teams: makePoolTeams(1),
    });
    expect(emptyResult.toInsert).toEqual([]);

    const existing: MatchRow[] = [
      {
        id: 'existing-1',
        tournament_id: TOURNAMENT_ID,
        stage: 'group',
        pool_id: POOL_A.id,
        match_code: 'GRP-A-1',
        label: 'POOL A - MATCH 1',
        court_name: 'Court 1',
        race_to: 4,
        team_a_id: 'team-A1',
        team_b_id: 'team-A2',
        team_a_placeholder: 'Tim A1',
        team_b_placeholder: 'Tim A2',
        score_a: 4,
        score_b: 2,
        winner_team_id: 'team-A1',
        status: 'completed',
        is_manual_override: false,
        override_reason: null,
        sort_order: 1,
        updated_at: '2026-12-10T00:00:00Z',
      },
      {
        id: 'existing-2',
        tournament_id: TOURNAMENT_ID,
        stage: 'group',
        pool_id: POOL_A.id,
        match_code: 'GRP-A-2',
        label: 'POOL A - MATCH 2',
        court_name: null,
        race_to: 4,
        team_a_id: 'team-A4',
        team_b_id: 'team-A5',
        team_a_placeholder: 'Tim A4',
        team_b_placeholder: 'Tim A5',
        score_a: null,
        score_b: null,
        winner_team_id: null,
        status: 'scheduled',
        is_manual_override: false,
        override_reason: null,
        sort_order: 2,
        updated_at: '2026-12-10T00:00:00Z',
      },
    ];

    const rerun = generateRoundRobinFixtures({
      tournamentId: TOURNAMENT_ID,
      pool: POOL_A,
      teams: makePoolTeams(5),
      existingMatches: existing,
      raceTo: 4,
    });

    expect(rerun.skippedExistingCodes).toEqual(['GRP-A-1', 'GRP-A-2']);
    expect(rerun.toInsert).toHaveLength(8);
    expect(rerun.toInsert[0]?.match_code).toBe('GRP-A-3');
    expect(rerun.toInsert[7]?.match_code).toBe('GRP-A-10');
  });
});
