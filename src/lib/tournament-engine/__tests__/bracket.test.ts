import { describe, expect, it } from 'vitest';
import type { MatchRow, PoolRow, TeamRow } from '@/lib/supabase/types';
import type { PoolStandingEntry, PoolWithStandings } from '../types';
import { detectDownstreamConflicts, resolveBracketState } from '../bracket';
import { generateRoundRobinFixtures } from '../fixtures';
import { computeAllPoolStandings } from '../standings';

const TOURNAMENT_ID = '00000000-0000-4000-8000-000000000001';

function makeStanding(
  teamId: string,
  poolId: string,
  rank: number,
  wins: number,
  gameDiff: number,
  gamesWon: number,
): PoolStandingEntry {
  return {
    teamId,
    poolId,
    displayName: teamId,
    player1Name: '',
    player2Name: '',
    slotNumber: rank,
    played: 3,
    wins,
    losses: 3 - wins,
    gamesWon,
    gamesLost: gamesWon - gameDiff,
    gameDiff,
    rank,
    isManualOverride: false,
    overrideNote: null,
    tieBreakerUsed: 'wins',
    needsRefereeDecision: false,
  };
}

function makePoolsWithStandings(): PoolWithStandings[] {
  // Performance order of Group Winners: F (+9), B (+8), D (+7), A (+6), E (+5), C (+4)
  const specs: Array<{
    code: string;
    order: number;
    winnerGD: number;
    ruGD: number;
  }> = [
    { code: 'A', order: 1, winnerGD: 6, ruGD: 2 },
    { code: 'B', order: 2, winnerGD: 8, ruGD: 1 },
    { code: 'C', order: 3, winnerGD: 4, ruGD: 3 },
    { code: 'D', order: 4, winnerGD: 7, ruGD: 0 },
    { code: 'E', order: 5, winnerGD: 5, ruGD: 4 },
    { code: 'F', order: 6, winnerGD: 9, ruGD: 2 },
  ];

  return specs.map(({ code, order, winnerGD, ruGD }) => {
    const poolId = `pool-${code}`;
    const winner = makeStanding(`W-${code}`, poolId, 1, 3, winnerGD, 12);
    const runnerUp = makeStanding(`RU-${code}`, poolId, 2, 2, ruGD, 10);
    return {
      pool: {
        id: poolId,
        tournament_id: TOURNAMENT_ID,
        code,
        name: `POOL ${code}`,
        sort_order: order,
      },
      standings: [winner, runnerUp],
      hasUnresolvedTie: false,
      winner,
      runnerUp,
    };
  });
}

function makeKnockoutMatch(
  matchCode: string,
  stage: MatchRow['stage'],
  overrides: Partial<MatchRow> = {},
): MatchRow {
  return {
    id: `match-${matchCode}`,
    tournament_id: TOURNAMENT_ID,
    stage,
    pool_id: null,
    match_code: matchCode,
    label: matchCode,
    court_name: 'Court 1',
    race_to: 4,
    team_a_id: null,
    team_b_id: null,
    team_a_placeholder: null,
    team_b_placeholder: null,
    score_a: null,
    score_b: null,
    winner_team_id: null,
    status: 'scheduled',
    is_manual_override: false,
    override_reason: null,
    sort_order: 1,
    updated_at: '2026-12-10T00:00:00Z',
    ...overrides,
  };
}

function makeEmptyKnockoutMatches(): MatchRow[] {
  return [
    makeKnockoutMatch('PO-1', 'playoff', { race_to: 3, sort_order: 1 }),
    makeKnockoutMatch('PO-2', 'playoff', { race_to: 3, sort_order: 2 }),
    makeKnockoutMatch('PO-3', 'playoff', { race_to: 3, sort_order: 3 }),
    makeKnockoutMatch('QF-1', 'qf', { race_to: 4, sort_order: 4 }),
    makeKnockoutMatch('QF-2', 'qf', { race_to: 4, sort_order: 5 }),
    makeKnockoutMatch('QF-3', 'qf', { race_to: 4, sort_order: 6 }),
    makeKnockoutMatch('QF-4', 'qf', { race_to: 4, sort_order: 7 }),
    makeKnockoutMatch('SF-1', 'sf', { race_to: 5, sort_order: 8 }),
    makeKnockoutMatch('SF-2', 'sf', { race_to: 5, sort_order: 9 }),
    makeKnockoutMatch('3RD', 'third_place', { race_to: 5, sort_order: 10 }),
    makeKnockoutMatch('FINAL', 'final', { race_to: 6, sort_order: 11 }),
  ];
}

