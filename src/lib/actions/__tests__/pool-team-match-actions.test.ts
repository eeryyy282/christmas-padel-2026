import { beforeEach, describe, expect, it, vi } from 'vitest';
import { id as copy } from '@/i18n/id';
import type { MatchRow, PoolRow, TeamRow, TournamentRow } from '@/lib/supabase/types';

const revalidatePathMock = vi.fn();
const createServerSupabaseClientMock = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock('@/lib/supabase/server', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/supabase/server')>('@/lib/supabase/server');
  return {
    ...actual,
    createServerSupabaseClient: () => createServerSupabaseClientMock(),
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

import {
  deletePoolMatchesAction,
  generatePoolRoundRobinAction,
  overrideMatchSlotAction,
  saveMatchScoreAction,
  syncQualifiersToBracketAction,
} from '../matches';
import { deletePoolAction, upsertPoolAction } from '../pools';
import { deleteTeamAction, updateTeamManualStandingsAction, upsertTeamAction } from '../teams';

const TOURNAMENT_ID = '11111111-1111-4111-8111-111111111111';
const ADMIN_USER_ID = '99999999-9999-4999-8999-999999999999';
const ADMIN_PROFILE = {
  user_id: ADMIN_USER_ID,
  full_name: 'Head Referee',
  role: 'super_admin' as const,
  created_at: '2026-12-10T00:00:00Z',
};

const POOL_A_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const POOL_B_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
const POOL_C_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
const POOL_D_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4';

function makeUuid(prefix: string, num: number): string {
  return `${prefix}-0000-4000-8000-${String(num).padStart(12, '0')}`;
}

interface MemoryStore {
  tournaments: TournamentRow[];
  pools: PoolRow[];
  teams: TeamRow[];
  matches: MatchRow[];
}

function createBaseTournament(): TournamentRow {
  return {
    id: TOURNAMENT_ID,
    slug: 'padel-reserve-mini-tournament-2026-12-12',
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
    },
    is_active: true,
    created_at: '2026-12-10T00:00:00Z',
    updated_at: '2026-12-10T00:00:00Z',
  };
}

function makePool(id: string, code: string, sortOrder: number): PoolRow {
  return {
    id,
    tournament_id: TOURNAMENT_ID,
    code,
    name: `POOL ${code}`,
    sort_order: sortOrder,
  };
}

function makeTeam(
  id: string,
  poolId: string | null,
  name: string,
  slotNumber: number | null,
  overrides: Partial<TeamRow> = {},
): TeamRow {
  return {
    id,
    tournament_id: TOURNAMENT_ID,
    pool_id: poolId,
    display_name: name,
    player_1_name: `${name} P1`,
    player_2_name: `${name} P2`,
    slot_number: slotNumber,
    manual_wins: null,
    manual_losses: null,
    manual_game_diff: null,
    manual_rank: null,
    override_note: null,
    created_at: '2026-12-10T00:00:00Z',
    updated_at: '2026-12-10T00:00:00Z',
    ...overrides,
  };
}

function makeMatch(overrides: Partial<MatchRow> & Pick<MatchRow, 'id' | 'match_code'>): MatchRow {
  return {
    tournament_id: TOURNAMENT_ID,
    stage: 'group',
    pool_id: null,
    label: overrides.match_code,
    court_name: null,
    race_to: 4,
    team_a_id: null,
    team_b_id: null,
    team_a_placeholder: null,
    team_b_placeholder: null,
    score_a: null,
    score_b: null,
    winner_team_id: null,
    status: 'scheduled',
    is_manual_override: false,
    override_reason: null,
    sort_order: 1,
    updated_at: '2026-12-10T00:00:00Z',
    ...overrides,
  };
}

function createKnockoutBracketRows(): MatchRow[] {
  return [
    makeMatch({
      id: makeUuid('bbbbbbbb', 1),
      stage: 'qf',
      match_code: 'QF-1',
      label: 'QUARTER FINAL 1',
      team_a_placeholder: 'Juara Pool A',
      team_b_placeholder: 'Runner-Up Pool B',
      sort_order: 1,
    }),
    makeMatch({
      id: makeUuid('bbbbbbbb', 2),
      stage: 'qf',
      match_code: 'QF-2',
      label: 'QUARTER FINAL 2',
      team_a_placeholder: 'Juara Pool C',
      team_b_placeholder: 'Runner-Up Pool D',
      sort_order: 2,
    }),
    makeMatch({
      id: makeUuid('bbbbbbbb', 3),
      stage: 'qf',
      match_code: 'QF-3',
      label: 'QUARTER FINAL 3',
      team_a_placeholder: 'Juara Pool B',
      team_b_placeholder: 'Runner-Up Pool A',
      sort_order: 3,
    }),
    makeMatch({
      id: makeUuid('bbbbbbbb', 4),
      stage: 'qf',
      match_code: 'QF-4',
      label: 'QUARTER FINAL 4',
      team_a_placeholder: 'Juara Pool D',
      team_b_placeholder: 'Runner-Up Pool C',
      sort_order: 4,
    }),
    makeMatch({
      id: makeUuid('bbbbbbbb', 5),
      stage: 'sf',
      match_code: 'SF-1',
      label: 'SEMI FINAL 1',
      team_a_placeholder: 'Pemenang QF-1',
      team_b_placeholder: 'Pemenang QF-2',
      sort_order: 5,
    }),
    makeMatch({
      id: makeUuid('bbbbbbbb', 6),
      stage: 'sf',
      match_code: 'SF-2',
      label: 'SEMI FINAL 2',
      team_a_placeholder: 'Pemenang QF-3',
      team_b_placeholder: 'Pemenang QF-4',
      sort_order: 6,
    }),
    makeMatch({
      id: makeUuid('bbbbbbbb', 7),
      stage: 'third_place',
      match_code: '3RD',
      label: 'PEREBUTAN JUARA 3',
      team_a_placeholder: 'Kalah SF-1',
      team_b_placeholder: 'Kalah SF-2',
      sort_order: 7,
    }),
    makeMatch({
      id: makeUuid('bbbbbbbb', 8),
      stage: 'final',
      match_code: 'FINAL',
      label: 'GRAND FINAL',
      race_to: 6,
      team_a_placeholder: 'Pemenang SF-1',
      team_b_placeholder: 'Pemenang SF-2',
      sort_order: 8,
    }),
  ];
}

function createInMemorySupabase(store: MemoryStore) {
  let idCounter = 500;
  const nextId = () => {
    idCounter += 1;
    return makeUuid('cccccccc', idCounter);
  };

  function getTableArray(table: keyof MemoryStore): Array<Record<string, unknown>> {
    return store[table] as unknown as Array<Record<string, unknown>>;
  }

  function applyFilters(
    rows: Array<Record<string, unknown>>,
    filters: Array<{ col: string; val: unknown }>,
  ) {
    return rows.filter((row) => filters.every((f) => row[f.col] === f.val));
  }

  function createTableClient(table: keyof MemoryStore) {
    return {
      select: () => {
        const filters: Array<{ col: string; val: unknown }> = [];
        const chain = {
          eq: (col: string, val: unknown) => {
            filters.push({ col, val });
            return chain;
          },
          maybeSingle: () => {
            const matched = applyFilters(getTableArray(table), filters);
            return Promise.resolve({
              data: matched[0] ? { ...matched[0] } : null,
              error: null,
            });
          },
          single: () => {
            const matched = applyFilters(getTableArray(table), filters);
            return Promise.resolve({
              data: matched[0] ? { ...matched[0] } : null,
              error: matched[0] ? null : { code: 'PGRST116', message: 'Row not found' },
            });
          },
          then: (
            resolve: (value: { data: Array<Record<string, unknown>>; error: null }) => unknown,
          ) => {
            const matched = applyFilters(getTableArray(table), filters).map((r) => ({ ...r }));
            return Promise.resolve(resolve({ data: matched, error: null }));
          },
        };
        return chain;
      },

      insert: (payload: Record<string, unknown> | Array<Record<string, unknown>>) => {
        const items = Array.isArray(payload) ? payload : [payload];

        if (table === 'pools') {
          for (const item of items) {
            const collision = store.pools.some(
              (p) => p.tournament_id === item.tournament_id && p.code === item.code,
            );
            if (collision) {
              const dupErr = {
                code: '23505',
                message:
                  'duplicate key value violates unique constraint "pools_tournament_id_code_key"',
              };
              return {
                select: () => ({
                  single: () => Promise.resolve({ data: null, error: dupErr }),
                }),
                then: (resolve: (v: { error: typeof dupErr }) => unknown) =>
                  Promise.resolve(resolve({ error: dupErr })),
              };
            }
          }
        }

        const insertedRows = items.map((item) => {
          const row = {
            id: typeof item.id === 'string' ? item.id : nextId(),
            created_at: '2026-12-10T00:00:00Z',
            updated_at: '2026-12-10T00:00:00Z',
            ...(table === 'teams'
              ? {
                  player_1_name: '',
                  player_2_name: '',
                  slot_number: null,
                  manual_wins: null,
                  manual_losses: null,
                  manual_game_diff: null,
                  manual_rank: null,
                  override_note: null,
                }
              : {}),
            ...(table === 'matches'
              ? {
                  court_name: null,
                  team_a_id: null,
                  team_b_id: null,
                  team_a_placeholder: null,
                  team_b_placeholder: null,
                  score_a: null,
                  score_b: null,
                  winner_team_id: null,
                  status: 'scheduled',
                  is_manual_override: false,
                  override_reason: null,
                  sort_order: 0,
                }
              : {}),
            ...item,
          };
          getTableArray(table).push(row);
          return row;
        });

        return {
          select: () => ({
            single: () =>
              Promise.resolve({
                data: insertedRows[0] ? { ...insertedRows[0] } : null,
                error: null,
              }),
          }),
          then: (resolve: (v: { data: typeof insertedRows; error: null }) => unknown) =>
            Promise.resolve(resolve({ data: insertedRows, error: null })),
        };
      },

      update: (patch: Record<string, unknown>) => {
        const filters: Array<{ col: string; val: unknown }> = [];

        const applyUpdate = (): {
          rows: Array<Record<string, unknown>>;
          error: { code: string; message: string } | null;
        } => {
          const list = getTableArray(table);
          const matched = applyFilters(list, filters);

          if (table === 'pools' && typeof patch.code === 'string') {
            for (const row of matched) {
              const collision = store.pools.some(
                (p) =>
                  p.id !== row.id && p.tournament_id === row.tournament_id && p.code === patch.code,
              );
              if (collision) {
                return {
                  rows: [],
                  error: {
                    code: '23505',
                    message:
                      'duplicate key value violates unique constraint "pools_tournament_id_code_key"',
                  },
                };
              }
            }
          }

          const updated: Array<Record<string, unknown>> = [];
          for (let i = 0; i < list.length; i += 1) {
            const current = list[i];
            if (current && filters.every((f) => current[f.col] === f.val)) {
              const next = { ...current, ...patch };
              list[i] = next;
              updated.push({ ...next });
            }
          }
          return { rows: updated, error: null };
        };

        const chain = {
          eq: (col: string, val: unknown) => {
            filters.push({ col, val });
            return chain;
          },
          select: () => ({
            maybeSingle: () => {
              const res = applyUpdate();
              return Promise.resolve({ data: res.rows[0] ?? null, error: res.error });
            },
            single: () => {
              const res = applyUpdate();
              return Promise.resolve({
                data: res.rows[0] ?? null,
                error:
                  res.error ??
                  (res.rows[0] ? null : { code: 'PGRST116', message: 'Row not found' }),
              });
            },
          }),
          then: (resolve: (v: { error: { code: string; message: string } | null }) => unknown) => {
            const res = applyUpdate();
            return Promise.resolve(resolve({ error: res.error }));
          },
        };
        return chain;
      },

      delete: () => {
        const filters: Array<{ col: string; val: unknown }> = [];
        const chain = {
          eq: (col: string, val: unknown) => {
            filters.push({ col, val });
            return chain;
          },
          then: (resolve: (v: { error: null }) => unknown) => {
            const list = getTableArray(table);
            const removed = applyFilters(list, filters);
            const removedIds = new Set(removed.map((r) => r.id));

            for (let i = list.length - 1; i >= 0; i -= 1) {
              if (removedIds.has(list[i]?.id)) {
                list.splice(i, 1);
              }
            }

            if (table === 'pools') {
              store.matches = store.matches.filter((m) => !removedIds.has(m.pool_id));
              store.teams = store.teams.map((t) =>
                removedIds.has(t.pool_id) ? { ...t, pool_id: null } : t,
              );
            }

            return Promise.resolve(resolve({ error: null }));
          },
        };
        return chain;
      },
    };
  }

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: ADMIN_USER_ID, email: 'admin@example.com' } },
        error: null,
      }),
    },
    from: (table: string) => {
      if (table === 'admin_profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: ADMIN_PROFILE, error: null }),
            }),
          }),
        };
      }
      if (
        table === 'tournaments' ||
        table === 'pools' ||
        table === 'teams' ||
        table === 'matches'
      ) {
        return createTableClient(table);
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };
}

