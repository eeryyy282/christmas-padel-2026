import type { MatchRow, PoolRow, TeamRow } from '@/lib/supabase/types';
import type {
  PoolStandingEntry,
  PoolStandingsResult,
  PoolWithStandings,
  TieBreakerResolution,
} from './types';

interface MutableTeamStats {
  team: TeamRow;
  played: number;
  wins: number;
  losses: number;
  gamesWon: number;
  gamesLost: number;
  gameDiff: number;
  gamePercentage: number;
  isManualOverride: boolean;
  manualRank: number | null;
}

export function isValidNonNegativeInt(value: number | null | undefined): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0
  );
}

function isValidFiniteInt(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value);
}

/**
 * Official PDF Game Percentage formula:
 * (gamesWon / (gamesWon + gamesLost)) * 100
 * Defaults safely to 0 when gamesWon + gamesLost === 0.
 */
export function computeGamePercentage(gamesWon: number, gamesLost: number): number {
  const total = gamesWon + gamesLost;
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(gamesWon) || gamesWon <= 0) {
    return 0;
  }
  return (gamesWon / total) * 100;
}

/**
 * Compares two game percentages accurately without floating-point rounding drift
 * via integer cross-multiplication (returns < 0 if a > b, > 0 if b > a, 0 if equal).
 */
export function compareExactGamePercentage(
  a: { gamesWon: number; gamesLost: number },
  b: { gamesWon: number; gamesLost: number },
): number {
  const totalA = a.gamesWon + a.gamesLost;
  const totalB = b.gamesWon + b.gamesLost;
  const effWonA = totalA > 0 && a.gamesWon > 0 ? a.gamesWon : 0;
  const effWonB = totalB > 0 && b.gamesWon > 0 ? b.gamesWon : 0;

  if (totalA <= 0 && totalB <= 0) {
    return 0;
  }
  if (totalA <= 0) {
    return effWonB > 0 ? 1 : 0;
  }
  if (totalB <= 0) {
    return effWonA > 0 ? -1 : 0;
  }

  const crossDiff = effWonB * totalA - effWonA * totalB;
  if (crossDiff > 0) {
    return 1;
  }
  if (crossDiff < 0) {
    return -1;
  }
  return 0;
}

function compareStableIdentity(a: MutableTeamStats, b: MutableTeamStats): number {
  const slotA = a.team.slot_number ?? Number.MAX_SAFE_INTEGER;
  const slotB = b.team.slot_number ?? Number.MAX_SAFE_INTEGER;
  if (slotA !== slotB) {
    return slotA - slotB;
  }
  return a.team.id.localeCompare(b.team.id);
}

function getHeadToHeadMargin(
  teamAId: string,
  teamBId: string,
  validMatches: readonly MatchRow[],
): number {
  let winsA = 0;
  let winsB = 0;

  for (const match of validMatches) {
    const isDirectPair =
      (match.team_a_id === teamAId && match.team_b_id === teamBId) ||
      (match.team_a_id === teamBId && match.team_b_id === teamAId);

    if (!isDirectPair) {
      continue;
    }

    const winnerId = resolveGroupMatchWinnerId(match);
    if (winnerId === teamAId) {
      winsA += 1;
    } else if (winnerId === teamBId) {
      winsB += 1;
    }
  }

  return winsA - winsB;
}

function resolveGroupMatchWinnerId(match: MatchRow): string | null {
  if (!match.team_a_id || !match.team_b_id) {
    return null;
  }

  if (match.status === 'walkover') {
    if (match.winner_team_id === match.team_a_id || match.winner_team_id === match.team_b_id) {
      return match.winner_team_id;
    }
    return null;
  }

  if (match.status === 'completed') {
    if (isValidNonNegativeInt(match.score_a) && isValidNonNegativeInt(match.score_b)) {
      if (match.score_a > match.score_b) {
        return match.team_a_id;
      }
      if (match.score_b > match.score_a) {
        return match.team_b_id;
      }
      if (match.winner_team_id === match.team_a_id || match.winner_team_id === match.team_b_id) {
        return match.winner_team_id;
      }
    }
  }

  return null;
}

interface RankedCandidate {
  stats: MutableTeamStats;
  tieBreakerUsed: TieBreakerResolution;
  needsRefereeDecision: boolean;
}