describe('resolveBracketState', () => {
  it('seeds Group Winners #1..#6 in pool_order mode and Play-Off Runner-Ups into the exact QF bracket slots', () => {
    const pools = makePoolsWithStandings();
    const matches = makeEmptyKnockoutMatches();

    const state = resolveBracketState(matches, pools, { mode: 'pool_order' });

    expect(state.validationErrors).toEqual([]);
    expect(state.matchesByCode['PO-1']).toMatchObject({ teamAId: 'RU-A', teamBId: 'RU-B' });
    expect(state.matchesByCode['PO-2']).toMatchObject({ teamAId: 'RU-C', teamBId: 'RU-D' });
    expect(state.matchesByCode['PO-3']).toMatchObject({ teamAId: 'RU-E', teamBId: 'RU-F' });

    // pool_order: #1=W-A, #2=W-B, #3=W-C, #4=W-D, #5=W-E, #6=W-F
    expect(state.matchesByCode['QF-1']).toMatchObject({ teamAId: 'W-A', teamBId: null });
    expect(state.matchesByCode['QF-2']).toMatchObject({ teamAId: 'W-D', teamBId: 'W-E' });
    expect(state.matchesByCode['QF-3']).toMatchObject({ teamAId: 'W-C', teamBId: 'W-F' });
    expect(state.matchesByCode['QF-4']).toMatchObject({ teamAId: 'W-B', teamBId: null });
  });

  it('seeds Group Winners #1..#6 in performance mode and routes Play-Off Ticket #1 -> QF-1 and Ticket #2 -> QF-4', () => {
    const pools = makePoolsWithStandings();
    const matches = makeEmptyKnockoutMatches().map((match) => {
      if (match.match_code === 'PO-1') {
        return { ...match, score_a: 3, score_b: 0, status: 'completed' as const }; // RU-A diff +3 -> Ticket #1
      }
      if (match.match_code === 'PO-2') {
        return { ...match, score_a: 3, score_b: 1, status: 'completed' as const }; // RU-C diff +2 -> Ticket #2
      }
      if (match.match_code === 'PO-3') {
        return { ...match, score_a: 3, score_b: 2, status: 'completed' as const }; // RU-E diff +1 -> eliminated
      }
      return match;
    });

    const state = resolveBracketState(matches, pools, { mode: 'performance' });

    // performance order: #1=W-F, #2=W-B, #3=W-D, #4=W-A, #5=W-E, #6=W-C
    expect(state.matchesByCode['QF-1']).toMatchObject({ teamAId: 'W-F', teamBId: 'RU-A' });
    expect(state.matchesByCode['QF-2']).toMatchObject({ teamAId: 'W-A', teamBId: 'W-E' });
    expect(state.matchesByCode['QF-3']).toMatchObject({ teamAId: 'W-D', teamBId: 'W-C' });
    expect(state.matchesByCode['QF-4']).toMatchObject({ teamAId: 'W-B', teamBId: 'RU-C' });
  });

  it('propagates QF -> SF -> FINAL & 3RD and resolves Podium (champion, runnerUp, thirdPlace)', () => {
    const pools = makePoolsWithStandings();
    const matches = makeEmptyKnockoutMatches().map((match) => {
      switch (match.match_code) {
        case 'PO-1':
          return { ...match, score_a: 3, score_b: 0, status: 'completed' as const }; // RU-A
        case 'PO-2':
          return { ...match, score_a: 3, score_b: 1, status: 'completed' as const }; // RU-C
        case 'PO-3':
          return { ...match, score_a: 3, score_b: 2, status: 'completed' as const }; // RU-E
        case 'QF-1':
          return { ...match, score_a: 4, score_b: 2, status: 'completed' as const }; // W-F wins
        case 'QF-2':
          return { ...match, score_a: 2, score_b: 4, status: 'completed' as const }; // W-E wins
        case 'QF-3':
          return { ...match, score_a: 4, score_b: 1, status: 'completed' as const }; // W-D wins
        case 'QF-4':
          return { ...match, score_a: 3, score_b: 4, status: 'completed' as const }; // RU-C upsets W-B
        case 'SF-1':
          return { ...match, score_a: 5, score_b: 3, status: 'completed' as const }; // W-F wins, W-E to 3RD
        case 'SF-2':
          return { ...match, score_a: 5, score_b: 4, status: 'completed' as const }; // W-D wins, RU-C to 3RD
        case '3RD':
          return { ...match, score_a: 3, score_b: 5, status: 'completed' as const }; // RU-C takes 3rd
        case 'FINAL':
          return { ...match, score_a: 6, score_b: 4, status: 'completed' as const }; // W-F Champion, W-D Runner-Up
        default:
          return match;
      }
    });

    const state = resolveBracketState(matches, pools, { mode: 'performance' });

    expect(state.validationErrors).toEqual([]);
    expect(state.matchesByCode['SF-1']).toMatchObject({ teamAId: 'W-F', teamBId: 'W-E' });
    expect(state.matchesByCode['SF-2']).toMatchObject({ teamAId: 'W-D', teamBId: 'RU-C' });
    expect(state.matchesByCode['FINAL']).toMatchObject({ teamAId: 'W-F', teamBId: 'W-D' });
    expect(state.matchesByCode['3RD']).toMatchObject({ teamAId: 'W-E', teamBId: 'RU-C' });
    expect(state.podium).toEqual({
      championTeamId: 'W-F',
      runnerUpTeamId: 'W-D',
      thirdPlaceTeamId: 'RU-C',
    });
  });

  it('rejects a tied score in a completed knockout match with a structured validation error code', () => {
    const pools = makePoolsWithStandings();
    const matches = makeEmptyKnockoutMatches().map((match) =>
      match.match_code === 'QF-2'
        ? { ...match, score_a: 3, score_b: 3, status: 'completed' as const }
        : match,
    );

    const state = resolveBracketState(matches, pools, { mode: 'pool_order' });

    expect(state.validationErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'KNOCKOUT_TIE_NOT_ALLOWED',
          matchCode: 'QF-2',
        }),
      ]),
    );
    expect(state.matchesByCode['QF-2'].winnerTeamId).toBeNull();
    expect(state.matchesByCode['SF-1'].teamBId).toBeNull();
  });

  it('resolves partial bracket state safely (SF-1 completed while SF-2 is still scheduled)', () => {
    const pools = makePoolsWithStandings();
    const matches = makeEmptyKnockoutMatches().map((match) => {
      if (match.match_code === 'QF-1') {
        return {
          ...match,
          team_a_id: 'W-A',
          team_b_id: 'RU-A',
          score_a: 4,
          score_b: 1,
          status: 'completed' as const,
          is_manual_override: true,
        };
      }
      if (match.match_code === 'QF-2') {
        return { ...match, score_a: 4, score_b: 2, status: 'completed' as const };
      }
      if (match.match_code === 'SF-1') {
        return { ...match, score_a: 5, score_b: 2, status: 'completed' as const };
      }
      return match;
    });

    const state = resolveBracketState(matches, pools, { mode: 'pool_order' });

    expect(state.matchesByCode['FINAL']).toMatchObject({
      teamAId: 'W-A',
      teamBId: null,
      winnerTeamId: null,
    });
    expect(state.matchesByCode['3RD']).toMatchObject({
      teamAId: 'W-D',
      teamBId: null,
      winnerTeamId: null,
    });
    expect(state.podium).toEqual({
      championTeamId: null,
      runnerUpTeamId: null,
      thirdPlaceTeamId: null,
    });
  });

  it('detects downstream dependency conflicts when QF-1 is edited after SF-1 is already completed', () => {
    const matches = makeEmptyKnockoutMatches().map((match) => {
      if (match.match_code === 'QF-1') {
        return {
          ...match,
          team_a_id: 'W-A',
          team_b_id: 'RU-A',
          score_a: 4,
          score_b: 2,
          winner_team_id: 'W-A',
          status: 'completed' as const,
        };
      }
      if (match.match_code === 'SF-1') {
        return {
          ...match,
          team_a_id: 'W-A',
          team_b_id: 'W-D',
          score_a: 5,
          score_b: 3,
          winner_team_id: 'W-A',
          status: 'completed' as const,
        };
      }
      return match;
    });

    const conflict = detectDownstreamConflicts('QF-1', matches);

    expect(conflict.hasConflict).toBe(true);
    expect(conflict.affectedMatchCodes).toEqual(['SF-1', 'FINAL', '3RD']);
    expect(conflict.playedMatchCodes).toEqual(['SF-1']);

    // Editing QF-3 when SF-2 is still scheduled should report zero conflicts
    const noConflict = detectDownstreamConflicts('QF-3', matches);
    expect(noConflict.hasConflict).toBe(false);
    expect(noConflict.affectedMatchCodes).toEqual([]);
  });

  it('handles knockout walkover with null scores, negative scores, null team IDs, and immutable inputs', () => {
    const pools = Object.freeze(makePoolsWithStandings());
    const matches = Object.freeze(
      makeEmptyKnockoutMatches().map((match) => {
        if (match.match_code === 'QF-2') {
          return {
            ...match,
            status: 'walkover' as const,
            score_a: null,
            score_b: null,
            winner_team_id: 'W-E',
          };
        }
        if (match.match_code === 'QF-3') {
          return {
            ...match,
            status: 'completed' as const,
            score_a: -1,
            score_b: 4,
          };
        }
        if (match.match_code === 'QF-4') {
          // Only team_a_id populated (team_b_id is null because Play-Off is incomplete)
          return {
            ...match,
            status: 'completed' as const,
            score_a: 4,
            score_b: 0,
          };
        }
        return match;
      }),
    );

    const state = resolveBracketState(matches, pools, { mode: 'pool_order' });

    expect(state.matchesByCode['QF-2'].winnerTeamId).toBe('W-E');
    expect(state.matchesByCode['SF-1'].teamBId).toBe('W-E');
    expect(state.matchesByCode['QF-3'].winnerTeamId).toBeNull();
    expect(state.matchesByCode['QF-4'].winnerTeamId).toBeNull();
    expect(state.validationErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'INVALID_NEGATIVE_OR_NAN_SCORE',
          matchCode: 'QF-3',
        }),
      ]),
    );
  });

  it('reports PO-1 downstream conflicts only along played QF branches and surfaces manually locked downstream matches', () => {
    const matches = makeEmptyKnockoutMatches().map((match) => {
      if (match.match_code === 'QF-1') {
        return {
          ...match,
          status: 'completed' as const,
          score_a: 4,
          score_b: 2,
          winner_team_id: 'W-A',
          is_manual_override: true,
        };
      }
      return match;
    });

    const conflict = detectDownstreamConflicts('PO-1', matches);
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.playedMatchCodes).toEqual(['QF-1']);
    expect(conflict.affectedMatchCodes).toEqual(['QF-1', 'SF-1', 'FINAL', '3RD']);
    expect(conflict.manuallyLockedMatchCodes).toEqual(['QF-1']);
  });

  it('does NOT prematurely populate PO-1..PO-3 or QF-1..QF-4 when pools have 0 matches and no manual overrides', () => {
    const pools: PoolRow[] = ['A', 'B', 'C', 'D', 'E', 'F'].map((code, idx) => ({
      id: `pool-${code}`,
      tournament_id: TOURNAMENT_ID,
      code,
      name: `POOL ${code}`,
      sort_order: idx + 1,
    }));

    const unplayedTeams: TeamRow[] = pools.flatMap((pool) =>
      [1, 2, 3, 4].map((slot) => ({
        id: `team-${pool.code}${slot}`,
        tournament_id: TOURNAMENT_ID,
        pool_id: pool.id,
        display_name: `Tim ${pool.code}${slot}`,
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
      })),
    );

    const unplayedStandings = computeAllPoolStandings(pools, unplayedTeams, []);
    const emptyMatches = makeEmptyKnockoutMatches();

    for (const mode of ['performance', 'pool_order'] as const) {
      const state = resolveBracketState(emptyMatches, unplayedStandings, { mode });
      for (const code of ['PO-1', 'PO-2', 'PO-3', 'QF-1', 'QF-2', 'QF-3', 'QF-4'] as const) {
        expect(state.matchesByCode[code].teamAId).toBeNull();
        expect(state.matchesByCode[code].teamBId).toBeNull();
      }
      expect(state.matchesByCode['PO-1'].teamAPlaceholder).toBe('RU Grup A');
      expect(state.matchesByCode['QF-1'].teamAPlaceholder).toBe('Juara Grup #1');
      expect(state.matchesByCode['QF-1'].teamBPlaceholder).toBe('Pemenang PO #1');
    }

    // Explicit DB assignment on a knockout row is still respected even when pools are unplayed
    const withExplicitAssignment = emptyMatches.map((match) =>
      match.match_code === 'QF-1' ? { ...match, team_a_id: 'team-A1' } : match,
    );
    const explicitState = resolveBracketState(withExplicitAssignment, unplayedStandings);
    expect(explicitState.matchesByCode['QF-1'].teamAId).toBe('team-A1');
    expect(explicitState.matchesByCode['QF-1'].teamBId).toBeNull();
  });
});

