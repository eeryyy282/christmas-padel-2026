import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import type {
  MatchRow,
  PoolRow,
  RundownItemRow,
  TeamRow,
  TournamentRow,
} from '@/lib/supabase/types';
import { comparePoolsByCode } from '@/lib/tournament-engine';

export type AppSupabaseClient = ReturnType<typeof createBrowserSupabaseClient>;

export const TOURNAMENT_COLUMNS =
  'id, slug, title, venue, event_date, time_range_label, format_label, court_count, rules_config, is_active, created_at, updated_at' as const;

export const RUNDOWN_COLUMNS =
  'id, tournament_id, sort_order, start_time, end_time, duration_minutes, title, details, area_court, pic, status, notes, updated_at' as const;

export const POOL_COLUMNS = 'id, tournament_id, code, name, sort_order' as const;

export const TEAM_COLUMNS =
  'id, tournament_id, pool_id, display_name, player_1_name, player_2_name, slot_number, manual_wins, manual_losses, manual_game_diff, manual_rank, override_note, created_at, updated_at' as const;

export const MATCH_COLUMNS =
  'id, tournament_id, stage, pool_id, match_code, label, court_name, race_to, team_a_id, team_b_id, team_a_placeholder, team_b_placeholder, score_a, score_b, winner_team_id, status, is_manual_override, override_reason, sort_order, updated_at' as const;

export interface TournamentSnapshot {
  tournament: TournamentRow;
  rundownItems: RundownItemRow[];
  pools: PoolRow[];
  teams: TeamRow[];
  matches: MatchRow[];
  fetchedAt: string;
}

export interface TournamentSnapshotResult {
  ok: boolean;
  snapshot: TournamentSnapshot | null;
  errorCode?: 'FETCH_FAILED' | 'ENV_MISSING';
}

export async function loadTournamentRelations(
  supabase: AppSupabaseClient,
  tournament: TournamentRow,
): Promise<TournamentSnapshotResult> {
  const [rundownRes, poolsRes, teamsRes, matchesRes] = await Promise.all([
    supabase
      .from('rundown_items')
      .select(RUNDOWN_COLUMNS)
      .eq('tournament_id', tournament.id)
      .order('start_time', { ascending: true })
      .order('end_time', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('pools')
      .select(POOL_COLUMNS)
      .eq('tournament_id', tournament.id)
      .order('sort_order', { ascending: true })
      .order('code', { ascending: true }),
    supabase
      .from('teams')
      .select(TEAM_COLUMNS)
      .eq('tournament_id', tournament.id)
      .order('slot_number', { ascending: true }),
    supabase
      .from('matches')
      .select(MATCH_COLUMNS)
      .eq('tournament_id', tournament.id)
      .order('sort_order', { ascending: true }),
  ]);

  const relationErrors = [
    { table: 'rundown_items', error: rundownRes.error },
    { table: 'pools', error: poolsRes.error },
    { table: 'teams', error: teamsRes.error },
    { table: 'matches', error: matchesRes.error },
  ].filter((entry) => entry.error !== null);

  if (relationErrors.length > 0) {
    console.error('[PUBLIC_SNAPSHOT_ERROR]', {
      stage: 'fetch_relations',
      tournamentId: tournament.id,
      errors: relationErrors.map((entry) => ({
        table: entry.table,
        code: entry.error?.code,
        detail: entry.error?.message,
      })),
    });
    return { ok: false, snapshot: null, errorCode: 'FETCH_FAILED' };
  }

  return {
    ok: true,
    snapshot: {
      tournament,
      rundownItems: rundownRes.data ?? [],
      pools: [...(poolsRes.data ?? [])].sort(comparePoolsByCode),
      teams: teamsRes.data ?? [],
      matches: matchesRes.data ?? [],
      fetchedAt: new Date().toISOString(),
    },
  };
}

export async function fetchTournamentSnapshotClient(
  tournamentId: string,
): Promise<TournamentSnapshotResult> {
  try {
    const supabase = createBrowserSupabaseClient();
    const { data: tournament, error: tournamentError } = await supabase
      .from('tournaments')
      .select(TOURNAMENT_COLUMNS)
      .eq('id', tournamentId)
      .maybeSingle();

    if (tournamentError) {
      console.error('[PUBLIC_SNAPSHOT_ERROR]', {
        stage: 'client_fetch_tournament',
        tournamentId,
        code: tournamentError.code,
        detail: tournamentError.message,
      });
      return { ok: false, snapshot: null, errorCode: 'FETCH_FAILED' };
    }

    if (!tournament) {
      return { ok: true, snapshot: null };
    }

    return loadTournamentRelations(supabase, tournament);
  } catch (error: unknown) {
    console.error('[PUBLIC_SNAPSHOT_ERROR]', {
      stage: 'client_unexpected',
      tournamentId,
      detail: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, snapshot: null, errorCode: 'FETCH_FAILED' };
  }
}