function rankByGamePercentage(group: readonly MutableTeamStats[]): RankedCandidate[] {
  const sorted = [...group].sort((a, b) => {
    const pctCmp = compareExactGamePercentage(a, b);
    if (pctCmp !== 0) {
      return pctCmp;
    }

    const aActive = a.played > 0 || a.isManualOverride ? 1 : 0;
    const bActive = b.played > 0 || b.isManualOverride ? 1 : 0;
    if (bActive !== aActive) {
      return bActive - aActive;
    }

    return compareStableIdentity(a, b);
  });

  const results: RankedCandidate[] = [];
  let index = 0;

  while (index < sorted.length) {
    const first = sorted[index];
    if (!first) {
      break;
    }

    let end = index + 1;
    while (end < sorted.length) {
      const next = sorted[end];
      if (!next || compareExactGamePercentage(first, next) !== 0) {
        break;
      }
      end += 1;
    }

    const tieSlice = sorted.slice(index, end);
    const activeCount = tieSlice.filter((item) => item.played > 0 || item.isManualOverride).length;

    if (tieSlice.length > 1) {
      for (const item of tieSlice) {
        const itemHasActivity = item.played > 0 || item.isManualOverride;
        const isUnresolvedActiveTie = itemHasActivity && activeCount > 1;
        results.push({
          stats: item,
          tieBreakerUsed: isUnresolvedActiveTie ? 'unresolved' : 'game_percentage',
          needsRefereeDecision: isUnresolvedActiveTie,
        });
      }
    } else {
      results.push({
        stats: first,
        tieBreakerUsed: 'game_percentage',
        needsRefereeDecision: false,
      });
    }

    index = end;
  }

  return results;
}

function sortAutoStats(
  items: readonly MutableTeamStats[],
  validMatches: readonly MatchRow[],
): RankedCandidate[] {
  if (items.length === 0) {
    return [];
  }

  const byWins = [...items].sort((a, b) => {
    if (b.wins !== a.wins) {
      return b.wins - a.wins;
    }
    return compareStableIdentity(a, b);
  });

  const ranked: RankedCandidate[] = [];
  let index = 0;

  while (index < byWins.length) {
    const anchor = byWins[index];
    if (!anchor) {
      break;
    }

    let end = index + 1;
    while (end < byWins.length) {
      const candidate = byWins[end];
      if (!candidate || candidate.wins !== anchor.wins) {
        break;
      }
      end += 1;
    }

    const tiedOnWins = byWins.slice(index, end);

    if (tiedOnWins.length === 1) {
      ranked.push({
        stats: anchor,
        tieBreakerUsed: 'wins',
        needsRefereeDecision: false,
      });
    } else if (tiedOnWins.length === 2) {
      const first = tiedOnWins[0];
      const second = tiedOnWins[1];
      if (first && second) {
        const h2hMargin = getHeadToHeadMargin(first.team.id, second.team.id, validMatches);
        if (h2hMargin > 0) {
          ranked.push(
            { stats: first, tieBreakerUsed: 'head_to_head', needsRefereeDecision: false },
            { stats: second, tieBreakerUsed: 'head_to_head', needsRefereeDecision: false },
          );
        } else if (h2hMargin < 0) {
          ranked.push(
            { stats: second, tieBreakerUsed: 'head_to_head', needsRefereeDecision: false },
            { stats: first, tieBreakerUsed: 'head_to_head', needsRefereeDecision: false },
          );
        } else {
          // 2-way tie with no direct H2H result yet -> fall back cleanly to Game Percentage (%)
          ranked.push(...rankByGamePercentage(tiedOnWins));
        }
      }
    } else {
      // Strictly >= 3-way tie on wins: resolved directly by Official PDF Game Percentage (%)
      ranked.push(...rankByGamePercentage(tiedOnWins));
    }

    index = end;
  }

  return ranked;
}

