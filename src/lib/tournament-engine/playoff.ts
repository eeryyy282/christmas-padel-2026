import type { MatchRow } from '@/lib/supabase/types';
import { isValidNonNegativeInt } from './standings';
import type {
  PlayoffBestTwoResult,
  PlayoffCandidate,
  PlayoffMatchCode,
  PoolStandingEntry,
} from './types';

const PLAYOFF_CODES: readonly PlayoffMatchCode[] = ['PO-1', 'PO-2', 'PO-3'];

function isPlayoffMatchCode(code: string): code is PlayoffMatchCode {
  return code === 'PO-1' || code === 'PO-2' || code === 'PO-3';
}

function resolvePlayoffMatchOutcome(match: MatchRow): {
  winnerTeamId: string;
  scoreWon: number;
  scoreLost: number;
} | null {
  if (match.is_manual_override && match.winner_team_id) {
    const winnerIsA = match.winner_team_id === match.team_a_id;
    const winnerIsB = match.winner_team_id === match.team_b_id;
    const scoreAValid = isValidNonNegativeInt(match.score_a);
    const scoreBValid = isValidNonNegativeInt(match.score_b);

    if (winnerIsA && scoreAValid && scoreBValid) {
      return {
        winnerTeamId: match.winner_team_id,
        scoreWon: match.score_a as number,
        scoreLost: match.score_b as number,
      };
    }
    if (winnerIsB && scoreAValid && scoreBValid) {
      return {
        winnerTeamId: match.winner_team_id,
        scoreWon: match.score_b as number,
        scoreLost: match.score_a as number,
      };
    }

    return {
      winnerTeamId: match.winner_team_id,
      scoreWon: 0,
      scoreLost: 0,
    };
  }

  if (match.status === 'walkover') {
    if (
      !match.winner_team_id ||
      (match.winner_team_id !== match.team_a_id && match.winner_team_id !== match.team_b_id)
    ) {
      return null;
    }

    const scoreAValid = isValidNonNegativeInt(match.score_a);
    const scoreBValid = isValidNonNegativeInt(match.score_b);
    const winnerIsA = match.winner_team_id === match.team_a_id;

    return {
      winnerTeamId: match.winner_team_id,
      scoreWon:
        scoreAValid && scoreBValid
          ? winnerIsA
            ? (match.score_a as number)
            : (match.score_b as number)
          : 0,
      scoreLost:
        scoreAValid && scoreBValid
          ? winnerIsA
            ? (match.score_b as number)
            : (match.score_a as number)
          : 0,
    };
  }

  if (match.status !== 'completed') {
    return null;
  }

  if (!match.team_a_id || !match.team_b_id || match.team_a_id === match.team_b_id) {
    return null;
  }

  if (!isValidNonNegativeInt(match.score_a) || !isValidNonNegativeInt(match.score_b)) {
    return null;
  }

  if (match.score_a === match.score_b) {
    return null;
  }

  const teamAWon = match.score_a > match.score_b;
  return {
    winnerTeamId: teamAWon ? match.team_a_id : match.team_b_id,
    scoreWon: teamAWon ? match.score_a : match.score_b,
    scoreLost: teamAWon ? match.score_b : match.score_a,
  };
}

function comparePlayoffCandidatesMetrics(a: PlayoffCandidate, b: PlayoffCandidate): number {
  if (b.playoffScoreDiff !== a.playoffScoreDiff) {
    return b.playoffScoreDiff - a.playoffScoreDiff;
  }
  if (b.playoffScoreWon !== a.playoffScoreWon) {
    return b.playoffScoreWon - a.playoffScoreWon;
  }
  if (b.groupWins !== a.groupWins) {
    return b.groupWins - a.groupWins;
  }
  if (b.groupGameDiff !== a.groupGameDiff) {
    return b.groupGameDiff - a.groupGameDiff;
  }
  if (b.groupGamesWon !== a.groupGamesWon) {
    return b.groupGamesWon - a.groupGamesWon;
  }
  return 0;
}

