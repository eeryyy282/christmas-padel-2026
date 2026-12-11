import { describe, expect, it } from 'vitest';
import type { MatchRow, PoolRow, TeamRow } from '@/lib/supabase/types';
import {
  compareExactGamePercentage,
  computeAllPoolStandings,
  computeGamePercentage,
  computePoolStandings,
} from '../standings';

const TOURNAMENT_ID = '00000000-0000-4000-8000-000000000001';
const POOL_A_ID = '00000000-0000-4000-8000-000000000101';

function makeTeam(id: string, slot: number, overrides: Partial<TeamRow> = {}): TeamRow {
  return {
    id,
    tournament_id: TOURNAMENT_ID,
    pool_id: POOL_A_ID,
    display_name: `Tim A${slot}`,
    player_1_name: `Player ${slot}A`,
    player_2_name: `Player ${slot}B`,
    slot_number: slot,
    manual_wins: null,
    manual_losses: null,
    manual_game_diff: null,
    manual_rank: null,
    override_note: null,
    created_at: '2026-12-10T00:00:00Z',
    updated_at: '2026-12-10T00:00:00Z',
    ...overrides,
  };
}

function makeGroupMatch(
  code: string,
  teamAId: string,
  teamBId: string,
  scoreA: number | null,
  scoreB: number | null,
  overrides: Partial<MatchRow> = {},
): MatchRow {
  const winnerTeamId =
    overrides.winner_team_id !== undefined
      ? overrides.winner_team_id
      : scoreA !== null && scoreB !== null && scoreA !== scoreB
        ? scoreA > scoreB
          ? teamAId
          : teamBId
        : null;

  return {
    id: `match-${code}`,
    tournament_id: TOURNAMENT_ID,
    stage: 'group',
    pool_id: POOL_A_ID,
    match_code: code,
    label: code,
    court_name: 'Court 1',
    race_to: 4,
    team_a_id: teamAId,
    team_b_id: teamBId,
    team_a_placeholder: null,
    team_b_placeholder: null,
    score_a: scoreA,
    score_b: scoreB,
    winner_team_id: winnerTeamId,
    status: 'completed',
    is_manual_override: false,
    override_reason: null,
    sort_order: 1,
    updated_at: '2026-12-10T00:00:00Z',
    ...overrides,
  };
}

