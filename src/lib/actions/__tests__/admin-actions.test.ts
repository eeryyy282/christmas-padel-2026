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

describe('Admin Server Actions — Adversarial Authorization & Chronological Rundown', () => {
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
    const deleteRes = await deleteRundownItemAction({ id: ITEM_1_ID });

    for (const res of [settingsRes, upsertRes, statusRes, deleteRes]) {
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

    expect(dbMutationSpy).not.toHaveBeenCalled();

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

  it('completes previous ongoing items when markOtherOngoingCompleted is true', async () => {
    const adminProfile = {
      user_id: ADMIN_USER_ID,
      full_name: 'Scorekeeper One',
      role: 'scorekeeper',
      created_at: '2026-12-10T00:00:00Z',
    };

    const updatesExecuted: Array<{ payload: Record<string, unknown>; filters: string[] }> = [];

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
            select: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: ITEM_2_ID, tournament_id: TOURNAMENT_ID },
                  error: null,
                }),
              }),
            }),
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

  it('automatically sorts rundown items chronologically (e.g. inserting 11:30 before 12:00) and re-indexes contiguous sort_order on insert, update, and delete', async () => {
    const adminProfile = {
      user_id: ADMIN_USER_ID,
      full_name: 'Referee One',
      role: 'super_admin',
      created_at: '2026-12-10T00:00:00Z',
    };

    interface InMemoryRundownRow {
      id: string;
      tournament_id: string;
      sort_order: number;
      start_time: string;
      end_time: string;
      duration_minutes: number;
      title: string;
      details: string;
      area_court: string;
      pic: string;
      status: 'pending' | 'ongoing' | 'completed' | 'delayed';
      notes: string | null;
      updated_at: string;
    }

    const store: InMemoryRundownRow[] = [
      {
        id: ITEM_1_ID,
        tournament_id: TOURNAMENT_ID,
        sort_order: 1,
        start_time: '12:00:00',
        end_time: '12:40:00',
        duration_minutes: 40,
        title: 'Registrasi Ulang & Check-in',
        details: '',
        area_court: 'Lobby',
        pic: 'Panitia',
        status: 'pending',
        notes: null,
        updated_at: '2026-12-10T00:00:00Z',
      },
      {
        id: ITEM_2_ID,
        tournament_id: TOURNAMENT_ID,
        sort_order: 2,
        start_time: '12:40:00',
        end_time: '12:55:00',
        duration_minutes: 15,
        title: 'Opening & Briefing',
        details: '',
        area_court: 'Main Court',
        pic: 'MC',
        status: 'pending',
        notes: null,
        updated_at: '2026-12-10T00:00:00Z',
      },
    ];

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
            select: (cols: string) => ({
              eq: (col: string, val: string) => {
                if (
                  cols.includes(
                    'id, tournament_id, sort_order, start_time, end_time, duration_minutes',
                  )
                ) {
                  return {
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: store.find((row) => row.id === val) ?? null,
                      error: null,
                    }),
                  };
                }

                // Reindex query: .eq('tournament_id', ...).order(...).order(...).order(...)
                const matching = store.filter((row) =>
                  col === 'tournament_id' ? row.tournament_id === val : row.id === val,
                );
                const orderChain = {
                  order: () => orderChain,
                  then: (resolve: (v: { data: InMemoryRundownRow[]; error: null }) => unknown) =>
                    Promise.resolve(resolve({ data: [...matching], error: null })),
                };
                return orderChain;
              },
            }),
            insert: (payload: Omit<InMemoryRundownRow, 'id'>) => {
              const newRow: InMemoryRundownRow = {
                id: ITEM_3_ID,
                ...payload,
              };
              store.push(newRow);
              return {
                select: () => ({
                  single: vi.fn().mockResolvedValue({ data: { ...newRow }, error: null }),
                }),
              };
            },
            update: (payload: Partial<InMemoryRundownRow>) => ({
              eq: (_col: string, targetId: string) => {
                const idx = store.findIndex((row) => row.id === targetId);
                if (idx !== -1 && store[idx]) {
                  store[idx] = { ...store[idx], ...payload };
                }
                const updatedRow = idx !== -1 ? (store[idx] ?? null) : null;
                return {
                  select: () => ({
                    single: vi.fn().mockResolvedValue({
                      data: updatedRow ? { ...updatedRow } : null,
                      error: null,
                    }),
                  }),
                  then: (resolve: (v: { error: null }) => unknown) =>
                    Promise.resolve(resolve({ error: null })),
                };
              },
            }),
            delete: () => ({
              eq: (_col: string, targetId: string) => ({
                select: () => ({
                  maybeSingle: vi.fn().mockImplementation(() => {
                    const idx = store.findIndex((row) => row.id === targetId);
                    if (idx === -1) {
                      return Promise.resolve({ data: null, error: null });
                    }
                    const [removed] = store.splice(idx, 1);
                    return Promise.resolve({
                      data: removed
                        ? { id: removed.id, tournament_id: removed.tournament_id }
                        : null,
                      error: null,
                    });
                  }),
                }),
              }),
            }),
          };
        }

        throw new Error(`Unexpected table ${table}`);
      },
    });

    // 1. Insert an earlier 11:30 session -> must automatically sort before 12:00 (sort_order = 1)
    const insertEarly = await upsertRundownItemAction({
      tournament_id: TOURNAMENT_ID,
      start_time: '11:30',
      end_time: '11:55',
      title: 'Briefing Wasit & Ballboy',
    });

    expect(insertEarly.ok).toBe(true);
    if (insertEarly.ok) {
      expect(insertEarly.data.sort_order).toBe(1);
      expect(insertEarly.data.duration_minutes).toBe(25);
    }

    const byOrderAfterInsert = [...store].sort((a, b) => a.sort_order - b.sort_order);
    expect(
      byOrderAfterInsert.map((r) => ({ id: r.id, order: r.sort_order, start: r.start_time })),
    ).toEqual([
      { id: ITEM_3_ID, order: 1, start: '11:30:00' },
      { id: ITEM_1_ID, order: 2, start: '12:00:00' },
      { id: ITEM_2_ID, order: 3, start: '12:40:00' },
    ]);

    // 2. Delete the middle item (12:00) -> remaining items re-index contiguously to 1..2
    const deleteRes = await deleteRundownItemAction({ id: ITEM_1_ID });
    expect(deleteRes).toEqual({ ok: true, data: { deletedId: ITEM_1_ID } });

    const byOrderAfterDelete = [...store].sort((a, b) => a.sort_order - b.sort_order);
    expect(byOrderAfterDelete.map((r) => ({ id: r.id, order: r.sort_order }))).toEqual([
      { id: ITEM_3_ID, order: 1 },
      { id: ITEM_2_ID, order: 2 },
    ]);
  });

  it('persists structured official announcement rules inside tournaments.rules_config JSONB cleanly', async () => {
    const adminProfile = {
      user_id: ADMIN_USER_ID,
      full_name: 'Referee One',
      role: 'super_admin',
      created_at: '2026-12-10T00:00:00Z',
    };

    let capturedUpdatePayload: Record<string, unknown> | null = null;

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
        if (table === 'tournaments') {
          return {
            update: (payload: Record<string, unknown>) => {
              capturedUpdatePayload = payload;
              return {
                eq: () => ({
                  select: () => ({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: {
                        id: TOURNAMENT_ID,
                        slug: 'padel-reserve-mini-tournament-2026-12-12',
                        ...payload,
                        is_active: true,
                        created_at: '2026-12-10T00:00:00Z',
                      },
                      error: null,
                    }),
                  }),
                }),
              };
            },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      },
    });

    const res = await updateTournamentSettingsAction({
      id: TOURNAMENT_ID,
      title: 'Christmas Mini Tournament Padel Beginner 2026',
      venue: 'Padel Reserve',
      event_date: '2026-12-12',
      time_range_label: '12.00 - 18.00 WIB',
      format_label: 'Ladies Beginner · 4 Pool Round Robin + Knockout',
      court_count: 4,
      rules_config: {
        group_race_to: 4,
        qf_race_to: 4,
        sf_race_to: 4,
        third_place_race_to: 4,
        final_race_to: 6,
        golden_point: true,
        announcement: {
          categoryLabel: 'Ladies Beginner (Women)',
          formatDescription: 'Round Robin dibagi menjadi 4 Pool (4-5 tim).',
          servicePointRule: 'Tanpa deuce (Golden Point).',
          courtChangeRule: 'Setiap jumlah poin ganjil (1-2 atau 2-1).',
          verificationRule: 'Lolos verifikasi Dewan Pengawas.',
          rosterLockRule: 'Final setelah drawing.',
          arrivalMinutes: 45,
          arrivalRule: 'Hadir minimal 45 menit sebelum jadwal.',
          woCallRule: 'Panggilan 3 x 3 menit (total 9 menit) dinyatakan WO.',
          scheduleComplianceRule: 'Wajib mematuhi jadwal panitia.',
          refereeFinalRule: 'Keputusan wasit mutlak.',
        },
      },
    });

    expect(res.ok).toBe(true);
    expect(capturedUpdatePayload).toMatchObject({
      title: 'Christmas Mini Tournament Padel Beginner 2026',
      rules_config: expect.objectContaining({
        sf_race_to: 4,
        final_race_to: 6,
        announcement: expect.objectContaining({
          categoryLabel: 'Ladies Beginner (Women)',
          arrivalMinutes: 45,
        }),
      }),
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/');
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin');
  });
});
