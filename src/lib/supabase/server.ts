import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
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

export async function createServerSupabaseClient(): Promise<SupabaseClient<Database>> {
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
  }) as unknown as SupabaseClient<Database>;
}

export interface AdminSessionContext {
  userId: string;
  email: string | null;
  profile: AdminProfileRow;
}

export type AdminAccessState =
  | { status: 'unauthenticated' }
  | { status: 'unauthorized'; email: string | null; userId: string }
  | { status: 'authorized'; session: AdminSessionContext };

export async function getAdminAccessState(): Promise<AdminAccessState> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { status: 'unauthenticated' };
  }

  const { data: profile, error: profileError } = await supabase
    .from('admin_profiles')
    .select('user_id, full_name, role, created_at')
    .eq('user_id', user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return {
      status: 'unauthorized',
      email: user.email ?? null,
      userId: user.id,
    };
  }

  return {
    status: 'authorized',
    session: {
      userId: user.id,
      email: user.email ?? null,
      profile,
    },
  };
}

export async function requireAdminSession(): Promise<AdminSessionContext> {
  const access = await getAdminAccessState();

  if (access.status === 'unauthenticated') {
    throw new Error('[ADMIN_AUTH_ERROR] Unauthenticated admin request.');
  }

  if (access.status === 'unauthorized') {
    throw new Error('[ADMIN_AUTH_ERROR] Authenticated user is not registered in admin_profiles.');
  }

  return access.session;
}