export function computePoolStandings(
  teams: readonly TeamRow[],
  groupMatches: readonly MatchRow[],
): PoolStandingsResult {
  const poolId = teams[0]?.pool_id ?? null;

  if (teams.length === 0) {
    return {
      poolId,
      entries: [],
      hasActivity: false,
      hasUnresolvedTie: false,
      invalidMatchIds: [],
    };
  }

  const statsMap = new Map<string, MutableTeamStats>();
  for (const team of teams) {
    statsMap.set(team.id, {
      team,
      played: 0,
      wins: 0,
      losses: 0,
      gamesWon: 0,
      gamesLost: 0,
      gameDiff: 0,
      gamePercentage: 0,
      isManualOverride: false,
      manualRank: null,
    });
  }

  const invalidMatchIds: string[] = [];
  const validMatches: MatchRow[] = [];

  for (const match of groupMatches) {
    if (match.stage !== 'group') {
      continue;
    }

    if (match.status === 'scheduled' || match.status === 'ongoing') {
      continue;
    }

    if (!match.team_a_id || !match.team_b_id || match.team_a_id === match.team_b_id) {
      invalidMatchIds.push(match.id);
      continue;
    }

    const statsA = statsMap.get(match.team_a_id);
    const statsB = statsMap.get(match.team_b_id);
    if (!statsA || !statsB) {
      continue;
    }

    const hasScoreA = match.score_a !== null;
    const hasScoreB = match.score_b !== null;
    const scoreAValid = !hasScoreA || isValidNonNegativeInt(match.score_a);
    const scoreBValid = !hasScoreB || isValidNonNegativeInt(match.score_b);

    if (!scoreAValid || !scoreBValid) {
      invalidMatchIds.push(match.id);
      continue;
    }

    if (match.status === 'completed') {
      if (!isValidNonNegativeInt(match.score_a) || !isValidNonNegativeInt(match.score_b)) {
        invalidMatchIds.push(match.id);
        continue;
      }

      statsA.played += 1;
      statsB.played += 1;
      statsA.gamesWon += match.score_a;
      statsA.gamesLost += match.score_b;
      statsB.gamesWon += match.score_b;
      statsB.gamesLost += match.score_a;

      const winnerId = resolveGroupMatchWinnerId(match);
      if (winnerId === match.team_a_id) {
        statsA.wins += 1;
        statsB.losses += 1;
      } else if (winnerId === match.team_b_id) {
        statsB.wins += 1;
        statsA.losses += 1;
      }

      validMatches.push(match);
      continue;
    }

    if (match.status === 'walkover') {
      const winnerId = resolveGroupMatchWinnerId(match);
      if (!winnerId) {
        invalidMatchIds.push(match.id);
        continue;
      }

      statsA.played += 1;
      statsB.played += 1;

      if (isValidNonNegativeInt(match.score_a) && isValidNonNegativeInt(match.score_b)) {
        statsA.gamesWon += match.score_a;
        statsA.gamesLost += match.score_b;
        statsB.gamesWon += match.score_b;
        statsB.gamesLost += match.score_a;
      }

      if (winnerId === match.team_a_id) {
        statsA.wins += 1;
        statsB.losses += 1;
      } else {
        statsB.wins += 1;
        statsA.losses += 1;
      }

      validMatches.push(match);
    }
  }

  // Apply hybrid manual override fields on top of auto-calculated stats
  const manualRankTeams: MutableTeamStats[] = [];
  const autoRankTeams: MutableTeamStats[] = [];

  for (const stats of statsMap.values()) {
    const { team } = stats;
    stats.gameDiff = stats.gamesWon - stats.gamesLost;
    stats.gamePercentage = computeGamePercentage(stats.gamesWon, stats.gamesLost);

    const hasManualWins = isValidNonNegativeInt(team.manual_wins);
    const hasManualLosses = isValidNonNegativeInt(team.manual_losses);
    const hasManualGameDiff = isValidFiniteInt(team.manual_game_diff);
    const hasManualRank = isValidNonNegativeInt(team.manual_rank) && team.manual_rank >= 1;

    if (hasManualWins) {
      stats.wins = team.manual_wins as number;
    }
    if (hasManualLosses) {
      stats.losses = team.manual_losses as number;
    }
    if (hasManualWins || hasManualLosses) {
      stats.played = stats.wins + stats.losses;
    }
    if (hasManualGameDiff) {
      stats.gameDiff = team.manual_game_diff as number;
    }

    stats.isManualOverride = hasManualWins || hasManualLosses || hasManualGameDiff || hasManualRank;

    if (hasManualRank) {
      stats.manualRank = team.manual_rank as number;
      manualRankTeams.push(stats);
    } else {
      autoRankTeams.push(stats);
    }
  }

  const hasActivity = Array.from(statsMap.values()).some(
    (stats) => stats.played > 0 || stats.isManualOverride,
  );

  if (!hasActivity) {
    const orderedInitial = Array.from(statsMap.values()).sort(compareStableIdentity);
    const initialEntries: PoolStandingEntry[] = orderedInitial.map((stats, idx) => ({
      teamId: stats.team.id,
      poolId: stats.team.pool_id,
      displayName: stats.team.display_name,
      player1Name: stats.team.player_1_name,
      player2Name: stats.team.player_2_name,
      slotNumber: stats.team.slot_number,
      played: 0,
      wins: 0,
      losses: 0,
      gamesWon: 0,
      gamesLost: 0,
      gameDiff: 0,
      gamePercentage: 0,
      rank: idx + 1,
      isManualOverride: false,
      overrideNote: stats.team.override_note,
      tieBreakerUsed: 'wins',
      needsRefereeDecision: false,
    }));

    return {
      poolId,
      entries: initialEntries,
      hasActivity: false,
      hasUnresolvedTie: false,
      invalidMatchIds,
    };
  }

  const autoSorted = sortAutoStats(autoRankTeams, validMatches);
  const totalCount = teams.length;
  const slots: Array<RankedCandidate | null> = Array.from({ length: totalCount }, () => null);

  // Place manually ranked teams into their target slots without dropping or colliding silently
  const manualGroups = new Map<number, MutableTeamStats[]>();
  for (const item of manualRankTeams) {
    const clampedRank = Math.min(Math.max(item.manualRank ?? 1, 1), totalCount);
    const bucket = manualGroups.get(clampedRank) ?? [];
    bucket.push(item);
    manualGroups.set(clampedRank, bucket);
  }

  const sortedManualRanks = [...manualGroups.keys()].sort((a, b) => a - b);

  for (const targetRank of sortedManualRanks) {
    const group = manualGroups.get(targetRank) ?? [];
    const hasDuplicateManualRank = group.length > 1;
    const orderedGroup = sortAutoStats(group, validMatches);

    for (const candidate of orderedGroup) {
      const placedCandidate: RankedCandidate = {
        stats: candidate.stats,
        tieBreakerUsed: 'manual_rank',
        needsRefereeDecision: hasDuplicateManualRank || candidate.needsRefereeDecision,
      };

      const preferredIndex = targetRank - 1;
      let targetIndex = -1;

      for (let idx = preferredIndex; idx < totalCount; idx += 1) {
        if (slots[idx] === null) {
          targetIndex = idx;
          break;
        }
      }

      if (targetIndex === -1) {
        for (let idx = preferredIndex - 1; idx >= 0; idx -= 1) {
          if (slots[idx] === null) {
            targetIndex = idx;
            break;
          }
        }
      }

      if (targetIndex !== -1) {
        slots[targetIndex] = placedCandidate;
      }
    }
  }

  // Fill remaining slots with auto-ranked teams in exact order
  let autoCursor = 0;
  for (let idx = 0; idx < totalCount; idx += 1) {
    if (slots[idx] === null) {
      const nextAuto = autoSorted[autoCursor];
      if (nextAuto) {
        slots[idx] = nextAuto;
        autoCursor += 1;
      }
    }
  }

  const entries: PoolStandingEntry[] = [];
  for (let idx = 0; idx < slots.length; idx += 1) {
    const placed = slots[idx];
    if (!placed) {
      continue;
    }

    const { stats, tieBreakerUsed, needsRefereeDecision } = placed;
    entries.push({
      teamId: stats.team.id,
      poolId: stats.team.pool_id,
      displayName: stats.team.display_name,
      player1Name: stats.team.player_1_name,
      player2Name: stats.team.player_2_name,
      slotNumber: stats.team.slot_number,
      played: stats.played,
      wins: stats.wins,
      losses: stats.losses,
      gamesWon: stats.gamesWon,
      gamesLost: stats.gamesLost,
      gameDiff: stats.gameDiff,
      gamePercentage: stats.gamePercentage,
      rank: idx + 1,
      isManualOverride: stats.isManualOverride,
      overrideNote: stats.team.override_note,
      tieBreakerUsed,
      needsRefereeDecision,
    });
  }

  return {
    poolId,
    entries,
    hasActivity: true,
    hasUnresolvedTie: entries.some((entry) => entry.needsRefereeDecision),
    invalidMatchIds,
  };
}

