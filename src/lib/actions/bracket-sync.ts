import {
  MATCH_COLUMNS,
  POOL_COLUMNS,
  TEAM_COLUMNS,
  type AppSupabaseClient,
} from '@/lib/queries/tournament-shared';
import type { MatchRow } from '@/lib/supabase/types';
import {
  computeAllPoolStandings,
  poolHasStandingActivity,
  seedDirectEightTeamBracket,
  type KnockoutMatchCode,
  type QuarterFinalMatchCode,
} from '@/lib/tournament-engine';
import {
  getMatchOutcome,
  isKnockoutCode,
  isKnockoutStage,
  planKnockoutCascade,
  type MatchPatch,
} from './knockout-cascade';

const QUARTER_FINAL_CODES: readonly QuarterFinalMatchCode[] = ['QF-1', 'QF-2', 'QF-3', 'QF-4'];
const REQUIRED_POOL_CODES: readonly string[] = ['A', 'B', 'C', 'D'];

export interface SyncQualifiersResult {
  updatedCodes: string[];
  skippedLockedCodes: string[];
  pendingPoolCodes: string[];
}

export type AutoSyncOutcome =
  | { ok: true; data: SyncQualifiersResult }
  | { ok: false; stage: string; error: unknown; matchId?: string };

function hasRecordedKnockoutResult(
  row: Pick<MatchRow, 'status' | 'score_a' | 'score_b' | 'winner_team_id'>,
): boolean {
  return (
    row.status === 'completed' ||
    row.status === 'walkover' ||
    row.score_a !== null ||
    row.score_b !== null ||
    row.winner_team_id !== null
  );
}

/**
 * Recomputes official 4-Pool standings and syncs Pool A-D Winners & Runner-Ups into QF-1..QF-4.
 * In automatic mode (overwriteLocked = false), strictly skips manually locked QF matches and QF
 * matches with recorded results/scores, while clearing unlocked unplayed QF slots back to null
 * whenever a pool returns to zero activity.
 */
export async function runAutoSyncQualifiersToBracket({
  supabase,
  tournamentId,
  overwriteLocked = false,
}: {
  supabase: AppSupabaseClient;
  tournamentId: string;
  overwriteLocked?: boolean;
}): Promise<AutoSyncOutcome> {
  const [poolsRes, teamsRes, matchesRes] = await Promise.all([
    supabase.from('pools').select(POOL_COLUMNS).eq('tournament_id', tournamentId),
    supabase.from('teams').select(TEAM_COLUMNS).eq('tournament_id', tournamentId),
    supabase.from('matches').select(MATCH_COLUMNS).eq('tournament_id', tournamentId),
  ]);

  if (poolsRes.error || teamsRes.error || matchesRes.error) {
    return {
      ok: false,
      stage: 'fetch_relations',
      error: poolsRes.error ?? teamsRes.error ?? matchesRes.error,
    };
  }

  const pools = poolsRes.data ?? [];
  const teams = teamsRes.data ?? [];
  const matches = matchesRes.data ?? [];

  const standings = computeAllPoolStandings(
    pools,
    teams,
    matches.filter((match) => match.stage === 'group'),
  );
  const seeds = seedDirectEightTeamBracket(standings);

  const pendingPoolCodes = REQUIRED_POOL_CODES.filter((code) => {
    const entry = standings.find((item) => item.pool.code.trim().toUpperCase() === code);
    return !entry || !poolHasStandingActivity(entry) || !entry.winner || !entry.runnerUp;
  });

  const rows = new Map<KnockoutMatchCode, MatchRow>();
  for (const match of matches) {
    if (isKnockoutStage(match.stage) && isKnockoutCode(match.match_code)) {
      rows.set(match.match_code, match);
    }
  }

  const mergedPatches = new Map<string, MatchPatch>();
  const updatedCodes: string[] = [];
  const skippedLockedCodes: string[] = [];

  for (const code of QUARTER_FINAL_CODES) {
    const row = rows.get(code);
    if (!row) {
      continue;
    }

    const seed = seeds[code];
    const isLocked = row.is_manual_override;
    const hasResult = hasRecordedKnockoutResult(row);

    if ((isLocked || hasResult) && !overwriteLocked) {
      skippedLockedCodes.push(code);
      continue;
    }

    const nextTeamA = seed.teamAId;
    const nextTeamB = seed.teamBId;
    const slotsChanged = nextTeamA !== row.team_a_id || nextTeamB !== row.team_b_id;

    if (!slotsChanged && !(overwriteLocked && isLocked)) {
      continue;
    }

    const patch: MatchPatch = { team_a_id: nextTeamA, team_b_id: nextTeamB };
    if (hasResult && slotsChanged) {
      patch.score_a = null;
      patch.score_b = null;
      patch.winner_team_id = null;
      patch.status = 'scheduled';
    }
    if (isLocked) {
      patch.is_manual_override = false;
      patch.override_reason = null;
    }

    const nextRow: MatchRow = { ...row, ...patch };
    const plan = planKnockoutCascade(code, new Map(rows).set(code, nextRow), getMatchOutcome(row));

    rows.set(code, nextRow);
    mergedPatches.set(row.id, { ...mergedPatches.get(row.id), ...patch });
    updatedCodes.push(code);

    for (const [downstreamCode, downstreamPatch] of plan.patches) {
      const target = rows.get(downstreamCode);
      if (!target) {
        continue;
      }
      rows.set(downstreamCode, { ...target, ...downstreamPatch });
      mergedPatches.set(target.id, { ...mergedPatches.get(target.id), ...downstreamPatch });
    }
  }

  for (const [matchId, patch] of mergedPatches) {
    const { error: persistError } = await supabase
      .from('matches')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', matchId);

    if (persistError) {
      return { ok: false, stage: 'persist_slot', error: persistError, matchId };
    }
  }

  return { ok: true, data: { updatedCodes, skippedLockedCodes, pendingPoolCodes } };
}
