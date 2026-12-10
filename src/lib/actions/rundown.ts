'use server';

import { revalidatePath } from 'next/cache';
import { id as copy } from '@/i18n/id';
import { RUNDOWN_COLUMNS, type AppSupabaseClient } from '@/lib/queries/tournament-shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { RundownItemRow } from '@/lib/supabase/types';
import {
  deleteRundownItemSchema,
  updateRundownStatusSchema,
  upsertRundownItemSchema,
} from '@/lib/validators/rundown';
import {
  computeDurationFromTimes,
  normalizeTimeForDb,
  verifyAdminOrFailure,
  zodErrorToActionFailure,
} from './helpers';
import type { ActionResult } from './types';

interface SortableRundownMeta {
  id: string;
  sort_order: number;
  start_time: string;
  end_time: string;
}

function compareRundownMetaChronologically(a: SortableRundownMeta, b: SortableRundownMeta): number {
  const startCmp = normalizeTimeForDb(a.start_time).localeCompare(normalizeTimeForDb(b.start_time));
  if (startCmp !== 0) {
    return startCmp;
  }

  const endCmp = normalizeTimeForDb(a.end_time).localeCompare(normalizeTimeForDb(b.end_time));
  if (endCmp !== 0) {
    return endCmp;
  }

  return a.id.localeCompare(b.id);
}

/**
 * Recalculates and persists contiguous 1..N sort_order values ordered chronologically
 * by start_time ASC, end_time ASC, id ASC for all rundown items of a tournament.
 */
async function reindexTournamentRundownSortOrders(
  supabase: AppSupabaseClient,
  tournamentId: string,
): Promise<
  { ok: true; orderById: Map<string, number> } | { ok: false; code?: string; detail?: string }
> {
  const { data: siblings, error: fetchError } = await supabase
    .from('rundown_items')
    .select('id, sort_order, start_time, end_time')
    .eq('tournament_id', tournamentId)
    .order('start_time', { ascending: true })
    .order('end_time', { ascending: true })
    .order('id', { ascending: true });

  if (fetchError) {
    return { ok: false, code: fetchError.code, detail: fetchError.message };
  }

  const sorted = [...(siblings ?? [])].sort(compareRundownMetaChronologically);
  const orderById = new Map<string, number>();
  const pendingUpdates: Array<PromiseLike<{ error: { code?: string; message?: string } | null }>> =
    [];

  sorted.forEach((item, index) => {
    const desiredOrder = index + 1;
    orderById.set(item.id, desiredOrder);
    if (item.sort_order !== desiredOrder) {
      pendingUpdates.push(
        supabase.from('rundown_items').update({ sort_order: desiredOrder }).eq('id', item.id),
      );
    }
  });

  if (pendingUpdates.length > 0) {
    const results = await Promise.all(pendingUpdates);
    const failed = results.find((res) => res.error !== null);
    if (failed?.error) {
      return { ok: false, code: failed.error.code, detail: failed.error.message };
    }
  }

  return { ok: true, orderById };
}

