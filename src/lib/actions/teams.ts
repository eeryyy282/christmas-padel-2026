'use server';

import { revalidatePath } from 'next/cache';
import { id as copy } from '@/i18n/id';
import { MATCH_COLUMNS, TEAM_COLUMNS } from '@/lib/queries/tournament-shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { MatchRow, TeamRow } from '@/lib/supabase/types';
import {
  deleteTeamActionSchema,
  updateTeamManualStandingsSchema,
  upsertTeamSchema,
} from '@/lib/validators';
import { runAutoSyncQualifiersToBracket } from './bracket-sync';
import { hasGroupMatchActivity, syncPoolGroupFixtures } from './group-fixture-sync';
import { logAdminActionError, verifyAdminOrFailure, zodErrorToActionFailure } from './helpers';
import { isKnockoutStage } from './knockout-cascade';
import type { ActionResult } from './types';

export type UpsertTeamResult = TeamRow & {
  scheduleSyncedCount: number;
};

const MAX_POOL_SLOT = 8;

function revalidateTournamentViews(): void {
  revalidatePath('/');
  revalidatePath('/admin');
}

function resolveDisplayName(displayName: string, player1: string, player2: string): string {
  if (displayName.length > 0) {
    return displayName;
  }
  return [player1, player2].filter((name) => name.length > 0).join(' / ');
}

function pickFreeSlot(takenSlots: ReadonlySet<number>): number | null {
  for (let slot = 1; slot <= MAX_POOL_SLOT; slot += 1) {
    if (!takenSlots.has(slot)) {
      return slot;
    }
  }
  return null;
}

