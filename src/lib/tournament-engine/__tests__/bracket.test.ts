import { describe, expect, it } from 'vitest';
import type { MatchRow, PoolRow, TeamRow } from '@/lib/supabase/types';
import type { PoolStandingEntry, PoolWithStandings } from '../types';
import {
  detectDownstreamConflicts,
  resolveBracketState,
  seedDirectEightTeamBracket,
} from '../bracket';
import { computeAllPoolStandings, computeGamePercentage } from '../standings';

const TOURNAMENT_ID = '00000000-0000-4000-8000-000000000001';

function makeStanding(
  teamId: string,
  poolId: string,
  rank: number,
  wins: number,
  gamesWon: number,
  gamesLost: number,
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
    gamesLost,
    gameDiff: gamesWon - gamesLost,
    gamePercentage: computeGamePercentage(gamesWon, gamesLost),
    rank,
    isManualOverride: false,
    overrideNote: null,
    tieBreakerUsed: 'wins',
    needsRefereeDecision: false,
  };
}

function makeFourPoolsWithStandings(): PoolWithStandings[] {
  return (['A', 'B', 'C', 'D'] as const).map((code, index) => {
    const poolId = `pool-${code}`;
    const winner = makeStanding(`W-${code}`, poolId, 1, 3, 12, 4);
    const runnerUp = makeStanding(`RU-${code}`, poolId, 2, 2, 10, 7);
    return {
      pool: {
        id: poolId,
        tournament_id: TOURNAMENT_ID,
        code,
        name: `POOL ${code}`,
        sort_order: index + 1,
      },
      standings: [winner, runnerUp],
      hasActivity: true,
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
    race_to: stage === 'final' ? 6 : 4,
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

function makeEmptyDirectKnockoutMatches(): MatchRow[] {
  return [
    makeKnockoutMatch('QF-1', 'qf', { sort_order: 1 }),
    makeKnockoutMatch('QF-2', 'qf', { sort_order: 2 }),
    makeKnockoutMatch('QF-3', 'qf', { sort_order: 3 }),
    makeKnockoutMatch('QF-4', 'qf', { sort_order: 4 }),
    makeKnockoutMatch('SF-1', 'sf', { sort_order: 5 }),
    makeKnockoutMatch('SF-2', 'sf', { sort_order: 6 }),
    makeKnockoutMatch('3RD', 'third_place', { sort_order: 7 }),
    makeKnockoutMatch('FINAL', 'final', { race_to: 6, sort_order: 8 }),
  ];
}

describe('seedDirectEightTeamBracket & resolveBracketState — Official 4-Pool Direct Knockout', () => {
  it('maps Pool A–D Winners and Runner-Ups into the exact official cross-pool QF-1..QF-4 slots', () => {
    const pools = makeFourPoolsWithStandings();
    const seeded = seedDirectEightTeamBracket(pools);

    expect(seeded['QF-1']).toMatchObject({
      teamAId: 'W-A',
      teamBId: 'RU-B',
      teamAPlaceholder: 'Juara Pool A',
      teamBPlaceholder: 'Runner-Up Pool B',
    });
    expect(seeded['QF-2']).toMatchObject({
      teamAId: 'W-C',
      teamBId: 'RU-D',
      teamAPlaceholder: 'Juara Pool C',
      teamBPlaceholder: 'Runner-Up Pool D',
    });
    expect(seeded['QF-3']).toMatchObject({
      teamAId: 'W-B',
      teamBId: 'RU-A',
      teamAPlaceholder: 'Juara Pool B',
      teamBPlaceholder: 'Runner-Up Pool A',
    });
    expect(seeded['QF-4']).toMatchObject({
      teamAId: 'W-D',
      teamBId: 'RU-C',
      teamAPlaceholder: 'Juara Pool D',
      teamBPlaceholder: 'Runner-Up Pool C',
    });

    const state = resolveBracketState(makeEmptyDirectKnockoutMatches(), pools);
    expect(state.orderedMatches).toHaveLength(8);
    expect(state.matchesByCode['QF-1']).toMatchObject({ teamAId: 'W-A', teamBId: 'RU-B' });
    expect(state.matchesByCode['QF-2']).toMatchObject({ teamAId: 'W-C', teamBId: 'RU-D' });
    expect(state.matchesByCode['QF-3']).toMatchObject({ teamAId: 'W-B', teamBId: 'RU-A' });
    expect(state.matchesByCode['QF-4']).toMatchObject({ teamAId: 'W-D', teamBId: 'RU-C' });
  });

  it('propagates QF-1..QF-4 -> SF-1 & SF-2 -> FINAL & 3RD -> Podium (Juara 1, 2, 3)', () => {
    const pools = makeFourPoolsWithStandings();
    const matches = makeEmptyDirectKnockoutMatches().map((match) => {
      switch (match.match_code) {
        case 'QF-1':
          return { ...match, score_a: 4, score_b: 1, status: 'completed' as const }; // W-A wins
        case 'QF-2':
          return { ...match, score_a: 2, score_b: 4, status: 'completed' as const }; // RU-D upsets W-C
        case 'QF-3':
          return { ...match, score_a: 4, score_b: 2, status: 'completed' as const }; // W-B wins
        case 'QF-4':
          return { ...match, score_a: 4, score_b: 3, status: 'completed' as const }; // W-D wins
        case 'SF-1':
          return { ...match, score_a: 4, score_b: 2, status: 'completed' as const }; // W-A to FINAL, RU-D to 3RD
        case 'SF-2':
          return { ...match, score_a: 3, score_b: 4, status: 'completed' as const }; // W-D to FINAL, W-B to 3RD
        case '3RD':
          return { ...match, score_a: 2, score_b: 4, status: 'completed' as const }; // W-B wins Juara 3
        case 'FINAL':
          return { ...match, score_a: 6, score_b: 4, status: 'completed' as const }; // W-A Champion, W-D Runner-Up
        default:
          return match;
      }
    });

    const state = resolveBracketState(matches, pools);

    expect(state.validationErrors).toEqual([]);
    expect(state.matchesByCode['SF-1']).toMatchObject({
      teamAId: 'W-A',
      teamBId: 'RU-D',
      raceTo: 4,
    });
    expect(state.matchesByCode['SF-2']).toMatchObject({
      teamAId: 'W-B',
      teamBId: 'W-D',
      raceTo: 4,
    });
    expect(state.matchesByCode['3RD']).toMatchObject({
      teamAId: 'RU-D',
      teamBId: 'W-B',
      raceTo: 4,
    });
    expect(state.matchesByCode.FINAL).toMatchObject({ teamAId: 'W-A', teamBId: 'W-D', raceTo: 6 });
    expect(state.podium).toEqual({
      championTeamId: 'W-A',
      runnerUpTeamId: 'W-D',
      thirdPlaceTeamId: 'W-B',
    });
  });

  it('keeps official placeholders when pools have 0 activity while respecting explicit DB slot assignments', () => {
    const pools: PoolRow[] = ['A', 'B', 'C', 'D'].map((code, idx) => ({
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
    const emptyMatches = makeEmptyDirectKnockoutMatches();
    const state = resolveBracketState(emptyMatches, unplayedStandings);

    for (const code of ['QF-1', 'QF-2', 'QF-3', 'QF-4'] as const) {
      expect(state.matchesByCode[code].teamAId).toBeNull();
      expect(state.matchesByCode[code].teamBId).toBeNull();
    }
    expect(state.matchesByCode['QF-1'].teamAPlaceholder).toBe('Juara Pool A');
    expect(state.matchesByCode['QF-1'].teamBPlaceholder).toBe('Runner-Up Pool B');
    expect(state.matchesByCode['QF-2'].teamAPlaceholder).toBe('Juara Pool C');
    expect(state.matchesByCode['QF-2'].teamBPlaceholder).toBe('Runner-Up Pool D');

    // Explicit DB assignment on QF-1 is respected even when pools are unplayed
    const withExplicit = emptyMatches.map((m) =>
      m.match_code === 'QF-1' ? { ...m, team_a_id: 'team-A1' } : m,
    );
    const explicitState = resolveBracketState(withExplicit, unplayedStandings);
    expect(explicitState.matchesByCode['QF-1'].teamAId).toBe('team-A1');
    expect(explicitState.matchesByCode['QF-1'].teamBId).toBeNull();
  });

  it('rejects tied knockout scores and invalid negative scores with structured validation codes', () => {
    const pools = makeFourPoolsWithStandings();
    const matches = makeEmptyDirectKnockoutMatches().map((match) => {
      if (match.match_code === 'QF-2') {
        return { ...match, score_a: 3, score_b: 3, status: 'completed' as const };
      }
      if (match.match_code === 'QF-3') {
        return { ...match, score_a: -1, score_b: 4, status: 'completed' as const };
      }
      return match;
    });

    const state = resolveBracketState(matches, pools);

    expect(state.validationErrors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'KNOCKOUT_TIE_NOT_ALLOWED', matchCode: 'QF-2' }),
        expect.objectContaining({ code: 'INVALID_NEGATIVE_OR_NAN_SCORE', matchCode: 'QF-3' }),
      ]),
    );
    expect(state.matchesByCode['QF-2'].winnerTeamId).toBeNull();
    expect(state.matchesByCode['QF-3'].winnerTeamId).toBeNull();
  });

  it('detects downstream dependency conflicts across QF -> SF -> FINAL / 3RD including manually locked slots', () => {
    const matches = makeEmptyDirectKnockoutMatches().map((match) => {
      if (match.match_code === 'QF-1') {
        return {
          ...match,
          team_a_id: 'W-A',
          team_b_id: 'RU-B',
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
          team_b_id: 'W-C',
          score_a: 4,
          score_b: 1,
          winner_team_id: 'W-A',
          status: 'completed' as const,
          is_manual_override: true,
        };
      }
      return match;
    });

    const conflict = detectDownstreamConflicts('QF-1', matches);
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.affectedMatchCodes).toEqual(['SF-1', 'FINAL', '3RD']);
    expect(conflict.playedMatchCodes).toEqual(['SF-1']);
    expect(conflict.manuallyLockedMatchCodes).toEqual(['SF-1']);

    const noConflict = detectDownstreamConflicts('QF-3', matches);
    expect(noConflict.hasConflict).toBe(false);
    expect(noConflict.affectedMatchCodes).toEqual([]);
  });
});
