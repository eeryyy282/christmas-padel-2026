import { beforeEach, describe, expect, it, vi } from 'vitest';
import { id as copy } from '@/i18n/id';

const revalidatePathMock = vi.fn();
const redirectMock = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock('next/navigation', () => ({
  redirect: (...args: unknown[]) => redirectMock(...args),
}));

const createServerSupabaseClientMock = vi.fn();

vi.mock('@/lib/supabase/server', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/supabase/server')>('@/lib/supabase/server');
  return {
    ...actual,
    createServerSupabaseClient: () => createServerSupabaseClientMock(),
    getAdminAccessState: async () => {
      const supabase = await createServerSupabaseClientMock();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return { status: 'unauthenticated' as const };
      }

      const { data: profile, error: profileError } = await supabase
        .from('admin_profiles')
        .select('user_id, full_name, role, created_at')
        .eq('user_id', user.id)
        .maybeSingle();

      if (profileError || !profile) {
        return {
          status: 'unauthorized' as const,
          email: user.email ?? null,
          userId: user.id,
        };
      }

      return {
        status: 'authorized' as const,
        session: {
          userId: user.id,
          email: user.email ?? null,
          profile,
        },
      };
    },
    requireAdminSession: async () => {
      const supabase = await createServerSupabaseClientMock();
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
        throw new Error(
          '[ADMIN_AUTH_ERROR] Authenticated user is not registered in admin_profiles.',
        );
      }

      return {
        userId: user.id,
        email: user.email ?? null,
        profile,
      };
    },
  };
});

import { signInAdminAction } from '../auth';
import {
  deleteRundownItemAction,
  reorderRundownItemAction,
  updateRundownStatusAction,
  upsertRundownItemAction,
} from '../rundown';
import { updateTournamentSettingsAction } from '../tournament';

const TOURNAMENT_ID = '11111111-1111-4111-8111-111111111111';
const ITEM_1_ID = '22222222-2222-4222-8222-222222222221';
const ITEM_2_ID = '22222222-2222-4222-8222-222222222222';
const ITEM_3_ID = '22222222-2222-4222-8222-222222222223';
const ADMIN_USER_ID = '99999999-9999-4999-8999-999999999999';

function createAdminProfileQuery(profile: Record<string, unknown> | null) {
  return {
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue({ data: profile, error: null }),
      }),
    }),
  };
}