export async function upsertTeamAction(input: unknown): Promise<ActionResult<UpsertTeamResult>> {
  const authCheck = await verifyAdminOrFailure('upsertTeamAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = upsertTeamSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const data = parsed.data;
  const userId = authCheck.admin.userId;
  const poolId = data.pool_id ?? null;

  try {
    const supabase = await createServerSupabaseClient();

    let previousPoolId: string | null = null;
    const staleOldPoolMatchIds: string[] = [];

    if (data.id) {
      const { data: existingTeam, error: existingError } = await supabase
        .from('teams')
        .select('id, tournament_id, pool_id')
        .eq('id', data.id)
        .maybeSingle();

      if (existingError) {
        logAdminActionError('upsertTeamAction', 'fetch_existing_team', userId, existingError, {
          teamId: data.id,
        });
        return { ok: false, error: copy.errors.generic };
      }
      if (!existingTeam) {
        return { ok: false, error: copy.errors.notFound };
      }

      previousPoolId = existingTeam.pool_id;

      if (previousPoolId !== null && previousPoolId !== poolId) {
        const { data: oldPoolMatches, error: oldMatchesError } = await supabase
          .from('matches')
          .select(MATCH_COLUMNS)
          .eq('tournament_id', existingTeam.tournament_id)
          .eq('pool_id', previousPoolId)
          .eq('stage', 'group');

        if (oldMatchesError) {
          logAdminActionError(
            'upsertTeamAction',
            'fetch_old_pool_matches',
            userId,
            oldMatchesError,
            { teamId: data.id, previousPoolId },
          );
          return { ok: false, error: copy.errors.generic };
        }

        const teamOldMatches = (oldPoolMatches ?? []).filter((match) =>
          referencesTeam(match, data.id!),
        );
        if (teamOldMatches.some(hasGroupMatchActivity)) {
          return { ok: false, error: copy.admin.actionErrors.cannotMoveScoredTeam };
        }
        staleOldPoolMatchIds.push(...teamOldMatches.map((match) => match.id));
      }
    }

    let resolvedSlot: number | null = data.slot_number ?? null;

    if (poolId) {
      const { data: poolTeams, error: poolTeamsError } = await supabase
        .from('teams')
        .select('id, slot_number')
        .eq('pool_id', poolId);

      if (poolTeamsError) {
        logAdminActionError('upsertTeamAction', 'fetch_pool_teams', userId, poolTeamsError, {
          poolId,
        });
        return { ok: false, error: copy.errors.generic };
      }

      const otherTeams = (poolTeams ?? []).filter((team) => team.id !== data.id);
      const takenSlots = new Set<number>(
        otherTeams
          .map((team) => team.slot_number)
          .filter((slot): slot is number => typeof slot === 'number'),
      );

      if (resolvedSlot !== null && takenSlots.has(resolvedSlot)) {
        return {
          ok: false,
          error: copy.admin.actionErrors.slotTaken,
          fieldErrors: { slot_number: copy.admin.actionErrors.slotTaken },
        };
      }

      if (resolvedSlot === null) {
        resolvedSlot = pickFreeSlot(takenSlots);
      }
    } else {
      resolvedSlot = null;
    }

    const payload = {
      pool_id: poolId,
      display_name: resolveDisplayName(data.display_name, data.player_1_name, data.player_2_name),
      player_1_name: data.player_1_name,
      player_2_name: data.player_2_name,
      slot_number: resolvedSlot,
      updated_at: new Date().toISOString(),
    };

    let savedTeam: TeamRow;
    const isNewTeam = !data.id;

    if (data.id) {
      const { data: updated, error: updateError } = await supabase
        .from('teams')
        .update(payload)
        .eq('id', data.id)
        .select(TEAM_COLUMNS)
        .maybeSingle();

      if (updateError) {
        logAdminActionError('upsertTeamAction', 'update', userId, updateError, {
          teamId: data.id,
        });
        return { ok: false, error: copy.errors.generic };
      }
      if (!updated) {
        return { ok: false, error: copy.errors.notFound };
      }

      for (const staleMatchId of staleOldPoolMatchIds) {
        const { error: deleteStaleError } = await supabase
          .from('matches')
          .delete()
          .eq('id', staleMatchId);

        if (deleteStaleError) {
          logAdminActionError(
            'upsertTeamAction',
            'delete_stale_old_pool_match',
            userId,
            deleteStaleError,
            { teamId: data.id, staleMatchId },
          );
        }
      }

      savedTeam = updated;
    } else {
      const { data: inserted, error: insertError } = await supabase
        .from('teams')
        .insert({ tournament_id: data.tournament_id, ...payload })
        .select(TEAM_COLUMNS)
        .single();

      if (insertError || !inserted) {
        logAdminActionError('upsertTeamAction', 'insert', userId, insertError, {
          tournamentId: data.tournament_id,
        });
        return { ok: false, error: copy.errors.generic };
      }

      savedTeam = inserted;
    }

    let scheduleSyncedCount = 0;
    if (poolId !== null && (isNewTeam || previousPoolId !== poolId)) {
      const syncOutcome = await syncPoolGroupFixtures({
        supabase,
        tournamentId: savedTeam.tournament_id,
        poolId,
        mode: 'sync_if_exists',
      });
      if (syncOutcome.ok) {
        scheduleSyncedCount = syncOutcome.addedCount;
      } else {
        logAdminActionError(
          'upsertTeamAction',
          `sync_pool_fixtures_${syncOutcome.stage}`,
          userId,
          syncOutcome.error ?? syncOutcome.reason,
          { teamId: savedTeam.id, poolId },
        );
      }
    }

    revalidateTournamentViews();
    return { ok: true, data: { ...savedTeam, scheduleSyncedCount } };
  } catch (error: unknown) {
    logAdminActionError('upsertTeamAction', 'unexpected', userId, error);
    return { ok: false, error: copy.errors.generic };
  }
}

export async function updateTeamManualStandingsAction(
  input: unknown,
): Promise<ActionResult<TeamRow>> {
  const authCheck = await verifyAdminOrFailure('updateTeamManualStandingsAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = updateTeamManualStandingsSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const data = parsed.data;
  const userId = authCheck.admin.userId;

  try {
    const supabase = await createServerSupabaseClient();
    const note = data.override_note?.trim() ? data.override_note.trim() : null;

    const { data: updated, error: updateError } = await supabase
      .from('teams')
      .update({
        manual_wins: data.manual_wins,
        manual_losses: data.manual_losses,
        manual_game_diff: data.manual_game_diff,
        manual_rank: data.manual_rank,
        override_note: note,
        updated_at: new Date().toISOString(),
      })
      .eq('id', data.id)
      .select(TEAM_COLUMNS)
      .maybeSingle();

    if (updateError) {
      logAdminActionError('updateTeamManualStandingsAction', 'update', userId, updateError, {
        teamId: data.id,
      });
      return { ok: false, error: copy.errors.generic };
    }
    if (!updated) {
      return { ok: false, error: copy.errors.notFound };
    }

    const syncOutcome = await runAutoSyncQualifiersToBracket({
      supabase,
      tournamentId: updated.tournament_id,
      overwriteLocked: false,
    });
    if (!syncOutcome.ok) {
      logAdminActionError(
        'updateTeamManualStandingsAction',
        `auto_sync_${syncOutcome.stage}`,
        userId,
        syncOutcome.error,
        { teamId: data.id, tournamentId: updated.tournament_id, matchId: syncOutcome.matchId },
      );
    }

    revalidateTournamentViews();
    return { ok: true, data: updated };
  } catch (error: unknown) {
    logAdminActionError('updateTeamManualStandingsAction', 'unexpected', userId, error, {
      teamId: data.id,
    });
    return { ok: false, error: copy.errors.generic };
  }
}

function referencesTeam(match: MatchRow, teamId: string): boolean {
  return (
    match.team_a_id === teamId || match.team_b_id === teamId || match.winner_team_id === teamId
  );
}

export async function deleteTeamAction(
  input: unknown,
): Promise<ActionResult<{ deletedId: string; resetMatchCount: number }>> {
  const authCheck = await verifyAdminOrFailure('deleteTeamAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = deleteTeamActionSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const { teamId, force } = parsed.data;
  const userId = authCheck.admin.userId;

  try {
    const supabase = await createServerSupabaseClient();

    const { data: team, error: teamError } = await supabase
      .from('teams')
      .select('id, tournament_id, pool_id')
      .eq('id', teamId)
      .maybeSingle();

    if (teamError) {
      logAdminActionError('deleteTeamAction', 'fetch_team', userId, teamError, { teamId });
      return { ok: false, error: copy.errors.generic };
    }
    if (!team) {
      return { ok: false, error: copy.errors.notFound };
    }

    const { data: tournamentMatches, error: matchesError } = await supabase
      .from('matches')
      .select(MATCH_COLUMNS)
      .eq('tournament_id', team.tournament_id);

    if (matchesError) {
      logAdminActionError('deleteTeamAction', 'fetch_matches', userId, matchesError, { teamId });
      return { ok: false, error: copy.errors.generic };
    }

    const referencingMatches = (tournamentMatches ?? []).filter((match) =>
      referencesTeam(match, teamId),
    );
    const hasResults = referencingMatches.some(
      (match) => match.status === 'completed' || match.status === 'walkover',
    );

    if (hasResults && !force) {
      return {
        ok: false,
        requiresConfirmation: true,
        error: copy.admin.actionErrors.teamHasCompletedMatches,
      };
    }

    for (const match of referencingMatches) {
      const isSideA = match.team_a_id === teamId;
      const isSideB = match.team_b_id === teamId;
      const clearsGroupPlaceholder = !isKnockoutStage(match.stage);

      const { error: resetError } = await supabase
        .from('matches')
        .update({
          team_a_id: isSideA ? null : match.team_a_id,
          team_b_id: isSideB ? null : match.team_b_id,
          team_a_placeholder: isSideA && clearsGroupPlaceholder ? null : match.team_a_placeholder,
          team_b_placeholder: isSideB && clearsGroupPlaceholder ? null : match.team_b_placeholder,
          score_a: null,
          score_b: null,
          winner_team_id: null,
          status: 'scheduled',
          updated_at: new Date().toISOString(),
        })
        .eq('id', match.id);

      if (resetError) {
        logAdminActionError('deleteTeamAction', 'reset_match', userId, resetError, {
          teamId,
          matchId: match.id,
        });
        return { ok: false, error: copy.errors.generic };
      }
    }

    const { error: deleteError } = await supabase.from('teams').delete().eq('id', teamId);

    if (deleteError) {
      logAdminActionError('deleteTeamAction', 'delete', userId, deleteError, { teamId });
      return { ok: false, error: copy.errors.generic };
    }

    if (team.pool_id !== null) {
      const syncOutcome = await runAutoSyncQualifiersToBracket({
        supabase,
        tournamentId: team.tournament_id,
        overwriteLocked: false,
      });
      if (!syncOutcome.ok) {
        logAdminActionError(
          'deleteTeamAction',
          `auto_sync_${syncOutcome.stage}`,
          userId,
          syncOutcome.error,
          { teamId, tournamentId: team.tournament_id, matchId: syncOutcome.matchId },
        );
      }
    }

    revalidateTournamentViews();
    return {
      ok: true,
      data: { deletedId: teamId, resetMatchCount: referencingMatches.length },
    };
  } catch (error: unknown) {
    logAdminActionError('deleteTeamAction', 'unexpected', userId, error, { teamId });
    return { ok: false, error: copy.errors.generic };
  }
}