describe('Pool, Team & Match Admin Actions — Adversarial & Official 4-Pool Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('strictly rejects unauthenticated callers BEFORE any DB call across all 9 actions', async () => {
    const dbAccessSpy = vi.fn();

    createServerSupabaseClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      },
      from: (table: string) => {
        dbAccessSpy(table);
        throw new Error(`Unexpected DB access on ${table}`);
      },
    });

    const teamId = makeUuid('11111111', 1);
    const matchId = makeUuid('22222222', 1);

    const results = await Promise.all([
      upsertPoolAction({ tournament_id: TOURNAMENT_ID, code: 'A', name: 'POOL A', sort_order: 1 }),
      deletePoolAction({ poolId: POOL_A_ID }),
      upsertTeamAction({
        tournament_id: TOURNAMENT_ID,
        display_name: 'Tim A1',
        pool_id: POOL_A_ID,
      }),
      updateTeamManualStandingsAction({
        id: teamId,
        manual_wins: 2,
        manual_losses: 1,
        manual_game_diff: 3,
        manual_rank: 1,
        override_note: 'Manual',
      }),
      deleteTeamAction({ teamId }),
      generatePoolRoundRobinAction({ tournamentId: TOURNAMENT_ID, poolId: POOL_A_ID }),
      deletePoolMatchesAction({ tournamentId: TOURNAMENT_ID, poolId: POOL_A_ID }),
      saveMatchScoreAction({ matchId, scoreA: 4, scoreB: 2, status: 'completed' }),
      syncQualifiersToBracketAction({ tournamentId: TOURNAMENT_ID }),
      overrideMatchSlotAction({
        matchId,
        teamAId: teamId,
        teamBId: null,
        winnerTeamId: null,
        isManualOverride: true,
        overrideReason: 'Test',
      }),
    ]);

    for (const res of results) {
      expect(res).toEqual({ ok: false, error: copy.errors.unauthorized });
    }
    expect(dbAccessSpy).not.toHaveBeenCalled();
  });

  it('strictly rejects authenticated non-admin users BEFORE touching target tables across all 9 actions', async () => {
    const targetTableSpy = vi.fn();

    createServerSupabaseClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: 'non-admin-user', email: 'viewer@example.com' } },
          error: null,
        }),
      },
      from: (table: string) => {
        if (table === 'admin_profiles') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
              }),
            }),
          };
        }
        targetTableSpy(table);
        throw new Error(`Unexpected DB access on ${table}`);
      },
    });

    const teamId = makeUuid('11111111', 2);
    const matchId = makeUuid('22222222', 2);

    const results = await Promise.all([
      upsertPoolAction({ tournament_id: TOURNAMENT_ID, code: 'A', name: 'POOL A', sort_order: 1 }),
      deletePoolAction({ poolId: POOL_A_ID }),
      upsertTeamAction({
        tournament_id: TOURNAMENT_ID,
        display_name: 'Tim A1',
        pool_id: POOL_A_ID,
      }),
      updateTeamManualStandingsAction({
        id: teamId,
        manual_wins: 1,
        manual_losses: 0,
        manual_game_diff: 2,
        manual_rank: null,
        override_note: null,
      }),
      deleteTeamAction({ teamId }),
      generatePoolRoundRobinAction({ tournamentId: TOURNAMENT_ID, poolId: POOL_A_ID }),
      deletePoolMatchesAction({ tournamentId: TOURNAMENT_ID, poolId: POOL_A_ID }),
      saveMatchScoreAction({ matchId, scoreA: 4, scoreB: 1, status: 'completed' }),
      syncQualifiersToBracketAction({ tournamentId: TOURNAMENT_ID }),
      overrideMatchSlotAction({
        matchId,
        teamAId: teamId,
        teamBId: null,
        winnerTeamId: null,
        isManualOverride: true,
        overrideReason: 'Attempt',
      }),
    ]);

    for (const res of results) {
      expect(res).toEqual({ ok: false, error: copy.errors.unauthorized });
    }
    expect(targetTableSpy).not.toHaveBeenCalled();
  });

  it('handles pool unique code collisions cleanly and blocks deleting pools with completed matches unless force=true', async () => {
    const teamA1 = makeTeam(makeUuid('33333333', 1), POOL_A_ID, 'Tim A1', 1);
    const teamA2 = makeTeam(makeUuid('33333333', 2), POOL_A_ID, 'Tim A2', 2);
    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools: [makePool(POOL_A_ID, 'A', 1)],
      teams: [teamA1, teamA2],
      matches: [
        makeMatch({
          id: makeUuid('44444444', 1),
          stage: 'group',
          pool_id: POOL_A_ID,
          match_code: 'GRP-A-1',
          team_a_id: teamA1.id,
          team_b_id: teamA2.id,
          score_a: 4,
          score_b: 1,
          winner_team_id: teamA1.id,
          status: 'completed',
        }),
      ],
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    const duplicate = await upsertPoolAction({
      tournament_id: TOURNAMENT_ID,
      code: 'a',
      name: 'POOL A DUPLICATE',
      sort_order: 2,
    });
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) {
      expect(duplicate.error).toBe(copy.admin.actionErrors.poolCodeTaken);
      expect(duplicate.fieldErrors?.code).toBe(copy.admin.actionErrors.poolCodeTaken);
    }

    const blockedDelete = await deletePoolAction({ poolId: POOL_A_ID });
    expect(blockedDelete.ok).toBe(false);
    if (!blockedDelete.ok) {
      expect(blockedDelete.requiresConfirmation).toBe(true);
    }
    expect(store.pools).toHaveLength(1);

    const forcedDelete = await deletePoolAction({ poolId: POOL_A_ID, force: true });
    expect(forcedDelete).toEqual({
      ok: true,
      data: { deletedId: POOL_A_ID, deletedMatchCount: 1 },
    });
    expect(store.pools).toHaveLength(0);
    expect(store.matches).toHaveLength(0);
    expect(store.teams.every((t) => t.pool_id === null)).toBe(true);
  });

  it('supports 5-team pools, moving pools, manual standings override, and safe deleteTeamAction with force confirmation', async () => {
    const teamIds = [1, 2, 3, 4].map((n) => makeUuid('33333333', n));
    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools: [makePool(POOL_A_ID, 'A', 1), makePool(POOL_B_ID, 'B', 2)],
      teams: teamIds.map((id, idx) => makeTeam(id, POOL_A_ID, `Tim A${idx + 1}`, idx + 1)),
      matches: [
        makeMatch({
          id: makeUuid('44444444', 10),
          stage: 'group',
          pool_id: POOL_A_ID,
          match_code: 'GRP-A-1',
          team_a_id: teamIds[0]!,
          team_b_id: teamIds[1]!,
          score_a: 4,
          score_b: 2,
          winner_team_id: teamIds[0]!,
          status: 'completed',
        }),
      ],
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    const addedFifth = await upsertTeamAction({
      tournament_id: TOURNAMENT_ID,
      pool_id: POOL_A_ID,
      display_name: 'Tim A5',
      player_1_name: 'Rina',
      player_2_name: 'Sari',
    });
    expect(addedFifth.ok).toBe(true);
    if (addedFifth.ok) {
      expect(addedFifth.data.slot_number).toBe(5);
      expect(addedFifth.data.scheduleSyncedCount).toBe(9);

      const moved = await upsertTeamAction({
        id: addedFifth.data.id,
        tournament_id: TOURNAMENT_ID,
        pool_id: POOL_B_ID,
        display_name: 'Tim B1',
        player_1_name: 'Rina',
        player_2_name: 'Sari',
        slot_number: null,
      });
      expect(moved.ok).toBe(true);
      if (moved.ok) {
        expect(moved.data.pool_id).toBe(POOL_B_ID);
        expect(moved.data.slot_number).toBe(1);
        expect(moved.data.scheduleSyncedCount).toBe(0);
      }
    }

    const setManual = await updateTeamManualStandingsAction({
      id: teamIds[0]!,
      manual_wins: 3,
      manual_losses: 0,
      manual_game_diff: 8,
      manual_rank: 1,
      override_note: 'Keputusan resmi',
    });
    expect(setManual.ok).toBe(true);
    if (setManual.ok) {
      expect(setManual.data.manual_wins).toBe(3);
      expect(setManual.data.manual_rank).toBe(1);
    }

    const clearedManual = await updateTeamManualStandingsAction({
      id: teamIds[0]!,
      manual_wins: null,
      manual_losses: null,
      manual_game_diff: null,
      manual_rank: null,
      override_note: null,
    });
    expect(clearedManual.ok).toBe(true);
    if (clearedManual.ok) {
      expect(clearedManual.data.manual_wins).toBeNull();
      expect(clearedManual.data.manual_rank).toBeNull();
      expect(clearedManual.data.override_note).toBeNull();
    }

    const blockedTeamDelete = await deleteTeamAction({ teamId: teamIds[0]! });
    expect(blockedTeamDelete.ok).toBe(false);
    if (!blockedTeamDelete.ok) {
      expect(blockedTeamDelete.requiresConfirmation).toBe(true);
    }

    const forcedTeamDelete = await deleteTeamAction({ teamId: teamIds[0]!, force: true });
    expect(forcedTeamDelete).toEqual({
      ok: true,
      data: { deletedId: teamIds[0]!, resetMatchCount: 3 },
    });
    expect(store.matches[0]).toMatchObject({
      team_a_id: null,
      score_a: null,
      score_b: null,
      winner_team_id: null,
      status: 'scheduled',
    });
  });

  it('generates 6 round-robin matches for 4 teams, 10 matches for 5 teams, and skips existing fixtures idempotently', async () => {
    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools: [makePool(POOL_A_ID, 'A', 1), makePool(POOL_B_ID, 'B', 2)],
      teams: [
        ...[1, 2, 3, 4].map((n) => makeTeam(makeUuid('55555551', n), POOL_A_ID, `Tim A${n}`, n)),
        ...[1, 2, 3, 4, 5].map((n) => makeTeam(makeUuid('55555552', n), POOL_B_ID, `Tim B${n}`, n)),
      ],
      matches: [],
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    const genFour = await generatePoolRoundRobinAction({
      tournamentId: TOURNAMENT_ID,
      poolId: POOL_A_ID,
    });
    expect(genFour).toEqual({ ok: true, data: { insertedCount: 6, totalCount: 6 } });
    expect(store.matches.filter((m) => m.pool_id === POOL_A_ID)).toHaveLength(6);

    // Re-running must be strictly idempotent
    const genFourAgain = await generatePoolRoundRobinAction({
      tournamentId: TOURNAMENT_ID,
      poolId: POOL_A_ID,
    });
    expect(genFourAgain).toEqual({ ok: true, data: { insertedCount: 0, totalCount: 6 } });

    const genFive = await generatePoolRoundRobinAction({
      tournamentId: TOURNAMENT_ID,
      poolId: POOL_B_ID,
    });
    expect(genFive).toEqual({ ok: true, data: { insertedCount: 10, totalCount: 10 } });
    expect(store.matches.filter((m) => m.pool_id === POOL_B_ID)).toHaveLength(10);
  });

  it('deletes unplayed group fixtures cleanly, guards scored/completed fixtures unless force=true, and preserves other pools & knockout matches', async () => {
    const tA1 = makeTeam(makeUuid('55555561', 1), POOL_A_ID, 'Tim A1', 1);
    const tA2 = makeTeam(makeUuid('55555561', 2), POOL_A_ID, 'Tim A2', 2);
    const tB1 = makeTeam(makeUuid('55555562', 1), POOL_B_ID, 'Tim B1', 1);
    const tB2 = makeTeam(makeUuid('55555562', 2), POOL_B_ID, 'Tim B2', 2);

    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools: [makePool(POOL_A_ID, 'A', 1), makePool(POOL_B_ID, 'B', 2)],
      teams: [tA1, tA2, tB1, tB2],
      matches: [
        // Pool A: unplayed (scheduled + ongoing with null scores)
        makeMatch({
          id: makeUuid('44444461', 1),
          stage: 'group',
          pool_id: POOL_A_ID,
          match_code: 'GRP-A-1',
          team_a_id: tA1.id,
          team_b_id: tA2.id,
          status: 'scheduled',
        }),
        makeMatch({
          id: makeUuid('44444461', 2),
          stage: 'group',
          pool_id: POOL_A_ID,
          match_code: 'GRP-A-2',
          team_a_id: tA2.id,
          team_b_id: tA1.id,
          status: 'ongoing',
          score_a: null,
          score_b: null,
        }),
        // Pool B: one ongoing match with an entered score + one scheduled match
        makeMatch({
          id: makeUuid('44444462', 1),
          stage: 'group',
          pool_id: POOL_B_ID,
          match_code: 'GRP-B-1',
          team_a_id: tB1.id,
          team_b_id: tB2.id,
          status: 'ongoing',
          score_a: 2,
          score_b: 1,
        }),
        makeMatch({
          id: makeUuid('44444462', 2),
          stage: 'group',
          pool_id: POOL_B_ID,
          match_code: 'GRP-B-2',
          team_a_id: tB2.id,
          team_b_id: tB1.id,
          status: 'scheduled',
        }),
        // Knockout match must never be deleted by deletePoolMatchesAction
        makeMatch({
          id: makeUuid('44444463', 1),
          stage: 'qf',
          pool_id: null,
          match_code: 'QF-1',
          status: 'scheduled',
        }),
      ],
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    // 1. Unplayed Pool A fixtures delete cleanly without force
    const deleteA = await deletePoolMatchesAction({
      tournamentId: TOURNAMENT_ID,
      poolId: POOL_A_ID,
    });
    expect(deleteA).toEqual({ ok: true, data: { deletedCount: 2 } });
    expect(store.matches.filter((m) => m.pool_id === POOL_A_ID)).toHaveLength(0);
    expect(store.matches.filter((m) => m.pool_id === POOL_B_ID)).toHaveLength(2);
    expect(store.matches.filter((m) => m.stage === 'qf')).toHaveLength(1);

    // 2. Pool B has non-null scores -> blocked with requiresConfirmation unless force=true
    const blockedB = await deletePoolMatchesAction({
      tournamentId: TOURNAMENT_ID,
      poolId: POOL_B_ID,
    });
    expect(blockedB).toEqual({
      ok: false,
      requiresConfirmation: true,
      error: copy.admin.actionErrors.poolMatchesHaveScores,
    });
    expect(store.matches.filter((m) => m.pool_id === POOL_B_ID)).toHaveLength(2);

    // 3. Re-calling Pool B with force=true deletes all Pool B group fixtures while preserving QF-1
    const forcedB = await deletePoolMatchesAction({
      tournamentId: TOURNAMENT_ID,
      poolId: POOL_B_ID,
      force: true,
    });
    expect(forcedB).toEqual({ ok: true, data: { deletedCount: 2 } });
    expect(store.matches.filter((m) => m.pool_id === POOL_B_ID)).toHaveLength(0);
    expect(store.matches.filter((m) => m.stage === 'qf')).toHaveLength(1);
  });

  it('rejects tied knockout scores, propagates QF -> SF -> FINAL & 3RD, and enforces downstream conflict guard with locked slot preservation', async () => {
    const tA = makeTeam(makeUuid('66666666', 1), POOL_A_ID, 'Tim A1', 1);
    const tB = makeTeam(makeUuid('66666666', 2), POOL_B_ID, 'Tim B2', 2);
    const tC = makeTeam(makeUuid('66666666', 3), POOL_C_ID, 'Tim C1', 1);
    const tD = makeTeam(makeUuid('66666666', 4), POOL_D_ID, 'Tim D2', 2);

    const bracket = createKnockoutBracketRows();
    bracket[0]!.team_a_id = tA.id;
    bracket[0]!.team_b_id = tB.id;
    bracket[1]!.team_a_id = tC.id;
    bracket[1]!.team_b_id = tD.id;

    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools: [
        makePool(POOL_A_ID, 'A', 1),
        makePool(POOL_B_ID, 'B', 2),
        makePool(POOL_C_ID, 'C', 3),
        makePool(POOL_D_ID, 'D', 4),
      ],
      teams: [tA, tB, tC, tD],
      matches: bracket,
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    const findByCode = (code: string) => store.matches.find((m) => m.match_code === code)!;

    // 1. Reject tied completed knockout score
    const tieRes = await saveMatchScoreAction({
      matchId: findByCode('QF-1').id,
      scoreA: 3,
      scoreB: 3,
      status: 'completed',
    });
    expect(tieRes.ok).toBe(false);
    if (!tieRes.ok) {
      expect(tieRes.error).toBe(copy.validation.knockoutTieNotAllowed);
    }

    // 2. Complete QF-1 (tA wins) and QF-2 (tC wins) -> propagates to SF-1
    const qf1Save = await saveMatchScoreAction({
      matchId: findByCode('QF-1').id,
      scoreA: 4,
      scoreB: 1,
      status: 'completed',
    });
    expect(qf1Save.ok).toBe(true);
    expect(findByCode('SF-1').team_a_id).toBe(tA.id);

    const qf2Save = await saveMatchScoreAction({
      matchId: findByCode('QF-2').id,
      scoreA: 4,
      scoreB: 2,
      status: 'completed',
    });
    expect(qf2Save.ok).toBe(true);
    expect(findByCode('SF-1').team_b_id).toBe(tC.id);

    // 3. Complete SF-1 (tA wins, tC loses) -> propagates to FINAL.team_a_id & 3RD.team_a_id
    const sf1Save = await saveMatchScoreAction({
      matchId: findByCode('SF-1').id,
      scoreA: 4,
      scoreB: 2,
      status: 'completed',
    });
    expect(sf1Save.ok).toBe(true);
    expect(findByCode('FINAL').team_a_id).toBe(tA.id);
    expect(findByCode('3RD').team_a_id).toBe(tC.id);

    // Lock 3RD manually so we can also prove locked downstream slots are preserved on cascade reset
    findByCode('3RD').is_manual_override = true;
    findByCode('3RD').override_reason = 'Referee lock';

    // 4. Editing QF-1 to flip winner (tB wins) without confirmResetDownstream MUST stop with requiresConfirmation
    const blockedEdit = await saveMatchScoreAction({
      matchId: findByCode('QF-1').id,
      scoreA: 1,
      scoreB: 4,
      status: 'completed',
    });
    expect(blockedEdit.ok).toBe(false);
    if (!blockedEdit.ok) {
      expect(blockedEdit.requiresConfirmation).toBe(true);
      expect(blockedEdit.affectedMatchCodes).toEqual(['SF-1', 'FINAL', '3RD']);
      expect(blockedEdit.lockedMatchCodes).toEqual(['3RD']);
    }
    // Original QF-1 and SF-1 untouched
    expect(findByCode('QF-1').winner_team_id).toBe(tA.id);
    expect(findByCode('SF-1').status).toBe('completed');

    // 5. Re-submitting with confirmResetDownstream=true resets unlocked SF-1 & clears FINAL.team_a_id, while preserving locked 3RD
    const confirmedEdit = await saveMatchScoreAction({
      matchId: findByCode('QF-1').id,
      scoreA: 1,
      scoreB: 4,
      status: 'completed',
      confirmResetDownstream: true,
    });
    expect(confirmedEdit.ok).toBe(true);
    expect(findByCode('QF-1').winner_team_id).toBe(tB.id);
    expect(findByCode('SF-1')).toMatchObject({
      team_a_id: tB.id,
      team_b_id: tC.id,
      score_a: null,
      score_b: null,
      winner_team_id: null,
      status: 'scheduled',
    });
    expect(findByCode('FINAL').team_a_id).toBeNull();
    expect(findByCode('3RD').team_a_id).toBe(tC.id);
  });

  it('syncs 4-pool Winners and Runner-Ups directly into QF-1..QF-4 and respects is_manual_override unless overwriteLocked=true', async () => {
    const pools = [
      makePool(POOL_A_ID, 'A', 1),
      makePool(POOL_B_ID, 'B', 2),
      makePool(POOL_C_ID, 'C', 3),
      makePool(POOL_D_ID, 'D', 4),
    ];

    const teams: TeamRow[] = [];
    const groupMatches: MatchRow[] = [];
    const winners: Record<string, string> = {};
    const runnerUps: Record<string, string> = {};

    pools.forEach((pool, pIdx) => {
      const t1 = makeTeam(makeUuid('77777771', pIdx * 10 + 1), pool.id, `Juara ${pool.code}`, 1);
      const t2 = makeTeam(makeUuid('77777771', pIdx * 10 + 2), pool.id, `RU ${pool.code}`, 2);
      const t3 = makeTeam(makeUuid('77777771', pIdx * 10 + 3), pool.id, `Third ${pool.code}`, 3);
      teams.push(t1, t2, t3);
      winners[pool.code] = t1.id;
      runnerUps[pool.code] = t2.id;

      groupMatches.push(
        makeMatch({
          id: makeUuid('88888881', pIdx * 10 + 1),
          stage: 'group',
          pool_id: pool.id,
          match_code: `GRP-${pool.code}-1`,
          team_a_id: t1.id,
          team_b_id: t2.id,
          score_a: 4,
          score_b: 2,
          winner_team_id: t1.id,
          status: 'completed',
        }),
        makeMatch({
          id: makeUuid('88888881', pIdx * 10 + 2),
          stage: 'group',
          pool_id: pool.id,
          match_code: `GRP-${pool.code}-2`,
          team_a_id: t2.id,
          team_b_id: t3.id,
          score_a: 4,
          score_b: 1,
          winner_team_id: t2.id,
          status: 'completed',
        }),
      );
    });

    const bracket = createKnockoutBracketRows();
    // Lock QF-2 manually with custom teams
    bracket[1]!.is_manual_override = true;
    bracket[1]!.override_reason = 'Keputusan Wasit Utama';
    bracket[1]!.team_a_id = winners.A!;
    bracket[1]!.team_b_id = runnerUps.A!;

    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools,
      teams,
      matches: [...groupMatches, ...bracket],
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    const findByCode = (code: string) => store.matches.find((m) => m.match_code === code)!;

    // Sync with overwriteLocked: false -> preserves QF-2, populates QF-1, QF-3, QF-4
    const syncRes = await syncQualifiersToBracketAction({
      tournamentId: TOURNAMENT_ID,
      overwriteLocked: false,
    });
    expect(syncRes).toEqual({
      ok: true,
      data: {
        updatedCodes: ['QF-1', 'QF-3', 'QF-4'],
        skippedLockedCodes: ['QF-2'],
        pendingPoolCodes: [],
      },
    });
    expect(findByCode('QF-1')).toMatchObject({ team_a_id: winners.A, team_b_id: runnerUps.B });
    expect(findByCode('QF-2')).toMatchObject({
      team_a_id: winners.A,
      team_b_id: runnerUps.A,
      is_manual_override: true,
    });
    expect(findByCode('QF-3')).toMatchObject({ team_a_id: winners.B, team_b_id: runnerUps.A });
    expect(findByCode('QF-4')).toMatchObject({ team_a_id: winners.D, team_b_id: runnerUps.C });

    // Sync with overwriteLocked: true -> unlocks and updates QF-2 to Juara C vs RU D
    const syncOverwrite = await syncQualifiersToBracketAction({
      tournamentId: TOURNAMENT_ID,
      overwriteLocked: true,
    });
    expect(syncOverwrite).toEqual({
      ok: true,
      data: {
        updatedCodes: ['QF-2'],
        skippedLockedCodes: [],
        pendingPoolCodes: [],
      },
    });
    expect(findByCode('QF-2')).toMatchObject({
      team_a_id: winners.C,
      team_b_id: runnerUps.D,
      is_manual_override: false,
      override_reason: null,
    });
  });

  it('requires overrideReason when locking via overrideMatchSlotAction and guards downstream conflicts', async () => {
    const tA = makeTeam(makeUuid('66666661', 1), POOL_A_ID, 'Tim A1', 1);
    const tB = makeTeam(makeUuid('66666661', 2), POOL_B_ID, 'Tim B2', 2);
    const tC = makeTeam(makeUuid('66666661', 3), POOL_C_ID, 'Tim C1', 1);

    const bracket = createKnockoutBracketRows();
    bracket[0]!.team_a_id = tA.id;
    bracket[0]!.team_b_id = tB.id;
    bracket[0]!.winner_team_id = tA.id;
    bracket[0]!.status = 'completed';
    bracket[4]!.team_a_id = tA.id;
    bracket[4]!.team_b_id = tC.id;
    bracket[4]!.score_a = 4;
    bracket[4]!.score_b = 1;
    bracket[4]!.winner_team_id = tA.id;
    bracket[4]!.status = 'completed';

    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools: [makePool(POOL_A_ID, 'A', 1)],
      teams: [tA, tB, tC],
      matches: bracket,
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    const missingReason = await overrideMatchSlotAction({
      matchId: bracket[0]!.id,
      teamAId: tA.id,
      teamBId: tB.id,
      winnerTeamId: tB.id,
      isManualOverride: true,
      overrideReason: '   ',
    });
    expect(missingReason.ok).toBe(false);
    if (!missingReason.ok) {
      expect(missingReason.fieldErrors?.overrideReason).toBe(
        copy.validation.overrideReasonRequired,
      );
    }

    const blockedOverride = await overrideMatchSlotAction({
      matchId: bracket[0]!.id,
      teamAId: tA.id,
      teamBId: tB.id,
      winnerTeamId: tB.id,
      isManualOverride: true,
      overrideReason: 'Diskualifikasi resmi',
    });
    expect(blockedOverride.ok).toBe(false);
    if (!blockedOverride.ok) {
      expect(blockedOverride.requiresConfirmation).toBe(true);
      expect(blockedOverride.affectedMatchCodes).toContain('SF-1');
    }

    const confirmedOverride = await overrideMatchSlotAction({
      matchId: bracket[0]!.id,
      teamAId: tA.id,
      teamBId: tB.id,
      winnerTeamId: tB.id,
      isManualOverride: true,
      overrideReason: 'Diskualifikasi resmi',
      confirmResetDownstream: true,
    });
    expect(confirmedOverride.ok).toBe(true);
    expect(store.matches.find((m) => m.match_code === 'QF-1')).toMatchObject({
      winner_team_id: tB.id,
      is_manual_override: true,
      override_reason: 'Diskualifikasi resmi',
    });
    expect(store.matches.find((m) => m.match_code === 'SF-1')).toMatchObject({
      team_a_id: tB.id,
      status: 'scheduled',
      score_a: null,
      score_b: null,
      winner_team_id: null,
    });
  });

  it('auto-sorts pools alphanumerically by code and re-indexes contiguous sort_order on upsert and delete', async () => {
    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools: [],
      teams: [],
      matches: [],
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    const poolC = await upsertPoolAction({
      tournament_id: TOURNAMENT_ID,
      code: 'c',
      name: 'POOL C',
    });
    const poolA = await upsertPoolAction({
      tournament_id: TOURNAMENT_ID,
      code: 'A',
      name: 'POOL A',
    });
    const poolB = await upsertPoolAction({
      tournament_id: TOURNAMENT_ID,
      code: 'B',
      name: 'POOL B',
    });

    expect(poolC.ok && poolA.ok && poolB.ok).toBe(true);

    const ordered = [...store.pools].sort((a, b) => a.sort_order - b.sort_order);
    expect(ordered.map((p) => ({ code: p.code, sort_order: p.sort_order }))).toEqual([
      { code: 'A', sort_order: 1 },
      { code: 'B', sort_order: 2 },
      { code: 'C', sort_order: 3 },
    ]);

    if (poolB.ok) {
      const delB = await deletePoolAction({ poolId: poolB.data.id });
      expect(delB.ok).toBe(true);
    }

    const afterDelete = [...store.pools].sort((a, b) => a.sort_order - b.sort_order);
    expect(afterDelete.map((p) => ({ code: p.code, sort_order: p.sort_order }))).toEqual([
      { code: 'A', sort_order: 1 },
      { code: 'C', sort_order: 2 },
    ]);
  });

  it('automatically syncs unlocked unplayed QF slots on group score save, manual standings update, and pool fixture reset while protecting locked and scored QF matches', async () => {
    const pools = [makePool(POOL_A_ID, 'A', 1), makePool(POOL_B_ID, 'B', 2)];
    const tA1 = makeTeam(makeUuid('77777791', 1), POOL_A_ID, 'Tim A1', 1);
    const tA2 = makeTeam(makeUuid('77777791', 2), POOL_A_ID, 'Tim A2', 2);
    const tB1 = makeTeam(makeUuid('77777792', 1), POOL_B_ID, 'Tim B1', 1);
    const tB2 = makeTeam(makeUuid('77777792', 2), POOL_B_ID, 'Tim B2', 2);

    const groupMatchA = makeMatch({
      id: makeUuid('88888891', 1),
      stage: 'group',
      pool_id: POOL_A_ID,
      match_code: 'GRP-A-1',
      team_a_id: tA1.id,
      team_b_id: tA2.id,
      status: 'scheduled',
    });

    const bracket = createKnockoutBracketRows();
    // Lock QF-3 manually so auto-sync must NOT touch QF-3
    bracket[2]!.is_manual_override = true;
    bracket[2]!.override_reason = 'Keputusan wasit';
    bracket[2]!.team_a_id = tB2.id;
    bracket[2]!.team_b_id = tA1.id;

    // Mark QF-2 with an ongoing score so auto-sync must NOT touch QF-2 either
    bracket[1]!.status = 'ongoing';
    bracket[1]!.score_a = 2;
    bracket[1]!.score_b = 1;
    bracket[1]!.team_a_id = tA1.id;
    bracket[1]!.team_b_id = tB1.id;

    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools,
      teams: [tA1, tA2, tB1, tB2],
      matches: [groupMatchA, ...bracket],
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    const findByCode = (code: string) => store.matches.find((m) => m.match_code === code)!;

    // 1. Saving a group score in Pool A auto-populates QF-1.team_a_id (Juara A) without manual sync
    const saveGroupRes = await saveMatchScoreAction({
      matchId: groupMatchA.id,
      scoreA: 4,
      scoreB: 1,
      status: 'completed',
    });
    expect(saveGroupRes.ok).toBe(true);
    expect(findByCode('QF-1').team_a_id).toBe(tA1.id);
    expect(findByCode('QF-1').team_b_id).toBeNull();
    // Locked QF-3 and scored QF-2 remain strictly untouched
    expect(findByCode('QF-3')).toMatchObject({
      team_a_id: tB2.id,
      team_b_id: tA1.id,
      is_manual_override: true,
    });
    expect(findByCode('QF-2')).toMatchObject({
      team_a_id: tA1.id,
      team_b_id: tB1.id,
      score_a: 2,
      score_b: 1,
    });

    // 2. Updating manual standings on Pool B auto-populates QF-1.team_b_id (Runner-Up B)
    const manualRes = await updateTeamManualStandingsAction({
      id: tB1.id,
      manual_wins: 2,
      manual_losses: 0,
      manual_game_diff: 4,
      manual_rank: 1,
      override_note: 'Manual B1',
    });
    expect(manualRes.ok).toBe(true);
    expect(findByCode('QF-1').team_a_id).toBe(tA1.id);
    expect(findByCode('QF-1').team_b_id).toBe(tB2.id);

    // 3. Clearing Pool A group fixtures returns Pool A to zero activity -> clears unlocked QF-1.team_a_id to null
    const resetPoolARes = await deletePoolMatchesAction({
      tournamentId: TOURNAMENT_ID,
      poolId: POOL_A_ID,
      force: true,
    });
    expect(resetPoolARes.ok).toBe(true);
    expect(findByCode('QF-1').team_a_id).toBeNull();
    expect(findByCode('QF-1').team_b_id).toBe(tB2.id);
    // Locked QF-3 still untouched
    expect(findByCode('QF-3').team_b_id).toBe(tA1.id);
  });

  it('auto-regenerates balanced 10-match schedule when adding 5th team to unplayed 4-team pool and skips pools with 0 fixtures', async () => {
    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools: [makePool(POOL_A_ID, 'A', 1), makePool(POOL_B_ID, 'B', 2)],
      teams: [
        ...[1, 2, 3, 4].map((n) => makeTeam(makeUuid('55556111', n), POOL_A_ID, `Tim A${n}`, n)),
        ...[1, 2].map((n) => makeTeam(makeUuid('55556112', n), POOL_B_ID, `Tim B${n}`, n)),
      ],
      matches: [],
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    // Pool B has 0 fixtures -> adding a 3rd team must NOT prematurely generate fixtures
    const addedB3 = await upsertTeamAction({
      tournament_id: TOURNAMENT_ID,
      pool_id: POOL_B_ID,
      display_name: 'Tim B3',
      player_1_name: 'B3 P1',
      player_2_name: 'B3 P2',
    });
    expect(addedB3.ok).toBe(true);
    if (addedB3.ok) {
      expect(addedB3.data.scheduleSyncedCount).toBe(0);
    }
    expect(store.matches.filter((m) => m.pool_id === POOL_B_ID)).toHaveLength(0);

    // Generate 6 unplayed fixtures for Pool A (4 teams)
    const genA = await generatePoolRoundRobinAction({
      tournamentId: TOURNAMENT_ID,
      poolId: POOL_A_ID,
    });
    expect(genA).toEqual({ ok: true, data: { insertedCount: 6, totalCount: 6 } });

    // Adding a 5th team to Pool A (all 6 fixtures still scheduled/unplayed) regenerates 10 balanced matches
    const addedA5 = await upsertTeamAction({
      tournament_id: TOURNAMENT_ID,
      pool_id: POOL_A_ID,
      display_name: 'Tim A5',
      player_1_name: 'A5 P1',
      player_2_name: 'A5 P2',
    });
    expect(addedA5.ok).toBe(true);
    if (addedA5.ok) {
      expect(addedA5.data.scheduleSyncedCount).toBe(4);
    }

    const poolAMatches = store.matches
      .filter((m) => m.pool_id === POOL_A_ID && m.stage === 'group')
      .sort((a, b) => a.sort_order - b.sort_order);
    expect(poolAMatches).toHaveLength(10);
    expect(poolAMatches.map((m) => m.match_code)).toEqual([
      'GRP-A-1',
      'GRP-A-2',
      'GRP-A-3',
      'GRP-A-4',
      'GRP-A-5',
      'GRP-A-6',
      'GRP-A-7',
      'GRP-A-8',
      'GRP-A-9',
      'GRP-A-10',
    ]);
    // Verify balanced 5-round bye rotation: no team plays twice in the same 2-match round
    for (let roundIdx = 0; roundIdx < 5; roundIdx += 1) {
      const m1 = poolAMatches[roundIdx * 2]!;
      const m2 = poolAMatches[roundIdx * 2 + 1]!;
      const roundTeamIds = new Set([m1.team_a_id, m1.team_b_id, m2.team_a_id, m2.team_b_id]);
      expect(roundTeamIds.size).toBe(4);
    }
  });

  it('preserves existing scores & appends ONLY missing GRP-A-7..10 when adding 5th team or healing out-of-sync pool', async () => {
    const teamAIds = [1, 2, 3, 4].map((n) => makeUuid('55556221', n));
    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools: [makePool(POOL_A_ID, 'A', 1), makePool(POOL_B_ID, 'B', 2)],
      teams: teamAIds.map((id, idx) => makeTeam(id, POOL_A_ID, `Tim A${idx + 1}`, idx + 1)),
      matches: [],
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    // Generate initial 6 fixtures for 4 teams in Pool A
    const genA = await generatePoolRoundRobinAction({
      tournamentId: TOURNAMENT_ID,
      poolId: POOL_A_ID,
    });
    expect(genA).toEqual({ ok: true, data: { insertedCount: 6, totalCount: 6 } });

    const originalSixIds = store.matches.map((m) => m.id);
    // Record a completed score on Match 1 so Pool A has live activity
    const firstMatch = store.matches[0]!;
    firstMatch.score_a = 4;
    firstMatch.score_b = 1;
    firstMatch.winner_team_id = firstMatch.team_a_id;
    firstMatch.status = 'completed';

    // Moving a team that already has a recorded score out of Pool A must be blocked
    const blockedMove = await upsertTeamAction({
      id: firstMatch.team_a_id!,
      tournament_id: TOURNAMENT_ID,
      pool_id: POOL_B_ID,
      display_name: 'Tim A1',
      player_1_name: 'Tim A1 P1',
      player_2_name: 'Tim A1 P2',
    });
    expect(blockedMove).toEqual({
      ok: false,
      error: copy.admin.actionErrors.cannotMoveScoredTeam,
    });

    // Adding a 5th team appends ONLY GRP-A-7..10 and keeps all 6 original rows & Match 1 score untouched
    const addedA5 = await upsertTeamAction({
      tournament_id: TOURNAMENT_ID,
      pool_id: POOL_A_ID,
      display_name: 'Tim A5',
      player_1_name: 'A5 P1',
      player_2_name: 'A5 P2',
    });
    expect(addedA5.ok).toBe(true);
    if (addedA5.ok) {
      expect(addedA5.data.scheduleSyncedCount).toBe(4);
    }

    const afterAddMatches = store.matches
      .filter((m) => m.pool_id === POOL_A_ID && m.stage === 'group')
      .sort((a, b) => a.sort_order - b.sort_order);
    expect(afterAddMatches).toHaveLength(10);
    expect(afterAddMatches.slice(0, 6).map((m) => m.id)).toEqual(originalSixIds);
    expect(afterAddMatches[0]).toMatchObject({
      id: firstMatch.id,
      score_a: 4,
      score_b: 1,
      status: 'completed',
    });
    expect(afterAddMatches.slice(6).map((m) => m.match_code)).toEqual([
      'GRP-A-7',
      'GRP-A-8',
      'GRP-A-9',
      'GRP-A-10',
    ]);

    // Simulate a legacy out-of-sync pool (5 teams with only the 6 old matches) -> generatePoolRoundRobinAction heals it
    store.matches = store.matches.filter((m) => originalSixIds.includes(m.id));
    expect(store.matches).toHaveLength(6);

    const healed = await generatePoolRoundRobinAction({
      tournamentId: TOURNAMENT_ID,
      poolId: POOL_A_ID,
    });
    expect(healed).toEqual({ ok: true, data: { insertedCount: 4, totalCount: 10 } });

    const healedMatches = store.matches
      .filter((m) => m.pool_id === POOL_A_ID && m.stage === 'group')
      .sort((a, b) => a.sort_order - b.sort_order);
    expect(healedMatches).toHaveLength(10);
    expect(healedMatches[0]).toMatchObject({
      id: firstMatch.id,
      score_a: 4,
      score_b: 1,
      status: 'completed',
    });
    expect(healedMatches.slice(6).map((m) => m.match_code)).toEqual([
      'GRP-A-7',
      'GRP-A-8',
      'GRP-A-9',
      'GRP-A-10',
    ]);
  });

  it('auto-promotes scheduled matches when scores are entered without changing status, preserves explicit resets, and hydrates derived QF teams', async () => {
    const pools = [makePool(POOL_A_ID, 'A', 1), makePool(POOL_B_ID, 'B', 2)];
    const tA1 = makeTeam(makeUuid('55556331', 1), POOL_A_ID, 'Tim A1', 1);
    const tA2 = makeTeam(makeUuid('55556331', 2), POOL_A_ID, 'Tim A2', 2);
    const tB1 = makeTeam(makeUuid('55556332', 1), POOL_B_ID, 'Tim B1', 1);
    const tB2 = makeTeam(makeUuid('55556332', 2), POOL_B_ID, 'Tim B2', 2);

    const groupMatchA = makeMatch({
      id: makeUuid('88886331', 1),
      stage: 'group',
      pool_id: POOL_A_ID,
      match_code: 'GRP-A-1',
      team_a_id: tA1.id,
      team_b_id: tA2.id,
      race_to: 4,
      status: 'scheduled',
    });
    const groupMatchB = makeMatch({
      id: makeUuid('88886332', 1),
      stage: 'group',
      pool_id: POOL_B_ID,
      match_code: 'GRP-B-1',
      team_a_id: tB1.id,
      team_b_id: tB2.id,
      score_a: 4,
      score_b: 1,
      winner_team_id: tB1.id,
      race_to: 4,
      status: 'completed',
    });

    const bracket = createKnockoutBracketRows();
    const store: MemoryStore = {
      tournaments: [createBaseTournament()],
      pools,
      teams: [tA1, tA2, tB1, tB2],
      matches: [groupMatchA, groupMatchB, ...bracket],
    };
    createServerSupabaseClientMock.mockResolvedValue(createInMemorySupabase(store));

    // 1. Entering partial live score 2-1 while status is still 'scheduled' promotes to 'ongoing' instead of wiping scores
    const liveSave = await saveMatchScoreAction({
      matchId: groupMatchA.id,
      scoreA: 2,
      scoreB: 1,
      status: 'scheduled',
    });
    expect(liveSave.ok).toBe(true);
    if (liveSave.ok) {
      expect(liveSave.data.match).toMatchObject({
        status: 'ongoing',
        score_a: 2,
        score_b: 1,
        winner_team_id: null,
      });
    }

    // 2. Explicitly switching an 'ongoing' match back to 'scheduled' resets scores to null
    const resetSave = await saveMatchScoreAction({
      matchId: groupMatchA.id,
      scoreA: 2,
      scoreB: 1,
      status: 'scheduled',
    });
    expect(resetSave.ok).toBe(true);
    if (resetSave.ok) {
      expect(resetSave.data.match).toMatchObject({
        status: 'scheduled',
        score_a: null,
        score_b: null,
        winner_team_id: null,
      });
    }

    // 3. Entering final score 4-1 on a 'scheduled' race_to=4 match auto-promotes to 'completed' and sets winner
    const autoCompleteSave = await saveMatchScoreAction({
      matchId: groupMatchA.id,
      scoreA: 4,
      scoreB: 1,
      status: 'scheduled',
    });
    expect(autoCompleteSave.ok).toBe(true);
    if (autoCompleteSave.ok) {
      expect(autoCompleteSave.data.match).toMatchObject({
        status: 'completed',
        score_a: 4,
        score_b: 1,
        winner_team_id: tA1.id,
      });
    }

    // 4. Even if QF-1 DB row still had null team_a_id/team_b_id, saving a score hydrates derived qualifiers cleanly
    const qf1 = store.matches.find((m) => m.match_code === 'QF-1')!;
    qf1.team_a_id = null;
    qf1.team_b_id = null;

    const hydratedQfSave = await saveMatchScoreAction({
      matchId: qf1.id,
      scoreA: 4,
      scoreB: 2,
      status: 'scheduled',
    });
    expect(hydratedQfSave.ok).toBe(true);
    if (hydratedQfSave.ok) {
      expect(hydratedQfSave.data.match).toMatchObject({
        team_a_id: tA1.id,
        team_b_id: tB2.id,
        score_a: 4,
        score_b: 2,
        winner_team_id: tA1.id,
        status: 'completed',
      });
    }
  });
});