export function computePlayoffBestTwo(
  playoffMatches: readonly MatchRow[],
  poolStandings: readonly PoolStandingEntry[],
  qfMatches: readonly MatchRow[] = [],
): PlayoffBestTwoResult {
  const standingsByTeamId = new Map<string, PoolStandingEntry>(
    poolStandings.map((entry) => [entry.teamId, entry]),
  );

  const playoffByCode = new Map<PlayoffMatchCode, MatchRow>();
  for (const match of playoffMatches) {
    if (match.stage === 'playoff' && isPlayoffMatchCode(match.match_code)) {
      playoffByCode.set(match.match_code, match);
    }
  }

  const rawCandidates: PlayoffCandidate[] = [];

  for (const code of PLAYOFF_CODES) {
    const match = playoffByCode.get(code);
    if (!match) {
      continue;
    }

    const outcome = resolvePlayoffMatchOutcome(match);
    if (!outcome) {
      continue;
    }

    const groupStats = standingsByTeamId.get(outcome.winnerTeamId);
    rawCandidates.push({
      teamId: outcome.winnerTeamId,
      matchCode: code,
      playoffScoreWon: outcome.scoreWon,
      playoffScoreLost: outcome.scoreLost,
      playoffScoreDiff: outcome.scoreWon - outcome.scoreLost,
      groupWins: groupStats?.wins ?? 0,
      groupGameDiff: groupStats?.gameDiff ?? 0,
      groupGamesWon: groupStats?.gamesWon ?? 0,
      isManualOverride: match.is_manual_override,
      rank: null,
    });
  }

  const sortedCandidates = [...rawCandidates].sort((a, b) => {
    const metricDiff = comparePlayoffCandidatesMetrics(a, b);
    if (metricDiff !== 0) {
      return metricDiff;
    }
    const matchCodeDiff = a.matchCode.localeCompare(b.matchCode);
    if (matchCodeDiff !== 0) {
      return matchCodeDiff;
    }
    return a.teamId.localeCompare(b.teamId);
  });

  const qf1Match = qfMatches.find((match) => match.match_code === 'QF-1');
  const qf4Match = qfMatches.find((match) => match.match_code === 'QF-4');
  const lockedTicketOne = qf1Match?.is_manual_override ? qf1Match.team_b_id : null;
  const lockedTicketTwo = qf4Match?.is_manual_override ? qf4Match.team_b_id : null;

  const completedCount = sortedCandidates.length;
  const isComplete = completedCount === PLAYOFF_CODES.length;

  if (!isComplete) {
    return {
      isComplete: false,
      completedCount,
      candidates: sortedCandidates,
      ticketOneTeamId: lockedTicketOne,
      ticketTwoTeamId: lockedTicketTwo,
      requiresManualResolution: false,
      tiedCandidateIds: [],
    };
  }

  const rankedCandidates: PlayoffCandidate[] = sortedCandidates.map((candidate, index) => ({
    ...candidate,
    rank: index + 1,
  }));

  const first = rankedCandidates[0];
  const second = rankedCandidates[1];
  const third = rankedCandidates[2];

  let autoTicketOne: string | null = null;
  let autoTicketTwo: string | null = null;
  let requiresManualResolution = false;
  let tiedCandidateIds: string[] = [];

  if (first && second && third) {
    const tie12 = comparePlayoffCandidatesMetrics(first, second) === 0;
    const tie23 = comparePlayoffCandidatesMetrics(second, third) === 0;

    if (tie12 && tie23) {
      // 3-way dead heat across Play-Off and Group stats
      requiresManualResolution = true;
      tiedCandidateIds = [first.teamId, second.teamId, third.teamId];
    } else if (tie12) {
      // 1st & 2nd are completely tied -> cannot arbitrarily assign QF-1 vs QF-4
      requiresManualResolution = true;
      tiedCandidateIds = [first.teamId, second.teamId];
    } else if (tie23) {
      // 1st is clearly Ticket #1, but 2nd & 3rd are tied for Ticket #2
      autoTicketOne = first.teamId;
      requiresManualResolution = true;
      tiedCandidateIds = [second.teamId, third.teamId];
    } else {
      autoTicketOne = first.teamId;
      autoTicketTwo = second.teamId;
    }
  }

  let ticketOneTeamId = lockedTicketOne ?? autoTicketOne;
  let ticketTwoTeamId = lockedTicketTwo ?? autoTicketTwo;

  // Prevent duplicate team assignment when one QF ticket slot is manually locked to the other's auto winner
  if (ticketOneTeamId !== null && ticketOneTeamId === ticketTwoTeamId) {
    if (lockedTicketOne !== null && lockedTicketTwo === null) {
      const fallbackSecond =
        rankedCandidates.find((candidate) => candidate.teamId !== lockedTicketOne)?.teamId ?? null;
      ticketTwoTeamId = fallbackSecond;
    } else if (lockedTicketTwo !== null && lockedTicketOne === null) {
      const fallbackFirst =
        rankedCandidates.find((candidate) => candidate.teamId !== lockedTicketTwo)?.teamId ?? null;
      ticketOneTeamId = fallbackFirst;
    }
  }

  // If both tickets are resolved via manual overrides, manual resolution is no longer pending
  const finalRequiresManualResolution =
    requiresManualResolution && (ticketOneTeamId === null || ticketTwoTeamId === null);

  return {
    isComplete: true,
    completedCount,
    candidates: rankedCandidates,
    ticketOneTeamId,
    ticketTwoTeamId,
    requiresManualResolution: finalRequiresManualResolution,
    tiedCandidateIds: finalRequiresManualResolution ? tiedCandidateIds : [],
  };
}
