import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { AdminProfileRow, Database } from './types';

function getServerSupabaseEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      '[SUPABASE_SERVER_ENV_ERROR] Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    );
  }

  return { url, anonKey };
}

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  const { url, anonKey } = getServerSupabaseEnv();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot mutate cookies directly; middleware handles token refresh.
        }
      },
    },
  });
}

export interface AdminSessionContext {
  userId: string;
  email: string | null;
  profile: AdminProfileRow;
}

export async function requireAdminSession(): Promise<AdminSessionContext> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('[ADMIN_AUTH_ERROR] Unauthenticated admin request.');
  }

  const { data: profile, error: profileError } = await supabase
    .from('admin_profiles')
    .select('user_id, full_name, role, created_at')
    .eq('user_id', user.id)
    .maybeSingle();

  if (profileError || !profile) {
    throw new Error('[ADMIN_AUTH_ERROR] Authenticated user is not registered in admin_profiles.');
  }

  return {
    userId: user.id,
    email: user.email ?? null,
    profile,
  };
}