describe('generateRoundRobinFixtures', () => {
  it('deterministically generates 6 round-robin fixtures for a 4-team pool and preserves existing match codes idempotently', () => {
    const pool: PoolRow = {
      id: 'pool-A',
      tournament_id: TOURNAMENT_ID,
      code: 'A',
      name: 'POOL A',
      sort_order: 1,
    };

    const teams: TeamRow[] = [1, 2, 3, 4].map((slot) => ({
      id: `team-A${slot}`,
      tournament_id: TOURNAMENT_ID,
      pool_id: pool.id,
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
    }));

    const initial = generateRoundRobinFixtures({
      tournamentId: TOURNAMENT_ID,
      pool,
      teams,
      raceTo: 4,
    });

    expect(initial.toInsert).toHaveLength(6);
    expect(initial.toInsert.map((fixture) => fixture.match_code)).toEqual([
      'GRP-A-1',
      'GRP-A-2',
      'GRP-A-3',
      'GRP-A-4',
      'GRP-A-5',
      'GRP-A-6',
    ]);

    // Verify every unordered pair appears exactly once
    const uniquePairs = new Set(
      initial.toInsert.map((fixture) => [fixture.team_a_id, fixture.team_b_id].sort().join('::')),
    );
    expect(uniquePairs.size).toBe(6);

    // Re-running with GRP-A-1 and GRP-A-2 already present skips them cleanly
    const existing: MatchRow[] = [
      makeKnockoutMatch('GRP-A-1', 'group', {
        pool_id: pool.id,
        status: 'completed',
        score_a: 4,
        score_b: 2,
      }),
      makeKnockoutMatch('GRP-A-2', 'group', { pool_id: pool.id, status: 'scheduled' }),
    ];

    const secondRun = generateRoundRobinFixtures({
      tournamentId: TOURNAMENT_ID,
      pool,
      teams,
      existingMatches: existing,
      raceTo: 4,
    });

    expect(secondRun.skippedExistingCodes).toEqual(['GRP-A-1', 'GRP-A-2']);
    expect(secondRun.toInsert.map((fixture) => fixture.match_code)).toEqual([
      'GRP-A-3',
      'GRP-A-4',
      'GRP-A-5',
      'GRP-A-6',
    ]);
  });
});
