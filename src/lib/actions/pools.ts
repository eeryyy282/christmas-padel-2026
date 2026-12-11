'use server';

import { revalidatePath } from 'next/cache';
import { id as copy } from '@/i18n/id';
import { POOL_COLUMNS, type AppSupabaseClient } from '@/lib/queries/tournament-shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { PoolRow } from '@/lib/supabase/types';
import { comparePoolsByCode } from '@/lib/tournament-engine';
import { deletePoolActionSchema, upsertPoolSchema } from '@/lib/validators';
import { logAdminActionError, verifyAdminOrFailure, zodErrorToActionFailure } from './helpers';
import type { ActionResult } from './types';

const UNIQUE_VIOLATION_CODE = '23505';

function revalidateTournamentViews(): void {
  revalidatePath('/');
  revalidatePath('/admin');
}

async function reindexTournamentPoolSortOrders(
  supabase: AppSupabaseClient,
  tournamentId: string,
): Promise<{ ok: true; orderById: Map<string, number> } | { ok: false; error: unknown }> {
  const { data: siblings, error: fetchError } = await supabase
    .from('pools')
    .select('id, code, sort_order')
    .eq('tournament_id', tournamentId);

  if (fetchError) {
    return { ok: false, error: fetchError };
  }

  const sorted = [...(siblings ?? [])].sort(comparePoolsByCode);
  const orderById = new Map<string, number>();

  for (let index = 0; index < sorted.length; index += 1) {
    const pool = sorted[index];
    if (!pool) {
      continue;
    }
    const desiredOrder = index + 1;
    orderById.set(pool.id, desiredOrder);
    if (pool.sort_order !== desiredOrder) {
      const { error: updateError } = await supabase
        .from('pools')
        .update({ sort_order: desiredOrder })
        .eq('id', pool.id);
      if (updateError) {
        return { ok: false, error: updateError };
      }
    }
  }

  return { ok: true, orderById };
}

export async function upsertPoolAction(input: unknown): Promise<ActionResult<PoolRow>> {
  const authCheck = await verifyAdminOrFailure('upsertPoolAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = upsertPoolSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const data = parsed.data;
  const userId = authCheck.admin.userId;

  try {
    const supabase = await createServerSupabaseClient();

    if (data.id) {
      const { data: updated, error: updateError } = await supabase
        .from('pools')
        .update({ code: data.code, name: data.name })
        .eq('id', data.id)
        .select(POOL_COLUMNS)
        .maybeSingle();

      if (updateError) {
        logAdminActionError('upsertPoolAction', 'update', userId, updateError, {
          poolId: data.id,
        });
        if (updateError.code === UNIQUE_VIOLATION_CODE) {
          return {
            ok: false,
            error: copy.admin.actionErrors.poolCodeTaken,
            fieldErrors: { code: copy.admin.actionErrors.poolCodeTaken },
          };
        }
        return { ok: false, error: copy.errors.generic };
      }

      if (!updated) {
        return { ok: false, error: copy.errors.notFound };
      }

      const reindex = await reindexTournamentPoolSortOrders(supabase, updated.tournament_id);
      if (!reindex.ok) {
        logAdminActionError('upsertPoolAction', 'reindex_after_update', userId, reindex.error, {
          poolId: data.id,
        });
        return { ok: false, error: copy.errors.generic };
      }

      const resolvedOrder = reindex.orderById.get(updated.id) ?? updated.sort_order;
      revalidateTournamentViews();
      return { ok: true, data: { ...updated, sort_order: resolvedOrder } };
    }

    const { data: inserted, error: insertError } = await supabase
      .from('pools')
      .insert({
        tournament_id: data.tournament_id,
        code: data.code,
        name: data.name,
        sort_order: data.sort_order ?? 9999,
      })
      .select(POOL_COLUMNS)
      .single();

    if (insertError || !inserted) {
      logAdminActionError('upsertPoolAction', 'insert', userId, insertError, {
        tournamentId: data.tournament_id,
      });
      if (insertError?.code === UNIQUE_VIOLATION_CODE) {
        return {
          ok: false,
          error: copy.admin.actionErrors.poolCodeTaken,
          fieldErrors: { code: copy.admin.actionErrors.poolCodeTaken },
        };
      }
      return { ok: false, error: copy.errors.generic };
    }

    const reindex = await reindexTournamentPoolSortOrders(supabase, data.tournament_id);
    if (!reindex.ok) {
      logAdminActionError('upsertPoolAction', 'reindex_after_insert', userId, reindex.error, {
        tournamentId: data.tournament_id,
      });
      return { ok: false, error: copy.errors.generic };
    }

    const resolvedOrder = reindex.orderById.get(inserted.id) ?? inserted.sort_order;
    revalidateTournamentViews();
    return { ok: true, data: { ...inserted, sort_order: resolvedOrder } };
  } catch (error: unknown) {
    logAdminActionError('upsertPoolAction', 'unexpected', userId, error);
    return { ok: false, error: copy.errors.generic };
  }
}

export async function deletePoolAction(
  input: unknown,
): Promise<ActionResult<{ deletedId: string; deletedMatchCount: number }>> {
  const authCheck = await verifyAdminOrFailure('deletePoolAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = deletePoolActionSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const { poolId, force } = parsed.data;
  const userId = authCheck.admin.userId;

  try {
    const supabase = await createServerSupabaseClient();

    const { data: pool, error: poolError } = await supabase
      .from('pools')
      .select('id, tournament_id')
      .eq('id', poolId)
      .maybeSingle();

    if (poolError) {
      logAdminActionError('deletePoolAction', 'fetch_pool', userId, poolError, { poolId });
      return { ok: false, error: copy.errors.generic };
    }
    if (!pool) {
      return { ok: false, error: copy.errors.notFound };
    }

    const { data: poolMatches, error: matchesError } = await supabase
      .from('matches')
      .select('id, status')
      .eq('pool_id', poolId);

    if (matchesError) {
      logAdminActionError('deletePoolAction', 'fetch_matches', userId, matchesError, { poolId });
      return { ok: false, error: copy.errors.generic };
    }

    const matches = poolMatches ?? [];
    const hasResults = matches.some(
      (match) => match.status === 'completed' || match.status === 'walkover',
    );

    if (hasResults && !force) {
      return {
        ok: false,
        requiresConfirmation: true,
        error: copy.admin.actionErrors.poolHasCompletedMatches,
      };
    }

    const { error: deleteError } = await supabase.from('pools').delete().eq('id', poolId);

    if (deleteError) {
      logAdminActionError('deletePoolAction', 'delete', userId, deleteError, { poolId });
      return { ok: false, error: copy.errors.generic };
    }

    const reindex = await reindexTournamentPoolSortOrders(supabase, pool.tournament_id);
    if (!reindex.ok) {
      logAdminActionError('deletePoolAction', 'reindex_after_delete', userId, reindex.error, {
        poolId,
      });
    }

    revalidateTournamentViews();
    return { ok: true, data: { deletedId: poolId, deletedMatchCount: matches.length } };
  } catch (error: unknown) {
    logAdminActionError('deletePoolAction', 'unexpected', userId, error, { poolId });
    return { ok: false, error: copy.errors.generic };
  }
}
