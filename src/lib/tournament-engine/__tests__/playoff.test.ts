import { describe, expect, it } from 'vitest';
import type { MatchRow } from '@/lib/supabase/types';
import type { PoolStandingEntry } from '../types';
import { computePlayoffBestTwo } from '../playoff';

const TOURNAMENT_ID = '00000000-0000-4000-8000-000000000001';

function makeStanding(
  teamId: string,
  wins: number,
  gameDiff: number,
  gamesWon: number,
): PoolStandingEntry {
  return {
    teamId,
    poolId: `pool-${teamId}`,
    displayName: teamId,
    player1Name: '',
    player2Name: '',
    slotNumber: 2,
    played: 3,
    wins,
    losses: 3 - wins,
    gamesWon,
    gamesLost: gamesWon - gameDiff,
    gameDiff,
    rank: 2,
    isManualOverride: false,
    overrideNote: null,
    tieBreakerUsed: 'wins',
    needsRefereeDecision: false,
  };
}

function makePlayoffMatch(
  matchCode: 'PO-1' | 'PO-2' | 'PO-3',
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
    id: `match-${matchCode}`,
    tournament_id: TOURNAMENT_ID,
    stage: 'playoff',
    pool_id: null,
    match_code: matchCode,
    label: `MATCH ${matchCode}`,
    court_name: 'Court 1',
    race_to: 3,
    team_a_id: teamAId,
    team_b_id: teamBId,
    team_a_placeholder: 'RU',
    team_b_placeholder: 'RU',
    score_a: scoreA,
    score_b: scoreB,
    winner_team_id: winnerTeamId,
    status: scoreA !== null && scoreB !== null ? 'completed' : 'scheduled',
    is_manual_override: false,
    override_reason: null,
    sort_order: 1,
    updated_at: '2026-12-10T00:00:00Z',
    ...overrides,
  };
}

