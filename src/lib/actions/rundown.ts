'use server';

import { revalidatePath } from 'next/cache';
import { id as copy } from '@/i18n/id';
import { RUNDOWN_COLUMNS } from '@/lib/queries/tournament-shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { RundownItemRow } from '@/lib/supabase/types';
import {
  deleteRundownItemSchema,
  reorderRundownItemSchema,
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
        .select('id, sort_order, start_time, end_time, duration_minutes')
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
          sort_order: data.sort_order ?? existing.sort_order,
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

      revalidatePath('/');
      revalidatePath('/admin');
      return { ok: true, data: updated };
    }

    let nextSortOrder = data.sort_order;
    if (nextSortOrder === undefined) {
      const { data: maxRow, error: maxError } = await supabase
        .from('rundown_items')
        .select('sort_order')
        .eq('tournament_id', data.tournament_id)
        .order('sort_order', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (maxError) {
        console.error('[ADMIN_ACTION_ERROR]', {
          action: 'upsertRundownItemAction',
          stage: 'resolve_sort_order',
          userId: authCheck.admin.userId,
          tournamentId: data.tournament_id,
          code: maxError.code,
          detail: maxError.message,
        });
        return { ok: false, error: copy.errors.generic };
      }

      nextSortOrder = (maxRow?.sort_order ?? 0) + 1;
    }

    const { data: inserted, error: insertError } = await supabase
      .from('rundown_items')
      .insert({
        tournament_id: data.tournament_id,
        sort_order: nextSortOrder,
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

    revalidatePath('/');
    revalidatePath('/admin');
    return { ok: true, data: inserted };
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

export async function reorderRundownItemAction(
  input: unknown,
): Promise<ActionResult<{ swapped: boolean }>> {
  const authCheck = await verifyAdminOrFailure('reorderRundownItemAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = reorderRundownItemSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const { id, direction } = parsed.data;
  const nowIso = new Date().toISOString();

  try {
    const supabase = await createServerSupabaseClient();
    const { data: targetItem, error: targetError } = await supabase
      .from('rundown_items')
      .select('id, tournament_id, sort_order')
      .eq('id', id)
      .maybeSingle();

    if (targetError) {
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'reorderRundownItemAction',
        stage: 'fetch_target',
        userId: authCheck.admin.userId,
        rundownId: id,
        code: targetError.code,
        detail: targetError.message,
      });
      return { ok: false, error: copy.errors.generic };
    }

    if (!targetItem) {
      return { ok: false, error: copy.errors.notFound };
    }

    const { data: siblings, error: siblingsError } = await supabase
      .from('rundown_items')
      .select('id, sort_order')
      .eq('tournament_id', targetItem.tournament_id)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });

    if (siblingsError) {
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'reorderRundownItemAction',
        stage: 'fetch_siblings',
        userId: authCheck.admin.userId,
        rundownId: id,
        code: siblingsError.code,
        detail: siblingsError.message,
      });
      return { ok: false, error: copy.errors.generic };
    }

    const ordered = siblings ?? [];
    const currentIndex = ordered.findIndex((item) => item.id === id);
    if (currentIndex === -1) {
      return { ok: false, error: copy.errors.notFound };
    }

    const adjacentIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (adjacentIndex < 0 || adjacentIndex >= ordered.length) {
      return { ok: true, data: { swapped: false } };
    }

    const current = ordered[currentIndex];
    const adjacent = ordered[adjacentIndex];
    if (!current || !adjacent) {
      return { ok: true, data: { swapped: false } };
    }

    const nextCurrentOrder =
      current.sort_order !== adjacent.sort_order ? adjacent.sort_order : adjacentIndex + 1;
    const nextAdjacentOrder =
      current.sort_order !== adjacent.sort_order ? current.sort_order : currentIndex + 1;

    const [firstUpdate, secondUpdate] = await Promise.all([
      supabase
        .from('rundown_items')
        .update({ sort_order: nextCurrentOrder, updated_at: nowIso })
        .eq('id', current.id),
      supabase
        .from('rundown_items')
        .update({ sort_order: nextAdjacentOrder, updated_at: nowIso })
        .eq('id', adjacent.id),
    ]);

    const swapError = firstUpdate.error ?? secondUpdate.error;
    if (swapError) {
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'reorderRundownItemAction',
        stage: 'swap_sort_order',
        userId: authCheck.admin.userId,
        rundownId: id,
        code: swapError.code,
        detail: swapError.message,
      });
      return { ok: false, error: copy.errors.generic };
    }

    revalidatePath('/');
    revalidatePath('/admin');
    return { ok: true, data: { swapped: true } };
  } catch (error: unknown) {
    console.error('[ADMIN_ACTION_ERROR]', {
      action: 'reorderRundownItemAction',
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
      .select('id')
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