export async function upsertRundownItemAction(
  input: unknown,
): Promise<ActionResult<RundownItemRow>> {
  const authCheck = await verifyAdminOrFailure('upsertRundownItemAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = upsertRundownItemSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const data = parsed.data;
  const normalizedStart = normalizeTimeForDb(data.start_time);
  const normalizedEnd = normalizeTimeForDb(data.end_time);
  const computedDuration = computeDurationFromTimes(normalizedStart, normalizedEnd);
  const nowIso = new Date().toISOString();

  try {
    const supabase = await createServerSupabaseClient();

    if (data.id) {
      const { data: existing, error: fetchError } = await supabase
        .from('rundown_items')
        .select('id, tournament_id, sort_order, start_time, end_time, duration_minutes')
        .eq('id', data.id)
        .maybeSingle();

      if (fetchError) {
        console.error('[ADMIN_ACTION_ERROR]', {
          action: 'upsertRundownItemAction',
          stage: 'fetch_existing',
          userId: authCheck.admin.userId,
          rundownId: data.id,
          code: fetchError.code,
          detail: fetchError.message,
        });
        return { ok: false, error: copy.errors.generic };
      }

      if (!existing) {
        return { ok: false, error: copy.errors.notFound };
      }

      const timesChanged =
        normalizeTimeForDb(existing.start_time) !== normalizedStart ||
        normalizeTimeForDb(existing.end_time) !== normalizedEnd;

      const finalDuration =
        timesChanged || data.duration_minutes === undefined
          ? computedDuration
          : data.duration_minutes;

      const { data: updated, error: updateError } = await supabase
        .from('rundown_items')
        .update({
          start_time: normalizedStart,
          end_time: normalizedEnd,
          duration_minutes: finalDuration,
          title: data.title,
          details: data.details,
          area_court: data.area_court,
          pic: data.pic,
          status: data.status,
          notes: data.notes ?? null,
          updated_at: nowIso,
        })
        .eq('id', data.id)
        .select(RUNDOWN_COLUMNS)
        .single();

      if (updateError) {
        console.error('[ADMIN_ACTION_ERROR]', {
          action: 'upsertRundownItemAction',
          stage: 'update',
          userId: authCheck.admin.userId,
          rundownId: data.id,
          code: updateError.code,
          detail: updateError.message,
        });
        return { ok: false, error: copy.errors.generic };
      }

      const reindex = await reindexTournamentRundownSortOrders(supabase, existing.tournament_id);
      if (!reindex.ok) {
        console.error('[ADMIN_ACTION_ERROR]', {
          action: 'upsertRundownItemAction',
          stage: 'reindex_after_update',
          userId: authCheck.admin.userId,
          rundownId: data.id,
          code: reindex.code,
          detail: reindex.detail,
        });
        return { ok: false, error: copy.errors.generic };
      }

      const resolvedOrder = reindex.orderById.get(updated.id) ?? updated.sort_order;
      revalidatePath('/');
      revalidatePath('/admin');
      return { ok: true, data: { ...updated, sort_order: resolvedOrder } };
    }

    const { data: inserted, error: insertError } = await supabase
      .from('rundown_items')
      .insert({
        tournament_id: data.tournament_id,
        sort_order: data.sort_order ?? 9999,
        start_time: normalizedStart,
        end_time: normalizedEnd,
        duration_minutes: data.duration_minutes ?? computedDuration,
        title: data.title,
        details: data.details,
        area_court: data.area_court,
        pic: data.pic,
        status: data.status,
        notes: data.notes ?? null,
        updated_at: nowIso,
      })
      .select(RUNDOWN_COLUMNS)
      .single();

    if (insertError) {
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'upsertRundownItemAction',
        stage: 'insert',
        userId: authCheck.admin.userId,
        tournamentId: data.tournament_id,
        code: insertError.code,
        detail: insertError.message,
      });
      return { ok: false, error: copy.errors.generic };
    }

    const reindex = await reindexTournamentRundownSortOrders(supabase, data.tournament_id);
    if (!reindex.ok) {
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'upsertRundownItemAction',
        stage: 'reindex_after_insert',
        userId: authCheck.admin.userId,
        tournamentId: data.tournament_id,
        code: reindex.code,
        detail: reindex.detail,
      });
      return { ok: false, error: copy.errors.generic };
    }

    const resolvedOrder = reindex.orderById.get(inserted.id) ?? inserted.sort_order;
    revalidatePath('/');
    revalidatePath('/admin');
    return { ok: true, data: { ...inserted, sort_order: resolvedOrder } };
  } catch (error: unknown) {
    console.error('[ADMIN_ACTION_ERROR]', {
      action: 'upsertRundownItemAction',
      stage: 'unexpected',
      userId: authCheck.admin.userId,
      detail: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: copy.errors.generic };
  }
}