export function poolHasStandingActivity(pool: PoolWithStandings): boolean {
  if (typeof pool.hasActivity === 'boolean') {
    return pool.hasActivity;
  }
  return pool.standings.some((entry) => entry.played > 0 || entry.isManualOverride);
}

const POOL_CODE_COLLATOR = new Intl.Collator('en', {
  numeric: true,
  sensitivity: 'base',
});

export function comparePoolsByCode(
  a: Pick<PoolRow, 'code' | 'id'>,
  b: Pick<PoolRow, 'code' | 'id'>,
): number {
  const codeCmp = POOL_CODE_COLLATOR.compare(a.code.trim(), b.code.trim());
  if (codeCmp !== 0) {
    return codeCmp;
  }
  return a.id.localeCompare(b.id);
}

export function computeAllPoolStandings(
  pools: readonly PoolRow[],
  teams: readonly TeamRow[],
  groupMatches: readonly MatchRow[],
): PoolWithStandings[] {
  const sortedPools = [...pools].sort(comparePoolsByCode);

  return sortedPools.map((pool) => {
    const poolTeams = teams.filter((team) => team.pool_id === pool.id);
    const poolMatches = groupMatches.filter(
      (match) => match.stage === 'group' && match.pool_id === pool.id,
    );
    const result = computePoolStandings(poolTeams, poolMatches);

    return {
      pool,
      standings: result.entries,
      hasActivity: result.hasActivity,
      hasUnresolvedTie: result.hasUnresolvedTie,
      winner: result.hasActivity ? (result.entries[0] ?? null) : null,
      runnerUp: result.hasActivity ? (result.entries[1] ?? null) : null,
    };
  });
}
