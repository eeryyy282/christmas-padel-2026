'use server';

import { revalidatePath } from 'next/cache';
import { id as copy } from '@/i18n/id';
import { TOURNAMENT_COLUMNS } from '@/lib/queries/tournament-shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { TournamentRow } from '@/lib/supabase/types';
import { updateTournamentSettingsSchema } from '@/lib/validators/tournament';
import { verifyAdminOrFailure, zodErrorToActionFailure } from './helpers';
import type { ActionResult } from './types';

export async function updateTournamentSettingsAction(
  input: unknown,
): Promise<ActionResult<TournamentRow>> {
  const authCheck = await verifyAdminOrFailure('updateTournamentSettingsAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = updateTournamentSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const data = parsed.data;

  try {
    const supabase = await createServerSupabaseClient();
    const { data: updated, error } = await supabase
      .from('tournaments')
      .update({
        title: data.title,
        venue: data.venue,
        event_date: data.event_date,
        time_range_label: data.time_range_label,
        format_label: data.format_label,
        court_count: data.court_count,
        rules_config: data.rules_config,
        updated_at: new Date().toISOString(),
      })
      .eq('id', data.id)
      .select(TOURNAMENT_COLUMNS)
      .maybeSingle();

    if (error) {
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'updateTournamentSettingsAction',
        userId: authCheck.admin.userId,
        tournamentId: data.id,
        code: error.code,
        detail: error.message,
      });
      return { ok: false, error: copy.errors.generic };
    }

    if (!updated) {
      return { ok: false, error: copy.errors.notFound };
    }

    revalidatePath('/');
    revalidatePath('/admin');
    return { ok: true, data: updated };
  } catch (error: unknown) {
    console.error('[ADMIN_ACTION_ERROR]', {
      action: 'updateTournamentSettingsAction',
      userId: authCheck.admin.userId,
      tournamentId: data.id,
      detail: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: copy.errors.generic };
  }
}
