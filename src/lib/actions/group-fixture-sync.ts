import { parseRulesConfig } from '@/lib/public-helpers';
import {
  MATCH_COLUMNS,
  POOL_COLUMNS,
  TEAM_COLUMNS,
  type AppSupabaseClient,
} from '@/lib/queries/tournament-shared';
import type { MatchRow } from '@/lib/supabase/types';
import { computeMissingGroupFixtures, generateRoundRobinFixtures } from '@/lib/tournament-engine';

export type SyncPoolFixturesMode = 'generate' | 'sync_if_exists';

export type SyncPoolFixturesOutcome =
  | {
      ok: true;
      addedCount: number;
      totalCount: number;
      regenerated: boolean;
    }
  | {
      ok: false;
      reason: 'not_found' | 'need_two_teams' | 'db_error';
      stage: string;
      error?: unknown;
    };

export function hasGroupMatchActivity(
  match: Pick<MatchRow, 'status' | 'score_a' | 'score_b'>,
): boolean {
  return match.status !== 'scheduled' || match.score_a !== null || match.score_b !== null;
}

/**
 * Generates or incrementally syncs round-robin group fixtures for a pool:
 * - In `sync_if_exists` mode, skips pools that have 0 existing group fixtures so initial roster setup is untouched.
 * - Case A (zero activity on existing fixtures): replaces with a fresh balanced rotation (e.g., 4->5 team bye order).
 * - Case B (1+ fixtures started/scored/completed): strictly preserves all existing rows and appends ONLY missing pairings.
 */
export async function syncPoolGroupFixtures({
  supabase,
  tournamentId,
  poolId,
  mode,
}: {
  supabase: AppSupabaseClient;
  tournamentId: string;
  poolId: string;
  mode: SyncPoolFixturesMode;
}): Promise<SyncPoolFixturesOutcome> {
  const [tournamentRes, poolRes, teamsRes, matchesRes] = await Promise.all([
    supabase.from('tournaments').select('id, rules_config').eq('id', tournamentId).maybeSingle(),
    supabase
      .from('pools')
      .select(POOL_COLUMNS)
      .eq('id', poolId)
      .eq('tournament_id', tournamentId)
      .maybeSingle(),
    supabase.from('teams').select(TEAM_COLUMNS).eq('pool_id', poolId),
    supabase.from('matches').select(MATCH_COLUMNS).eq('tournament_id', tournamentId),
  ]);

  if (tournamentRes.error) {
    return {
      ok: false,
      reason: 'db_error',
      stage: 'fetch_tournament',
      error: tournamentRes.error,
    };
  }
  if (poolRes.error) {
    return { ok: false, reason: 'db_error', stage: 'fetch_pool', error: poolRes.error };
  }
  if (teamsRes.error) {
    return { ok: false, reason: 'db_error', stage: 'fetch_teams', error: teamsRes.error };
  }
  if (matchesRes.error) {
    return {
      ok: false,
      reason: 'db_error',
      stage: 'fetch_existing_matches',
      error: matchesRes.error,
    };
  }

  const tournament = tournamentRes.data;
  const pool = poolRes.data;
  if (!tournament || !pool) {
    return { ok: false, reason: 'not_found', stage: 'fetch_entities' };
  }

  const teams = teamsRes.data ?? [];
  const allMatches = matchesRes.data ?? [];
  const poolExisting = allMatches.filter(
    (match) => match.stage === 'group' && match.pool_id === poolId,
  );

  if (teams.length < 2) {
    if (mode === 'sync_if_exists') {
      return { ok: true, addedCount: 0, totalCount: poolExisting.length, regenerated: false };
    }
    return { ok: false, reason: 'need_two_teams', stage: 'validate_teams' };
  }

  if (mode === 'sync_if_exists' && poolExisting.length === 0) {
    return { ok: true, addedCount: 0, totalCount: 0, regenerated: false };
  }

  const groupRaceTo = parseRulesConfig(tournament.rules_config).group_race_to;
  const missingFixtures = computeMissingGroupFixtures({
    tournamentId,
    pool,
    teams,
    existingMatches: allMatches,
    raceTo: groupRaceTo,
  });

  if (missingFixtures.length === 0) {
    return { ok: true, addedCount: 0, totalCount: poolExisting.length, regenerated: false };
  }

  const hasActivity = poolExisting.some(hasGroupMatchActivity);

  if (!hasActivity) {
    if (poolExisting.length > 0) {
      const { error: deleteError } = await supabase
        .from('matches')
        .delete()
        .eq('tournament_id', tournamentId)
        .eq('pool_id', poolId)
        .eq('stage', 'group');

      if (deleteError) {
        return {
          ok: false,
          reason: 'db_error',
          stage: 'delete_unplayed_pool_matches',
          error: deleteError,
        };
      }
    }

    const nonPoolMatches = allMatches.filter(
      (match) => !(match.stage === 'group' && match.pool_id === poolId),
    );
    const freshPlan = generateRoundRobinFixtures({
      tournamentId,
      pool,
      teams,
      existingMatches: nonPoolMatches,
      raceTo: groupRaceTo,
    });

    if (freshPlan.toInsert.length > 0) {
      const { error: insertError } = await supabase.from('matches').insert(freshPlan.toInsert);
      if (insertError) {
        return { ok: false, reason: 'db_error', stage: 'insert_fresh', error: insertError };
      }
    }

    return {
      ok: true,
      addedCount: missingFixtures.length,
      totalCount: freshPlan.toInsert.length,
      regenerated: poolExisting.length > 0,
    };
  }

  const { error: appendError } = await supabase.from('matches').insert(missingFixtures);
  if (appendError) {
    return { ok: false, reason: 'db_error', stage: 'insert_missing', error: appendError };
  }

  return {
    ok: true,
    addedCount: missingFixtures.length,
    totalCount: poolExisting.length + missingFixtures.length,
    regenerated: false,
  };
}
