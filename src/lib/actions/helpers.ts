import type { ZodError } from 'zod';
import { id as copy } from '@/i18n/id';
import { requireAdminSession, type AdminSessionContext } from '@/lib/supabase/server';
import { parseTimeToMinutes } from '@/lib/validators/rundown';

export function zodErrorToActionFailure(zodError: ZodError): {
  ok: false;
  error: string;
  fieldErrors: Record<string, string>;
} {
  const fieldErrors: Record<string, string> = {};

  for (const issue of zodError.issues) {
    const fieldPath = issue.path.join('.');
    if (fieldPath && !fieldErrors[fieldPath]) {
      fieldErrors[fieldPath] = issue.message;
    }
  }

  const firstMessage = zodError.issues[0]?.message ?? copy.errors.generic;
  return {
    ok: false,
    error: firstMessage,
    fieldErrors,
  };
}

export function normalizeTimeForDb(timeValue: string): string {
  const trimmed = timeValue.trim();
  if (/^([01]\d|2[0-3]):([0-5]\d)$/.test(trimmed)) {
    return `${trimmed}:00`;
  }
  return trimmed;
}

export function computeDurationFromTimes(startTime: string, endTime: string): number {
  const startMinutes = parseTimeToMinutes(startTime);
  const endMinutes = parseTimeToMinutes(endTime);
  if (Number.isNaN(startMinutes) || Number.isNaN(endMinutes)) {
    return 0;
  }
  return Math.max(0, endMinutes - startMinutes);
}

export function logAdminActionError(
  action: string,
  stage: string,
  userId: string,
  detail: unknown,
  extra: Record<string, unknown> = {},
): void {
  const source = detail as { code?: unknown; message?: unknown } | null | undefined;
  console.error('[ADMIN_ACTION_ERROR]', {
    action,
    stage,
    userId,
    ...extra,
    code: typeof source?.code === 'string' ? source.code : undefined,
    detail:
      detail instanceof Error
        ? detail.message
        : typeof source?.message === 'string'
          ? source.message
          : String(detail),
  });
}

export async function verifyAdminOrFailure(
  actionName: string,
): Promise<{ ok: true; admin: AdminSessionContext } | { ok: false; error: string }> {
  try {
    const admin = await requireAdminSession();
    return { ok: true, admin };
  } catch (error: unknown) {
    console.error('[ADMIN_ACTION_ERROR]', {
      action: actionName,
      stage: 'auth_guard',
      detail: error instanceof Error ? error.message : String(error),
    });
    return {
      ok: false,
      error: copy.errors.unauthorized,
    };
  }
}