describe('Admin Server Actions — Adversarial Authorization & Validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('rejects unauthenticated callers across all mutating actions BEFORE touching target tables', async () => {
    const targetTableSpy = vi.fn();

    createServerSupabaseClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      },
      from: (table: string) => {
        targetTableSpy(table);
        throw new Error(`Unexpected DB access on table ${table}`);
      },
    });

    const settingsRes = await updateTournamentSettingsAction({
      id: TOURNAMENT_ID,
      title: 'Hack Title',
    });
    const upsertRes = await upsertRundownItemAction({
      tournament_id: TOURNAMENT_ID,
      start_time: '12:00',
      end_time: '12:30',
      title: 'Hack Session',
    });
    const statusRes = await updateRundownStatusAction({
      id: ITEM_1_ID,
      status: 'ongoing',
    });
    const reorderRes = await reorderRundownItemAction({
      id: ITEM_1_ID,
      direction: 'up',
    });
    const deleteRes = await deleteRundownItemAction({ id: ITEM_1_ID });

    for (const res of [settingsRes, upsertRes, statusRes, reorderRes, deleteRes]) {
      expect(res).toEqual({ ok: false, error: copy.errors.unauthorized });
    }
    expect(targetTableSpy).not.toHaveBeenCalled();
  });

  it('rejects authenticated Supabase users who are NOT listed in admin_profiles before any DB write', async () => {
    const mutationTableSpy = vi.fn();

    createServerSupabaseClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'intruder-id', email: 'intruder@example.com' } },
          error: null,
        }),
      },
      from: (table: string) => {
        if (table === 'admin_profiles') {
          return createAdminProfileQuery(null);
        }
        mutationTableSpy(table);
        throw new Error(`Unexpected mutation access on ${table}`);
      },
    });

    const res = await updateTournamentSettingsAction({
      id: TOURNAMENT_ID,
      title: 'Attempted Override',
      venue: 'Padel Reserve',
      event_date: '2026-12-12',
      time_range_label: '12.00 - 20.20 WIB',
      format_label: 'Round Robin',
      court_count: 4,
      rules_config: {
        group_race_to: 4,
        playoff_race_to: 3,
        qf_race_to: 4,
        sf_race_to: 5,
        third_place_race_to: 5,
        final_race_to: 6,
        golden_point: true,
      },
    });

    expect(res).toEqual({ ok: false, error: copy.errors.unauthorized });
    expect(mutationTableSpy).not.toHaveBeenCalled();
  });

  it('signs out non-admin users immediately during signInAdminAction', async () => {
    const signOutSpy = vi.fn().mockResolvedValue({ error: null });

    createServerSupabaseClientMock.mockResolvedValue({
      auth: {
        signInWithPassword: vi.fn().mockResolvedValue({
          data: { user: { id: 'non-admin-user', email: 'viewer@example.com' } },
          error: null,
        }),
        signOut: signOutSpy,
      },
      from: (table: string) => {
        if (table === 'admin_profiles') {
          return createAdminProfileQuery(null);
        }
        throw new Error(`Unexpected table ${table}`);
      },
    });

    const result = await signInAdminAction({
      email: 'viewer@example.com',
      password: 'validPassword123',
    });

    expect(signOutSpy).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: false, error: copy.admin.login.unauthorized });
  });

  it('rejects invalid payloads (court_count <= 0, end_time < start_time, invalid status, empty title) and masks raw DB errors', async () => {
    const adminProfile = {
      user_id: ADMIN_USER_ID,
      full_name: 'Referee One',
      role: 'super_admin',
      created_at: '2026-12-10T00:00:00Z',
    };

    const dbMutationSpy = vi.fn();

    createServerSupabaseClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: ADMIN_USER_ID, email: 'admin@padelreserve.id' } },
          error: null,
        }),
      },
      from: (table: string) => {
        if (table === 'admin_profiles') {
          return createAdminProfileQuery(adminProfile);
        }
        dbMutationSpy(table);
        return {
          update: () => ({
            eq: () => ({
              select: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: null,
                  error: { code: '23514', message: 'RAW_POSTGRES_CONSTRAINT_SECRET_DETAIL' },
                }),
              }),
            }),
          }),
        };
      },
    });

    const badCourts = await updateTournamentSettingsAction({
      id: TOURNAMENT_ID,
      title: 'Mini Turnamen Padel',
      venue: 'Padel Reserve',
      event_date: '2026-12-12',
      time_range_label: '12.00 - 20.20 WIB',
      format_label: 'Round Robin',
      court_count: 0,
      rules_config: {
        group_race_to: 4,
        playoff_race_to: 3,
        qf_race_to: 4,
        sf_race_to: 5,
        third_place_race_to: 5,
        final_race_to: 6,
        golden_point: true,
      },
    });
    expect(badCourts.ok).toBe(false);
    if (!badCourts.ok) {
      expect(badCourts.fieldErrors?.court_count).toBe(copy.validation.positiveInteger);
    }

    const badTimeOrder = await upsertRundownItemAction({
      tournament_id: TOURNAMENT_ID,
      start_time: '15:00',
      end_time: '14:30',
      title: 'Sesi Invalid',
    });
    expect(badTimeOrder.ok).toBe(false);
    if (!badTimeOrder.ok) {
      expect(badTimeOrder.fieldErrors?.end_time).toBe(copy.validation.endBeforeStart);
    }

    const emptyTitle = await upsertRundownItemAction({
      tournament_id: TOURNAMENT_ID,
      start_time: '14:00',
      end_time: '14:30',
      title: '   ',
    });
    expect(emptyTitle.ok).toBe(false);

    const badStatus = await updateRundownStatusAction({
      id: ITEM_1_ID,
      status: 'bogus_status',
    });
    expect(badStatus.ok).toBe(false);

    // None of the invalid payloads should have hit the target tables
    expect(dbMutationSpy).not.toHaveBeenCalled();

    // Now pass a valid payload that hits a simulated raw Postgres error and confirm no SQL leaks
    const dbFailure = await updateTournamentSettingsAction({
      id: TOURNAMENT_ID,
      title: 'Mini Turnamen Padel',
      venue: 'Padel Reserve',
      event_date: '2026-12-12',
      time_range_label: '12.00 - 20.20 WIB',
      format_label: 'Round Robin',
      court_count: 4,
      rules_config: {
        group_race_to: 4,
        playoff_race_to: 3,
        qf_race_to: 4,
        sf_race_to: 5,
        third_place_race_to: 5,
        final_race_to: 6,
        golden_point: true,
      },
    });

    expect(dbFailure).toEqual({ ok: false, error: copy.errors.generic });
  });

  it('completes previous ongoing items when markOtherOngoingCompleted is true and auto-computes duration on upsert', async () => {
    const adminProfile = {
      user_id: ADMIN_USER_ID,
      full_name: 'Scorekeeper One',
      role: 'scorekeeper',
      created_at: '2026-12-10T00:00:00Z',
    };

    const updatesExecuted: Array<{ payload: Record<string, unknown>; filters: string[] }> = [];
    let insertedPayload: Record<string, unknown> | null = null;

    createServerSupabaseClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: ADMIN_USER_ID, email: 'admin@padelreserve.id' } },
          error: null,
        }),
      },
      from: (table: string) => {
        if (table === 'admin_profiles') {
          return createAdminProfileQuery(adminProfile);
        }

        if (table === 'rundown_items') {
          return {
            select: (cols: string) => {
              if (cols === 'sort_order') {
                return {
                  eq: () => ({
                    order: () => ({
                      limit: () => ({
                        maybeSingle: vi.fn().mockResolvedValue({
                          data: { sort_order: 12 },
                          error: null,
                        }),
                      }),
                    }),
                  }),
                };
              }
              return {
                eq: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: ITEM_2_ID, tournament_id: TOURNAMENT_ID },
                    error: null,
                  }),
                }),
              };
            },
            insert: (payload: Record<string, unknown>) => {
              insertedPayload = payload;
              return {
                select: () => ({
                  single: vi.fn().mockResolvedValue({
                    data: { id: ITEM_3_ID, ...payload },
                    error: null,
                  }),
                }),
              };
            },
            update: (payload: Record<string, unknown>) => {
              const filters: string[] = [];
              const chain = {
                eq: (col: string, val: string) => {
                  filters.push(`eq:${col}=${val}`);
                  return chain;
                },
                neq: (col: string, val: string) => {
                  filters.push(`neq:${col}=${val}`);
                  updatesExecuted.push({ payload, filters: [...filters] });
                  return Promise.resolve({ error: null });
                },
                select: () => ({
                  single: () => {
                    updatesExecuted.push({ payload, filters: [...filters] });
                    return Promise.resolve({
                      data: {
                        id: ITEM_2_ID,
                        tournament_id: TOURNAMENT_ID,
                        sort_order: 2,
                        start_time: '12:40:00',
                        end_time: '12:55:00',
                        duration_minutes: 15,
                        title: 'Opening',
                        details: '',
                        area_court: 'Court 1',
                        pic: 'MC',
                        status: 'ongoing',
                        notes: null,
                        updated_at: '2026-12-10T00:00:00Z',
                      },
                      error: null,
                    });
                  },
                }),
              };
              return chain;
            },
          };
        }

        throw new Error(`Unexpected table ${table}`);
      },
    });

    // 1. Test upsertRundownItemAction auto-computing duration_minutes (12:00 -> 12:40 = 40m) and sort_order (12 + 1 = 13)
    const insertResult = await upsertRundownItemAction({
      tournament_id: TOURNAMENT_ID,
      start_time: '12:00',
      end_time: '12:40',
      title: 'Registrasi Tambahan',
    });

    expect(insertResult.ok).toBe(true);
    expect(insertedPayload).toMatchObject({
      sort_order: 13,
      start_time: '12:00:00',
      end_time: '12:40:00',
      duration_minutes: 40,
    });

    // 2. Test updateRundownStatusAction with markOtherOngoingCompleted: true
    const statusResult = await updateRundownStatusAction({
      id: ITEM_2_ID,
      status: 'ongoing',
      markOtherOngoingCompleted: true,
    });

    expect(statusResult.ok).toBe(true);
    expect(updatesExecuted).toHaveLength(2);
    expect(updatesExecuted[0]?.payload).toMatchObject({ status: 'completed' });
    expect(updatesExecuted[0]?.filters).toEqual([
      `eq:tournament_id=${TOURNAMENT_ID}`,
      'eq:status=ongoing',
      `neq:id=${ITEM_2_ID}`,
    ]);
    expect(updatesExecuted[1]?.payload).toMatchObject({ status: 'ongoing' });
  });

  it('handles reorderRundownItemAction boundary cases (first moving up, last moving down) and interior swaps cleanly', async () => {
    const adminProfile = {
      user_id: ADMIN_USER_ID,
      full_name: 'Referee One',
      role: 'super_admin',
      created_at: '2026-12-10T00:00:00Z',
    };

    const siblings = [
      { id: ITEM_1_ID, tournament_id: TOURNAMENT_ID, sort_order: 1 },
      { id: ITEM_2_ID, tournament_id: TOURNAMENT_ID, sort_order: 2 },
      { id: ITEM_3_ID, tournament_id: TOURNAMENT_ID, sort_order: 3 },
    ];

    const swapUpdates: Array<{ id: string; sort_order: number }> = [];

    createServerSupabaseClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: ADMIN_USER_ID, email: 'admin@padelreserve.id' } },
          error: null,
        }),
      },
      from: (table: string) => {
        if (table === 'admin_profiles') {
          return createAdminProfileQuery(adminProfile);
        }

        if (table === 'rundown_items') {
          return {
            select: (cols: string) => {
              if (cols === 'id, tournament_id, sort_order') {
                return {
                  eq: (_col: string, targetId: string) => ({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: siblings.find((item) => item.id === targetId) ?? null,
                      error: null,
                    }),
                  }),
                };
              }

              return {
                eq: () => ({
                  order: () => ({
                    order: vi.fn().mockResolvedValue({
                      data: siblings.map(({ id, sort_order }) => ({ id, sort_order })),
                      error: null,
                    }),
                  }),
                }),
              };
            },
            update: (payload: { sort_order: number }) => ({
              eq: (_col: string, rowId: string) => {
                swapUpdates.push({ id: rowId, sort_order: payload.sort_order });
                return Promise.resolve({ error: null });
              },
            }),
          };
        }

        throw new Error(`Unexpected table ${table}`);
      },
    });

    // Boundary 1: first item moving up -> no-op, zero writes
    const firstUp = await reorderRundownItemAction({ id: ITEM_1_ID, direction: 'up' });
    expect(firstUp).toEqual({ ok: true, data: { swapped: false } });
    expect(swapUpdates).toHaveLength(0);

    // Boundary 2: last item moving down -> no-op, zero writes
    const lastDown = await reorderRundownItemAction({ id: ITEM_3_ID, direction: 'down' });
    expect(lastDown).toEqual({ ok: true, data: { swapped: false } });
    expect(swapUpdates).toHaveLength(0);

    // Interior: second item moving up -> swaps sort_order 2 <-> 1 with ITEM_1_ID
    const middleUp = await reorderRundownItemAction({ id: ITEM_2_ID, direction: 'up' });
    expect(middleUp).toEqual({ ok: true, data: { swapped: true } });
    expect(swapUpdates).toEqual([
      { id: ITEM_2_ID, sort_order: 1 },
      { id: ITEM_1_ID, sort_order: 2 },
    ]);
  });
});