describe('computePlayoffBestTwo', () => {
  it('ranks the 3 Play-Off winners by Play-Off score diff -> games won and routes Ticket #1 and #2', () => {
    const playoffMatches = [
      makePlayoffMatch('PO-1', 'RU-A', 'RU-B', 3, 2), // winner RU-A, diff +1
      makePlayoffMatch('PO-2', 'RU-C', 'RU-D', 3, 0), // winner RU-C, diff +3 -> Ticket #1
      makePlayoffMatch('PO-3', 'RU-E', 'RU-F', 1, 3), // winner RU-F, diff +2 -> Ticket #2
    ];

    const standings = [
      makeStanding('RU-A', 2, 3, 10),
      makeStanding('RU-C', 1, 0, 8),
      makeStanding('RU-F', 2, 2, 9),
    ];

    const result = computePlayoffBestTwo(playoffMatches, standings);

    expect(result.isComplete).toBe(true);
    expect(result.completedCount).toBe(3);
    expect(result.requiresManualResolution).toBe(false);
    expect(result.tiedCandidateIds).toEqual([]);
    expect(result.ticketOneTeamId).toBe('RU-C');
    expect(result.ticketTwoTeamId).toBe('RU-F');
    expect(result.candidates.map((candidate) => candidate.teamId)).toEqual([
      'RU-C',
      'RU-F',
      'RU-A',
    ]);
  });

  it('resolves identical Play-Off 3-1 scores deterministically via Group stage stats (wins -> gameDiff -> gamesWon)', () => {
    const playoffMatches = [
      makePlayoffMatch('PO-1', 'RU-A', 'RU-B', 3, 1), // diff +2, won 3
      makePlayoffMatch('PO-2', 'RU-C', 'RU-D', 3, 1), // diff +2, won 3
      makePlayoffMatch('PO-3', 'RU-E', 'RU-F', 3, 2), // diff +1, won 3
    ];

    // RU-C has higher group gameDiff than RU-A (same wins = 2)
    const standings = [
      makeStanding('RU-A', 2, 1, 9),
      makeStanding('RU-C', 2, 4, 10),
      makeStanding('RU-E', 2, 5, 11),
    ];

    const result = computePlayoffBestTwo(playoffMatches, standings);

    expect(result.isComplete).toBe(true);
    expect(result.requiresManualResolution).toBe(false);
    expect(result.ticketOneTeamId).toBe('RU-C');
    expect(result.ticketTwoTeamId).toBe('RU-A');
  });

  it('flags requiresManualResolution and exposes tiedCandidateIds on a complete tie across Play-Off and Group stats', () => {
    const playoffMatches = [
      makePlayoffMatch('PO-1', 'RU-A', 'RU-B', 3, 0), // clear #1 (diff +3)
      makePlayoffMatch('PO-2', 'RU-C', 'RU-D', 3, 1), // diff +2
      makePlayoffMatch('PO-3', 'RU-E', 'RU-F', 3, 1), // diff +2
    ];

    // RU-C and RU-E have identical group stats too -> tie for Ticket #2
    const standings = [
      makeStanding('RU-A', 2, 3, 10),
      makeStanding('RU-C', 2, 2, 9),
      makeStanding('RU-E', 2, 2, 9),
    ];

    const result = computePlayoffBestTwo(playoffMatches, standings);

    expect(result.isComplete).toBe(true);
    expect(result.requiresManualResolution).toBe(true);
    expect(result.ticketOneTeamId).toBe('RU-A');
    expect(result.ticketTwoTeamId).toBeNull();
    expect(result.tiedCandidateIds).toEqual(['RU-C', 'RU-E']);
  });

  it('does NOT prematurely finalize Ticket #1 or Ticket #2 when fewer than 3 Play-Off matches are completed', () => {
    const playoffMatches = [
      makePlayoffMatch('PO-1', 'RU-A', 'RU-B', 3, 0),
      makePlayoffMatch('PO-2', 'RU-C', 'RU-D', 3, 1),
      makePlayoffMatch('PO-3', 'RU-E', 'RU-F', null, null, { status: 'scheduled' }),
    ];

    const standings = [makeStanding('RU-A', 2, 3, 10), makeStanding('RU-C', 2, 2, 9)];

    const result = computePlayoffBestTwo(playoffMatches, standings);

    expect(result.isComplete).toBe(false);
    expect(result.completedCount).toBe(2);
    expect(result.ticketOneTeamId).toBeNull();
    expect(result.ticketTwoTeamId).toBeNull();
  });

  it('respects a Head Referee manual override on a Play-Off winner and locked QF ticket slots', () => {
    const playoffMatches = [
      makePlayoffMatch('PO-1', 'RU-A', 'RU-B', 2, 2, {
        status: 'walkover',
        is_manual_override: true,
        winner_team_id: 'RU-B',
        override_reason: 'Injury retirement',
      }),
      makePlayoffMatch('PO-2', 'RU-C', 'RU-D', 3, 0),
      makePlayoffMatch('PO-3', 'RU-E', 'RU-F', 3, 1),
    ];

    const qfLockedMatches: MatchRow[] = [
      {
        id: 'match-QF-1',
        tournament_id: TOURNAMENT_ID,
        stage: 'qf',
        pool_id: null,
        match_code: 'QF-1',
        label: 'QUARTER FINAL 1',
        court_name: 'Court 1',
        race_to: 4,
        team_a_id: 'GW-1',
        team_b_id: 'RU-B',
        team_a_placeholder: 'Juara Grup #1',
        team_b_placeholder: 'Pemenang PO #1',
        score_a: null,
        score_b: null,
        winner_team_id: null,
        status: 'scheduled',
        is_manual_override: true,
        override_reason: 'Referee coin toss override',
        sort_order: 4,
        updated_at: '2026-12-10T00:00:00Z',
      },
    ];

    const standings = [
      makeStanding('RU-B', 2, 1, 9),
      makeStanding('RU-C', 2, 4, 11),
      makeStanding('RU-E', 2, 2, 10),
    ];

    const result = computePlayoffBestTwo(playoffMatches, standings, qfLockedMatches);

    expect(result.isComplete).toBe(true);
    expect(result.candidates.some((candidate) => candidate.teamId === 'RU-B')).toBe(true);
    // QF-1 manual override pins RU-B as Ticket #1 slot instead of auto RU-C
    expect(result.ticketOneTeamId).toBe('RU-B');
    expect(result.ticketTwoTeamId).toBe('RU-E');
  });

  it('prevents assigning the same Play-Off team to both QF-1 and QF-4 when QF-1 is manually locked to the #2 candidate', () => {
    const playoffMatches = Object.freeze([
      makePlayoffMatch('PO-1', 'RU-A', 'RU-B', 3, 2), // diff +1 (#3)
      makePlayoffMatch('PO-2', 'RU-C', 'RU-D', 3, 0), // diff +3 (#1)
      makePlayoffMatch('PO-3', 'RU-E', 'RU-F', 3, 1), // diff +2 (#2)
    ]);

    const qfLockedMatches: MatchRow[] = [
      {
        id: 'match-QF-1',
        tournament_id: TOURNAMENT_ID,
        stage: 'qf',
        pool_id: null,
        match_code: 'QF-1',
        label: 'QUARTER FINAL 1',
        court_name: 'Court 1',
        race_to: 4,
        team_a_id: 'GW-1',
        team_b_id: 'RU-E', // Manually locked to #2 Play-Off winner
        team_a_placeholder: 'Juara Grup #1',
        team_b_placeholder: 'Pemenang PO #1',
        score_a: null,
        score_b: null,
        winner_team_id: null,
        status: 'scheduled',
        is_manual_override: true,
        override_reason: 'Referee bracket swap',
        sort_order: 4,
        updated_at: '2026-12-10T00:00:00Z',
      },
    ];

    const standings = Object.freeze([
      makeStanding('RU-A', 2, 1, 9),
      makeStanding('RU-C', 2, 4, 11),
      makeStanding('RU-E', 2, 2, 10),
    ]);

    const result = computePlayoffBestTwo(playoffMatches, standings, qfLockedMatches);

    expect(result.ticketOneTeamId).toBe('RU-E');
    expect(result.ticketTwoTeamId).toBe('RU-C');
    expect(result.ticketOneTeamId).not.toBe(result.ticketTwoTeamId);
  });

  it('flags requiresManualResolution when 1st and 2nd Play-Off winners are completely tied across all criteria', () => {
    const playoffMatches = [
      makePlayoffMatch('PO-1', 'RU-A', 'RU-B', 3, 0),
      makePlayoffMatch('PO-2', 'RU-C', 'RU-D', 3, 0),
      makePlayoffMatch('PO-3', 'RU-E', 'RU-F', 3, 2),
    ];

    const standings = [
      makeStanding('RU-A', 2, 3, 10),
      makeStanding('RU-C', 2, 3, 10),
      makeStanding('RU-E', 1, 0, 7),
    ];

    const result = computePlayoffBestTwo(playoffMatches, standings);

    expect(result.isComplete).toBe(true);
    expect(result.requiresManualResolution).toBe(true);
    expect(result.ticketOneTeamId).toBeNull();
    expect(result.ticketTwoTeamId).toBeNull();
    expect(result.tiedCandidateIds).toEqual(['RU-A', 'RU-C']);
  });
});