describe('computePoolStandings — Official PDF Tie-Breaker Formula (Win -> 2-Way H2H -> Game %)', () => {
  it('computes safe 0/0 gamePercentage and compares close fractions without rounding drift', () => {
    expect(computeGamePercentage(0, 0)).toBe(0);
    expect(computeGamePercentage(10, 6)).toBe(62.5);
    expect(computeGamePercentage(12, 3)).toBe(80);
    expect(computeGamePercentage(8, 4)).toBeCloseTo(66.6667, 3);

    // 29/43 (~67.4418%) vs 31/46 (~67.3913%) both round to 67.4% at 1 decimal,
    // but exact sorting must rank 29/43 higher (< 0)
    expect(
      compareExactGamePercentage({ gamesWon: 29, gamesLost: 14 }, { gamesWon: 31, gamesLost: 15 }),
    ).toBeLessThan(0);

    // 8/12 and 10/15 are both exactly 2/3 -> must compare as exact tie (0)
    expect(
      compareExactGamePercentage({ gamesWon: 8, gamesLost: 4 }, { gamesWon: 10, gamesLost: 5 }),
    ).toBe(0);
  });

  it('auto-computes played, wins, losses, gamesWon, gamesLost, gameDiff, gamePercentage, and rank', () => {
    const teams = [makeTeam('A1', 1), makeTeam('A2', 2), makeTeam('A3', 3), makeTeam('A4', 4)];

    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 1),
      makeGroupMatch('GRP-A-2', 'A3', 'A4', 4, 2),
      makeGroupMatch('GRP-A-3', 'A1', 'A3', 4, 2),
      makeGroupMatch('GRP-A-4', 'A2', 'A4', 4, 3),
      makeGroupMatch('GRP-A-5', 'A1', 'A4', 4, 0),
      makeGroupMatch('GRP-A-6', 'A2', 'A3', 4, 1),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.hasUnresolvedTie).toBe(false);
    expect(result.invalidMatchIds).toEqual([]);
    expect(result.entries.map((entry) => entry.teamId)).toEqual(['A1', 'A2', 'A3', 'A4']);

    expect(result.entries[0]).toMatchObject({
      teamId: 'A1',
      played: 3,
      wins: 3,
      losses: 0,
      gamesWon: 12,
      gamesLost: 3,
      gameDiff: 9,
      gamePercentage: 80,
      rank: 1,
      needsRefereeDecision: false,
    });

    expect(result.entries[1]).toMatchObject({
      teamId: 'A2',
      played: 3,
      wins: 2,
      losses: 1,
      gamesWon: 9,
      gamesLost: 8,
      gameDiff: 1,
      rank: 2,
    });
    expect(result.entries[1]?.gamePercentage).toBeCloseTo((9 / 17) * 100, 5);
  });

  it('breaks a 2-way tie on wins strictly using Head-to-Head even when the loser has higher Game %', () => {
    const teams = [makeTeam('A1', 1), makeTeam('A2', 2), makeTeam('A3', 3), makeTeam('A4', 4)];

    // A1 and A2 both finish with 2 wins:
    // A1: 4-3 vs A2, 4-3 vs A3, 1-4 vs A4 -> GW=9, GL=10 (47.37%)
    // A2: 3-4 vs A1, 4-0 vs A3, 4-1 vs A4 -> GW=11, GL=5 (68.75%)
    // Because exactly 2 teams are tied on 2 wins, A1's H2H victory over A2 wins #1!
    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 3),
      makeGroupMatch('GRP-A-2', 'A1', 'A3', 4, 3),
      makeGroupMatch('GRP-A-3', 'A1', 'A4', 1, 4),
      makeGroupMatch('GRP-A-4', 'A2', 'A3', 4, 0),
      makeGroupMatch('GRP-A-5', 'A2', 'A4', 4, 1),
      makeGroupMatch('GRP-A-6', 'A3', 'A4', 4, 2),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.entries[0]?.teamId).toBe('A1');
    expect(result.entries[0]?.tieBreakerUsed).toBe('head_to_head');
    expect(result.entries[1]?.teamId).toBe('A2');
    expect(result.entries[1]?.tieBreakerUsed).toBe('head_to_head');
  });

  it('resolves a 3-way circular tie on wins using Official PDF Game Percentage (%)', () => {
    const teams = [makeTeam('A1', 1), makeTeam('A2', 2), makeTeam('A3', 3), makeTeam('A4', 4)];

    // Circular 3-way tie at 2 wins each (A1 > A2, A2 > A3, A3 > A1), all 3 beat A4:
    // A1: 4-1 vs A2, 3-4 vs A3, 4-0 vs A4 -> GW=11, GL=5 -> 11/16 = 68.75% (#1)
    // A3: 4-3 vs A1, 2-4 vs A2, 4-1 vs A4 -> GW=10, GL=8 -> 10/18 = 55.56% (#2)
    // A2: 1-4 vs A1, 4-2 vs A3, 4-3 vs A4 -> GW=9,  GL=9 -> 9/18  = 50.00% (#3)
    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 1),
      makeGroupMatch('GRP-A-2', 'A2', 'A3', 4, 2),
      makeGroupMatch('GRP-A-3', 'A3', 'A1', 4, 3),
      makeGroupMatch('GRP-A-4', 'A1', 'A4', 4, 0),
      makeGroupMatch('GRP-A-5', 'A2', 'A4', 4, 3),
      makeGroupMatch('GRP-A-6', 'A3', 'A4', 4, 1),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.entries.map((entry) => entry.teamId)).toEqual(['A1', 'A3', 'A2', 'A4']);
    expect(result.entries[0]?.tieBreakerUsed).toBe('game_percentage');
    expect(result.entries[0]?.gamePercentage).toBe(68.75);
    expect(result.entries[1]?.tieBreakerUsed).toBe('game_percentage');
    expect(result.entries[2]?.tieBreakerUsed).toBe('game_percentage');
    expect(result.hasUnresolvedTie).toBe(false);
  });

  it('uses Game Percentage as fallback for a 2-way tie with no direct H2H match yet, keeping unplayed teams needsRefereeDecision: false', () => {
    const teams = [makeTeam('A1', 1), makeTeam('A2', 2), makeTeam('A3', 3), makeTeam('A4', 4)];

    // Partial pool: A1 beat A3 (4-1 -> 80%), A2 beat A3 (4-2 -> 66.7%), A4 hasn't played yet (0/0 -> 0%)
    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A3', 4, 1),
      makeGroupMatch('GRP-A-2', 'A2', 'A3', 4, 2),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.entries.map((entry) => entry.teamId)).toEqual(['A1', 'A2', 'A3', 'A4']);
    expect(result.entries[0]?.tieBreakerUsed).toBe('game_percentage');
    expect(result.entries[1]?.tieBreakerUsed).toBe('game_percentage');
    // A4 has played === 0 and no manual override -> needsRefereeDecision must stay false
    expect(result.entries[3]?.played).toBe(0);
    expect(result.entries[3]?.gamePercentage).toBe(0);
    expect(result.entries[3]?.needsRefereeDecision).toBe(false);
  });

  it('flags needsRefereeDecision when active teams remain tied across wins, H2H, and exact Game Percentage', () => {
    const teams = [makeTeam('A1', 1), makeTeam('A2', 2), makeTeam('A3', 3)];

    // Circular 3-way tie with identical 4-2 scores everywhere -> all 3 have 6/12 = 50%
    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 2),
      makeGroupMatch('GRP-A-2', 'A2', 'A3', 4, 2),
      makeGroupMatch('GRP-A-3', 'A3', 'A1', 4, 2),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.hasUnresolvedTie).toBe(true);
    expect(result.entries.every((entry) => entry.gamePercentage === 50)).toBe(true);
    expect(result.entries.every((entry) => entry.needsRefereeDecision)).toBe(true);
    expect(result.entries.every((entry) => entry.tieBreakerUsed === 'unresolved')).toBe(true);
  });

  it('computes 5-team pool standings accurately across 10 round-robin matches', () => {
    const teams = [
      makeTeam('A1', 1),
      makeTeam('A2', 2),
      makeTeam('A3', 3),
      makeTeam('A4', 4),
      makeTeam('A5', 5),
    ];

    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 2),
      makeGroupMatch('GRP-A-2', 'A4', 'A5', 4, 1),
      makeGroupMatch('GRP-A-3', 'A1', 'A3', 4, 1),
      makeGroupMatch('GRP-A-4', 'A2', 'A4', 4, 3),
      makeGroupMatch('GRP-A-5', 'A1', 'A4', 4, 2),
      makeGroupMatch('GRP-A-6', 'A3', 'A5', 4, 0),
      makeGroupMatch('GRP-A-7', 'A1', 'A5', 4, 0),
      makeGroupMatch('GRP-A-8', 'A2', 'A3', 4, 2),
      makeGroupMatch('GRP-A-9', 'A2', 'A5', 4, 1),
      makeGroupMatch('GRP-A-10', 'A3', 'A4', 4, 3),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.entries).toHaveLength(5);
    expect(result.entries.map((e) => ({ id: e.teamId, played: e.played, wins: e.wins }))).toEqual([
      { id: 'A1', played: 4, wins: 4 },
      { id: 'A2', played: 4, wins: 3 },
      { id: 'A3', played: 4, wins: 2 },
      { id: 'A4', played: 4, wins: 1 },
      { id: 'A5', played: 4, wins: 0 },
    ]);
  });

  it('applies hybrid manual overrides without breaking auto-calculated siblings', () => {
    const teams = [
      makeTeam('A1', 1),
      makeTeam('A2', 2),
      makeTeam('A3', 3, {
        manual_wins: 3,
        manual_losses: 0,
        manual_game_diff: 8,
        manual_rank: 1,
        override_note: 'Head Referee manual standing adjustment',
      }),
      makeTeam('A4', 4),
    ];

    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 1),
      makeGroupMatch('GRP-A-2', 'A1', 'A4', 4, 2),
      makeGroupMatch('GRP-A-3', 'A2', 'A4', 4, 3),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.entries.map((entry) => entry.teamId)).toEqual(['A3', 'A1', 'A2', 'A4']);
    expect(result.entries[0]).toMatchObject({
      teamId: 'A3',
      rank: 1,
      wins: 3,
      losses: 0,
      gameDiff: 8,
      isManualOverride: true,
      overrideNote: 'Head Referee manual standing adjustment',
      tieBreakerUsed: 'manual_rank',
    });
    expect(result.entries[1]).toMatchObject({
      teamId: 'A1',
      rank: 2,
      wins: 2,
      losses: 0,
      isManualOverride: false,
    });
  });

  it('counts walkover matches properly with safe 0% gamePercentage when scores are null or 0-0', () => {
    const teams = [makeTeam('A1', 1), makeTeam('A2', 2), makeTeam('A3', 3)];

    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', null, null, {
        status: 'walkover',
        winner_team_id: 'A1',
      }),
      makeGroupMatch('GRP-A-2', 'A2', 'A3', 0, 0, {
        status: 'walkover',
        winner_team_id: 'A2',
      }),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.invalidMatchIds).toEqual([]);
    expect(result.entries[0]).toMatchObject({
      teamId: 'A1',
      played: 1,
      wins: 1,
      losses: 0,
      gamesWon: 0,
      gamesLost: 0,
      gamePercentage: 0,
    });
  });

  it('ignores scheduled and ongoing matches and skips invalid negative or NaN scores deterministically', () => {
    const teams = [makeTeam('A1', 1), makeTeam('A2', 2)];

    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 2, { status: 'scheduled' }),
      makeGroupMatch('GRP-A-2', 'A1', 'A2', 3, 1, { status: 'ongoing' }),
      makeGroupMatch('GRP-A-3', 'A1', 'A2', -1, 4, { status: 'completed' }),
      makeGroupMatch('GRP-A-4', 'A1', 'A2', Number.NaN, 2, { status: 'completed' }),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.invalidMatchIds).toEqual(['match-GRP-A-3', 'match-GRP-A-4']);
    for (const entry of result.entries) {
      expect(entry.played).toBe(0);
      expect(entry.gamePercentage).toBe(0);
      expect(Number.isNaN(entry.gamePercentage)).toBe(false);
    }
  });

  it('handles duplicate manual_rank values and out-of-range manual_rank without dropping teams', () => {
    const teams = [
      makeTeam('A1', 1, { manual_rank: 1 }),
      makeTeam('A2', 2, { manual_rank: 1 }),
      makeTeam('A3', 3, { manual_rank: 99 }),
      makeTeam('A4', 4),
    ];

    const matches = [makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 2)];
    const result = computePoolStandings(teams, matches);

    expect(result.entries).toHaveLength(4);
    expect(result.entries.map((entry) => entry.rank)).toEqual([1, 2, 3, 4]);
    expect(result.entries[0]?.needsRefereeDecision).toBe(true);
    expect(result.entries[1]?.needsRefereeDecision).toBe(true);
  });

  it('sets hasActivity: false and needsRefereeDecision: false when a pool has 0 matches and no manual overrides', () => {
    const teams = [makeTeam('A3', 3), makeTeam('A1', 1), makeTeam('A4', 4), makeTeam('A2', 2)];
    const result = computePoolStandings(teams, []);

    expect(result.hasActivity).toBe(false);
    expect(result.hasUnresolvedTie).toBe(false);
    expect(result.entries.map((entry) => entry.teamId)).toEqual(['A1', 'A2', 'A3', 'A4']);
    expect(result.entries.every((entry) => entry.needsRefereeDecision === false)).toBe(true);
    expect(result.entries.every((entry) => entry.gamePercentage === 0)).toBe(true);

    const pool: PoolRow = {
      id: POOL_A_ID,
      tournament_id: TOURNAMENT_ID,
      code: 'A',
      name: 'POOL A',
      sort_order: 1,
    };
    const [poolSummary] = computeAllPoolStandings([pool], teams, []);
    expect(poolSummary?.hasActivity).toBe(false);
    expect(poolSummary?.winner).toBeNull();
    expect(poolSummary?.runnerUp).toBeNull();
  });
});
