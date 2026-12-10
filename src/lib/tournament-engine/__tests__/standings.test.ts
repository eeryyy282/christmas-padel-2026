import { describe, expect, it } from 'vitest';
import type { MatchRow, PoolRow, TeamRow } from '@/lib/supabase/types';
import { computeAllPoolStandings, computePoolStandings } from '../standings';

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

describe('computePoolStandings', () => {
  it('auto-computes played, wins, losses, gamesWon, gamesLost, gameDiff, and rank from completed group matches', () => {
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

    expect(result.entries[3]).toMatchObject({
      teamId: 'A4',
      played: 3,
      wins: 0,
      losses: 3,
      gamesWon: 5,
      gamesLost: 12,
      gameDiff: -7,
      rank: 4,
    });
  });

  it('breaks a 2-way tie on wins using head-to-head before gameDiff', () => {
    const teams = [makeTeam('A1', 1), makeTeam('A2', 2), makeTeam('A3', 3), makeTeam('A4', 4)];

    // A1 and A2 both finish with 2 wins:
    // A1 has worse overall gameDiff (+1) than A2 (+4), but A1 beat A2 head-to-head (4-3)
    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 3),
      makeGroupMatch('GRP-A-2', 'A1', 'A3', 4, 3),
      makeGroupMatch('GRP-A-3', 'A1', 'A4', 3, 4),
      makeGroupMatch('GRP-A-4', 'A2', 'A3', 4, 0),
      makeGroupMatch('GRP-A-5', 'A2', 'A4', 4, 3),
      makeGroupMatch('GRP-A-6', 'A3', 'A4', 4, 2),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.entries[0]?.teamId).toBe('A1');
    expect(result.entries[0]?.tieBreakerUsed).toBe('head_to_head');
    expect(result.entries[1]?.teamId).toBe('A2');
    expect(result.entries[1]?.tieBreakerUsed).toBe('head_to_head');
  });

  it('handles a 3-way circular tie without infinite recursion and falls back to gameDiff then gamesWon', () => {
    const teams = [makeTeam('A1', 1), makeTeam('A2', 2), makeTeam('A3', 3), makeTeam('A4', 4)];

    // A1 beats A2 (4-1), A2 beats A3 (4-2), A3 beats A1 (4-3) -> circular 3-way tie at 2 wins each
    // All three beat A4:
    // A1 vs A4 (4-1) -> A1: GW=11, GL=6, GD=+5
    // A2 vs A4 (4-2) -> A2: GW=9,  GL=8, GD=+1
    // A3 vs A4 (4-3) -> A3: GW=10, GL=10, GD=0
    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 1),
      makeGroupMatch('GRP-A-2', 'A2', 'A3', 4, 2),
      makeGroupMatch('GRP-A-3', 'A3', 'A1', 4, 3),
      makeGroupMatch('GRP-A-4', 'A1', 'A4', 4, 1),
      makeGroupMatch('GRP-A-5', 'A2', 'A4', 4, 2),
      makeGroupMatch('GRP-A-6', 'A3', 'A4', 4, 3),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.entries.map((entry) => entry.teamId)).toEqual(['A1', 'A2', 'A3', 'A4']);
    expect(result.entries[0]?.tieBreakerUsed).toBe('game_diff');
    expect(result.entries[0]?.needsRefereeDecision).toBe(false);
    expect(result.hasUnresolvedTie).toBe(false);
  });

  it('flags needsRefereeDecision when teams remain completely tied across wins, H2H, gameDiff, and gamesWon', () => {
    const teams = [makeTeam('A1', 1), makeTeam('A2', 2), makeTeam('A3', 3)];

    // Circular 3-way tie with identical 4-2 scores everywhere
    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 2),
      makeGroupMatch('GRP-A-2', 'A2', 'A3', 4, 2),
      makeGroupMatch('GRP-A-3', 'A3', 'A1', 4, 2),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.hasUnresolvedTie).toBe(true);
    expect(result.entries.every((entry) => entry.needsRefereeDecision)).toBe(true);
    expect(result.entries.every((entry) => entry.tieBreakerUsed === 'unresolved')).toBe(true);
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
    expect(result.entries[2]?.rank).toBe(3);
    expect(result.entries[3]?.rank).toBe(4);
  });

  it('counts walkover matches properly even when score_a and score_b are null or 0-0', () => {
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
      gameDiff: 0,
    });
    expect(result.entries[1]).toMatchObject({
      teamId: 'A2',
      played: 2,
      wins: 1,
      losses: 1,
    });
    expect(result.entries[2]).toMatchObject({
      teamId: 'A3',
      played: 1,
      wins: 0,
      losses: 1,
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
      expect(entry.wins).toBe(0);
      expect(Number.isNaN(entry.gameDiff)).toBe(false);
      expect(Number.isNaN(entry.gamesWon)).toBe(false);
    }
  });

  it('does not mutate input team or match arrays', () => {
    const teams = Object.freeze([makeTeam('A2', 2), makeTeam('A1', 1)]);
    const matches = Object.freeze([makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 1)]);

    const result = computePoolStandings(teams, matches);

    expect(result.entries[0]?.teamId).toBe('A1');
    expect(teams[0]?.id).toBe('A2');
  });

  it('handles duplicate manual_rank values and out-of-range manual_rank without dropping teams or breaking contiguous ranks', () => {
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
    expect(result.entries[0]?.teamId).toBe('A1');
    expect(result.entries[1]?.teamId).toBe('A2');
    expect(result.entries[0]?.needsRefereeDecision).toBe(true);
    expect(result.entries[1]?.needsRefereeDecision).toBe(true);
    expect(result.entries[2]?.teamId).toBe('A4');
    expect(result.entries[3]?.teamId).toBe('A3');
  });

  it('skips matches with null team IDs or invalid walkover without winner_team_id', () => {
    const teams = [makeTeam('A1', 1), makeTeam('A2', 2)];

    const matches = [
      makeGroupMatch('GRP-A-1', 'A1', 'A2', 4, 1, { team_b_id: null }),
      makeGroupMatch('GRP-A-2', 'A1', 'A2', null, null, {
        status: 'walkover',
        winner_team_id: null,
      }),
    ];

    const result = computePoolStandings(teams, matches);

    expect(result.invalidMatchIds).toEqual(['match-GRP-A-1', 'match-GRP-A-2']);
    expect(result.entries.every((entry) => entry.played === 0)).toBe(true);
  });

  it('sets hasActivity: false and needsRefereeDecision: false for all entries when a pool has 0 matches and no manual overrides', () => {
    const teams = [makeTeam('A3', 3), makeTeam('A1', 1), makeTeam('A4', 4), makeTeam('A2', 2)];

    const result = computePoolStandings(teams, []);

    expect(result.hasActivity).toBe(false);
    expect(result.hasUnresolvedTie).toBe(false);
    expect(result.entries.map((entry) => entry.teamId)).toEqual(['A1', 'A2', 'A3', 'A4']);
    expect(result.entries.every((entry) => entry.needsRefereeDecision === false)).toBe(true);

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
