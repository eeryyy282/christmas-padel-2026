import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  loadTournamentRelations,
  TOURNAMENT_COLUMNS,
  type TournamentSnapshotResult,
} from './tournament-shared';

export {
  fetchTournamentSnapshotClient,
  MATCH_COLUMNS,
  POOL_COLUMNS,
  RUNDOWN_COLUMNS,
  TEAM_COLUMNS,
  TOURNAMENT_COLUMNS,
  type TournamentSnapshot,
  type TournamentSnapshotResult,
} from './tournament-shared';

export async function getActiveTournamentSnapshot(): Promise<TournamentSnapshotResult> {
  try {
    const supabase = await createServerSupabaseClient();

    const { data: tournament, error: tournamentError } = await supabase
      .from('tournaments')
      .select(TOURNAMENT_COLUMNS)
      .eq('is_active', true)
      .order('event_date', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (tournamentError) {
      console.error('[PUBLIC_SNAPSHOT_ERROR]', {
        stage: 'fetch_active_tournament',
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
    const message = error instanceof Error ? error.message : String(error);
    console.error('[PUBLIC_SNAPSHOT_ERROR]', {
      stage: 'server_unexpected',
      detail: message,
    });
    return {
      ok: false,
      snapshot: null,
      errorCode: message.includes('SUPABASE_SERVER_ENV_ERROR') ? 'ENV_MISSING' : 'FETCH_FAILED',
    };
  }
}
