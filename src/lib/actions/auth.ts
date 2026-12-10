'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { id as copy } from '@/i18n/id';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { adminSignInSchema } from '@/lib/validators/auth';
import { zodErrorToActionFailure } from './helpers';
import type { ActionResult } from './types';

export async function signInAdminAction(
  input: unknown,
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = adminSignInSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (authError || !authData.user) {
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'signInAdminAction',
        stage: 'sign_in',
        code: authError?.code,
        detail: authError?.message ?? 'Missing user after signInWithPassword',
      });
      return {
        ok: false,
        error: copy.admin.login.invalidCredentials,
      };
    }

    const { data: profile, error: profileError } = await supabase
      .from('admin_profiles')
      .select('user_id, full_name, role, created_at')
      .eq('user_id', authData.user.id)
      .maybeSingle();

    if (profileError || !profile) {
      await supabase.auth.signOut();
      console.error('[ADMIN_ACTION_ERROR]', {
        action: 'signInAdminAction',
        stage: 'admin_profile_check',
        userId: authData.user.id,
        code: profileError?.code,
        detail: profileError?.message ?? 'User is not registered in admin_profiles',
      });
      return {
        ok: false,
        error: copy.admin.login.unauthorized,
      };
    }

    revalidatePath('/admin');
    return {
      ok: true,
      data: { redirectTo: '/admin' },
    };
  } catch (error: unknown) {
    console.error('[ADMIN_ACTION_ERROR]', {
      action: 'signInAdminAction',
      stage: 'unexpected',
      detail: error instanceof Error ? error.message : String(error),
    });
    return {
      ok: false,
      error: copy.errors.generic,
    };
  }
}

export async function signOutAdminAction(): Promise<void> {
  try {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  } catch (error: unknown) {
    console.error('[ADMIN_ACTION_ERROR]', {
      action: 'signOutAdminAction',
      stage: 'sign_out',
      detail: error instanceof Error ? error.message : String(error),
    });
  }

  revalidatePath('/admin');
  redirect('/admin/login');
}