export async function updateRundownStatusAction(
  input: unknown,
): Promise<ActionResult<RundownItemRow>> {
  const authCheck = await verifyAdminOrFailure('updateRundownStatusAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = updateRundownStatusSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const data = parsed.data;
  const shouldCompleteOtherOngoing = Boolean(
    data.markOtherOngoingCompleted ?? data.complete_previous_ongoing ?? false,
  );
  const nowIso = new Date().toISOString();

  try {
    const supabase = await createServerSupabaseClient();
    const { data: targetItem, error: fetchError } = await supabase
      .from('rundown_items')
      .select('id, tournament_id')
      .eq('id', data.id)
      .maybeSingle();

    if (fetchError) {
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'updateRundownStatusAction',
        stage: 'fetch_target',
        userId: authCheck.admin.userId,
        rundownId: data.id,
        code: fetchError.code,
        detail: fetchError.message,
      });
      return { ok: false, error: copy.errors.generic };
    }

    if (!targetItem) {
      return { ok: false, error: copy.errors.notFound };
    }

    if (data.status === 'ongoing' && shouldCompleteOtherOngoing) {
      const { error: finishError } = await supabase
        .from('rundown_items')
        .update({ status: 'completed', updated_at: nowIso })
        .eq('tournament_id', targetItem.tournament_id)
        .eq('status', 'ongoing')
        .neq('id', data.id);

      if (finishError) {
        console.error('[ADMIN_ACTION_ERROR]', {
          action: 'updateRundownStatusAction',
          stage: 'complete_other_ongoing',
          userId: authCheck.admin.userId,
          rundownId: data.id,
          code: finishError.code,
          detail: finishError.message,
        });
        return { ok: false, error: copy.errors.generic };
      }
    }

    const { data: updated, error: updateError } = await supabase
      .from('rundown_items')
      .update({ status: data.status, updated_at: nowIso })
      .eq('id', data.id)
      .select(RUNDOWN_COLUMNS)
      .single();

    if (updateError) {
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'updateRundownStatusAction',
        stage: 'update_status',
        userId: authCheck.admin.userId,
        rundownId: data.id,
        code: updateError.code,
        detail: updateError.message,
      });
      return { ok: false, error: copy.errors.generic };
    }

    revalidatePath('/');
    revalidatePath('/admin');
    return { ok: true, data: updated };
  } catch (error: unknown) {
    console.error('[ADMIN_ACTION_ERROR]', {
      action: 'updateRundownStatusAction',
      stage: 'unexpected',
      userId: authCheck.admin.userId,
      detail: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: copy.errors.generic };
  }
}

export async function deleteRundownItemAction(
  input: unknown,
): Promise<ActionResult<{ deletedId: string }>> {
  const authCheck = await verifyAdminOrFailure('deleteRundownItemAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = deleteRundownItemSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const { id } = parsed.data;

  try {
    const supabase = await createServerSupabaseClient();
    const { data: deleted, error } = await supabase
      .from('rundown_items')
      .delete()
      .eq('id', id)
      .select('id, tournament_id')
      .maybeSingle();

    if (error) {
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'deleteRundownItemAction',
        userId: authCheck.admin.userId,
        rundownId: id,
        code: error.code,
        detail: error.message,
      });
      return { ok: false, error: copy.errors.generic };
    }

    if (!deleted) {
      return { ok: false, error: copy.errors.notFound };
    }

    const reindex = await reindexTournamentRundownSortOrders(supabase, deleted.tournament_id);
    if (!reindex.ok) {
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'deleteRundownItemAction',
        stage: 'reindex_after_delete',
        userId: authCheck.admin.userId,
        rundownId: id,
        code: reindex.code,
        detail: reindex.detail,
      });
    }

    revalidatePath('/');
    revalidatePath('/admin');
    return { ok: true, data: { deletedId: id } };
  } catch (error: unknown) {
    console.error('[ADMIN_ACTION_ERROR]', {
      action: 'deleteRundownItemAction',
      userId: authCheck.admin.userId,
      detail: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: copy.errors.generic };
  }
}
