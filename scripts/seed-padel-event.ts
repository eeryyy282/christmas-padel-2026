import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import type { Database, MatchStage, RulesConfig } from '../src/lib/supabase/types';

export interface RundownSeedItem {
  sort_order: number;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  title: string;
  details: string;
  area_court: string;
  pic: string;
}

export interface PoolSeedItem {
  code: string;
  name: string;
  sort_order: number;
}

export interface KnockoutMatchSeedItem {
  match_code: string;
  stage: Exclude<MatchStage, 'group'>;
  label: string;
  court_name: string;
  race_to: number;
  team_a_placeholder: string;
  team_b_placeholder: string;
  sort_order: number;
}

export const DEFAULT_RULES_CONFIG: RulesConfig = {
  group_race_to: 4,
  playoff_race_to: 3,
  qf_race_to: 4,
  sf_race_to: 5,
  third_place_race_to: 5,
  final_race_to: 6,
  golden_point: true,
};

export const TOURNAMENT_SEED = {
  slug: 'padel-reserve-mini-tournament-2026-12-12',
  title: 'Mini Turnamen Padel',
  venue: 'Padel Reserve',
  event_date: '2026-12-12',
  time_range_label: '12.00 - 20.20 WIB',
  format_label: 'Round Robin + Knockout (4 Court)',
  court_count: 4,
  rules_config: DEFAULT_RULES_CONFIG,
  is_active: true,
} as const;

export function computeDurationMinutes(startTime: string, endTime: string): number {
  const [startHours = 0, startMinutes = 0] = startTime.split(':').map(Number);
  const [endHours = 0, endMinutes = 0] = endTime.split(':').map(Number);
  return endHours * 60 + endMinutes - (startHours * 60 + startMinutes);
}

function createRundownSeed(
  sort_order: number,
  start_time: string,
  end_time: string,
  title: string,
  details: string,
  area_court: string,
  pic: string,
): RundownSeedItem {
  return {
    sort_order,
    start_time,
    end_time,
    duration_minutes: computeDurationMinutes(start_time, end_time),
    title,
    details,
    area_court,
    pic,
  };
}

export const RUNDOWN_SEEDS: readonly RundownSeedItem[] = [
  createRundownSeed(
    1,
    '12:00',
    '12:40',
    'Registrasi Ulang & Check-in',
    'Verifikasi peserta, pembagian gelang/nomor pasangan, dan konfirmasi pool.',
    'Lobby / Meja Registrasi',
    'Tim Registrasi',
  ),
  createRundownSeed(
    2,
    '12:40',
    '12:55',
    'Opening, Briefing & Warm-up',
    'Sambutan pembuka, penjelasan peraturan race-to & golden point, serta pemanasan.',
    'Court 1 - 4',
    'MC & Head Referee',
  ),
  createRundownSeed(
    3,
    '12:55',
    '13:00',
    'Persiapan Masuk Lapangan',
    'Pemanggilan pasangan sesi 1 menuju lapangan masing-masing.',
    'Court 1 - 4',
    'Court Marshall',
  ),
  createRundownSeed(
    4,
    '13:00',
    '14:45',
    'Babak Penyisihan - Sesi 1 (GRUP A, B, C dan D)',
    'Pertandingan round-robin Grup A, B, C, dan D (Race to 4, Golden Point).',
    'Court 1 - 4',
    'Scorekeeper & Wasit',
  ),
  createRundownSeed(
    5,
    '14:45',
    '16:00',
    'Babak Penyisihan - Sesi 2 (GRUP E & F)',
    'Pertandingan round-robin Grup E dan F (Race to 4, Golden Point).',
    'Court 1 - 4',
    'Scorekeeper & Wasit',
  ),
  createRundownSeed(
    6,
    '16:00',
    '16:20',
    'Door Prize dan Pengisian Bracket Knockout',
    'Pembagian door prize dan rekapitulasi klasemen akhir fase grup ke bagan knockout.',
    'Area Lounge',
    'MC & Panitia Pertandingan',
  ),
  createRundownSeed(
    7,
    '16:20',
    '17:15',
    'Babak Penyisihan - Grup Runner Up',
    'Play-Off 6 Runner-Up grup (PO-1, PO-2, PO-3; Race to 3) memperebutkan 2 tiket terbaik ke 8 Besar.',
    'Court 1 - 3',
    'Scorekeeper & Wasit',
  ),
  createRundownSeed(
    8,
    '17:15',
    '18:00',
    'Istirahat, Refreshment & Pengumuman 8 Besar',
    'Waktu istirahat peserta, konsumsi, dan pengumuman resmi bagan Quarter Final.',
    'Area Lounge',
    'Panitia & Head Referee',
  ),
  createRundownSeed(
    9,
    '18:00',
    '18:30',
    'Babak Quarter Final (8 Besar)',
    'Pertandingan QF-1 sampai QF-4 secara serentak (Race to 4, Golden Point).',
    'Court 1 - 4',
    'Scorekeeper & Wasit',
  ),
  createRundownSeed(
    10,
    '18:30',
    '19:00',
    'Babak Semi Final (4 Besar)',
    'Pertandingan SF-1 dan SF-2 (Race to 5, Golden Point).',
    'Court 1 - 2',
    'Scorekeeper & Wasit',
  ),
  createRundownSeed(
    11,
    '19:00',
    '20:00',
    'FINAL & Perebutan Juara 3',
    'Perebutan Juara 3 (Race to 5) dan Grand Final (Race to 6, Golden Point).',
    'Court 1 - 2',
    'Head Referee & Wasit',
  ),
  createRundownSeed(
    12,
    '20:00',
    '20:20',
    'Awarding, Foto Bersama & Closing',
    'Penyerahan trofi Juara 1, 2, dan 3, sesi foto bersama, dan penutupan acara.',
    'Center Court / Podium',
    'MC & Panitia',
  ),
];

export const POOL_SEEDS: readonly PoolSeedItem[] = [
  { code: 'A', name: 'POOL A', sort_order: 1 },
  { code: 'B', name: 'POOL B', sort_order: 2 },
  { code: 'C', name: 'POOL C', sort_order: 3 },
  { code: 'D', name: 'POOL D', sort_order: 4 },
  { code: 'E', name: 'POOL E', sort_order: 5 },
  { code: 'F', name: 'POOL F', sort_order: 6 },
];

export const TEAM_SLOTS_PER_POOL = [1, 2, 3, 4] as const;

export function buildPlaceholderTeamName(poolCode: string, slotNumber: number): string {
  return `Tim ${poolCode}${slotNumber}`;
}

export const KNOCKOUT_MATCH_SEEDS: readonly KnockoutMatchSeedItem[] = [
  {
    match_code: 'PO-1',
    stage: 'playoff',
    label: 'MATCH PO-1',
    court_name: 'Court 1',
    race_to: DEFAULT_RULES_CONFIG.playoff_race_to,
    team_a_placeholder: 'RU Grup A',
    team_b_placeholder: 'RU Grup B',
    sort_order: 1,
  },
  {
    match_code: 'PO-2',
    stage: 'playoff',
    label: 'MATCH PO-2',
    court_name: 'Court 2',
    race_to: DEFAULT_RULES_CONFIG.playoff_race_to,
    team_a_placeholder: 'RU Grup C',
    team_b_placeholder: 'RU Grup D',
    sort_order: 2,
  },
  {
    match_code: 'PO-3',
    stage: 'playoff',
    label: 'MATCH PO-3',
    court_name: 'Court 3',
    race_to: DEFAULT_RULES_CONFIG.playoff_race_to,
    team_a_placeholder: 'RU Grup E',
    team_b_placeholder: 'RU Grup F',
    sort_order: 3,
  },
  {
    match_code: 'QF-1',
    stage: 'qf',
    label: 'QUARTER FINAL 1',
    court_name: 'Court 1',
    race_to: DEFAULT_RULES_CONFIG.qf_race_to,
    team_a_placeholder: 'Juara Grup #1',
    team_b_placeholder: 'Pemenang PO #1',
    sort_order: 4,
  },
  {
    match_code: 'QF-2',
    stage: 'qf',
    label: 'QUARTER FINAL 2',
    court_name: 'Court 2',
    race_to: DEFAULT_RULES_CONFIG.qf_race_to,
    team_a_placeholder: 'Juara Grup #4',
    team_b_placeholder: 'Juara Grup #5',
    sort_order: 5,
  },
  {
    match_code: 'QF-3',
    stage: 'qf',
    label: 'QUARTER FINAL 3',
    court_name: 'Court 3',
    race_to: DEFAULT_RULES_CONFIG.qf_race_to,
    team_a_placeholder: 'Juara Grup #3',
    team_b_placeholder: 'Juara Grup #6',
    sort_order: 6,
  },
  {
    match_code: 'QF-4',
    stage: 'qf',
    label: 'QUARTER FINAL 4',
    court_name: 'Court 4',
    race_to: DEFAULT_RULES_CONFIG.qf_race_to,
    team_a_placeholder: 'Juara Grup #2',
    team_b_placeholder: 'Pemenang PO #2',
    sort_order: 7,
  },
  {
    match_code: 'SF-1',
    stage: 'sf',
    label: 'SEMI FINAL 1',
    court_name: 'Court 1',
    race_to: DEFAULT_RULES_CONFIG.sf_race_to,
    team_a_placeholder: 'Pemenang QF-1',
    team_b_placeholder: 'Pemenang QF-2',
    sort_order: 8,
  },
  {
    match_code: 'SF-2',
    stage: 'sf',
    label: 'SEMI FINAL 2',
    court_name: 'Court 2',
    race_to: DEFAULT_RULES_CONFIG.sf_race_to,
    team_a_placeholder: 'Pemenang QF-3',
    team_b_placeholder: 'Pemenang QF-4',
    sort_order: 9,
  },
  {
    match_code: '3RD',
    stage: 'third_place',
    label: 'PEREBUTAN JUARA 3',
    court_name: 'Court 2',
    race_to: DEFAULT_RULES_CONFIG.third_place_race_to,
    team_a_placeholder: 'Kalah SF-1',
    team_b_placeholder: 'Kalah SF-2',
    sort_order: 10,
  },
  {
    match_code: 'FINAL',
    stage: 'final',
    label: 'GRAND FINAL',
    court_name: 'Court 1',
    race_to: DEFAULT_RULES_CONFIG.final_race_to,
    team_a_placeholder: 'Pemenang SF-1',
    team_b_placeholder: 'Pemenang SF-2',
    sort_order: 11,
  },
];

function loadEnvironmentFiles(): void {
  const cwd = process.cwd();
  const envLocalPath = resolve(cwd, '.env.local');
  const envPath = resolve(cwd, '.env');

  if (existsSync(envLocalPath)) {
    loadDotenv({ path: envLocalPath, override: false });
  }
  if (existsSync(envPath)) {
    loadDotenv({ path: envPath, override: false });
  }
}

function getSeedSupabaseClient() {
  loadEnvironmentFiles();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      '[SEED_ENV_ERROR] NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in the environment or .env.local.',
    );
  }

  return createClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

async function seedPadelEvent(options: { reset: boolean }): Promise<void> {
  const supabase = getSeedSupabaseClient();

  if (options.reset) {
    console.info(
      `[SEED] Reset requested. Removing existing tournament '${TOURNAMENT_SEED.slug}'...`,
    );
    const { error: deleteError } = await supabase
      .from('tournaments')
      .delete()
      .eq('slug', TOURNAMENT_SEED.slug);

    if (deleteError) {
      throw new Error(
        `[SEED_RESET_ERROR] Failed to delete existing tournament: ${deleteError.message}`,
      );
    }
  }

  console.info(`[SEED] Upserting tournament '${TOURNAMENT_SEED.slug}'...`);
  const { data: tournament, error: tournamentError } = await supabase
    .from('tournaments')
    .upsert(
      {
        slug: TOURNAMENT_SEED.slug,
        title: TOURNAMENT_SEED.title,
        venue: TOURNAMENT_SEED.venue,
        event_date: TOURNAMENT_SEED.event_date,
        time_range_label: TOURNAMENT_SEED.time_range_label,
        format_label: TOURNAMENT_SEED.format_label,
        court_count: TOURNAMENT_SEED.court_count,
        rules_config: TOURNAMENT_SEED.rules_config,
        is_active: TOURNAMENT_SEED.is_active,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'slug' },
    )
    .select('id, slug')
    .single();

  if (tournamentError || !tournament) {
    throw new Error(
      `[SEED_TOURNAMENT_ERROR] Failed to upsert tournament: ${tournamentError?.message ?? 'No row returned'}`,
    );
  }

  const tournamentId = tournament.id;

  // 1. Seed 12 rundown items idempotently by sort_order
  const { data: existingRundown, error: existingRundownError } = await supabase
    .from('rundown_items')
    .select('id, sort_order')
    .eq('tournament_id', tournamentId);

  if (existingRundownError) {
    throw new Error(
      `[SEED_RUNDOWN_ERROR] Failed to read existing rundown: ${existingRundownError.message}`,
    );
  }

  const existingRundownByOrder = new Map<number, string>(
    (existingRundown ?? []).map((item) => [item.sort_order, item.id]),
  );

  const rundownToInsert: Database['public']['Tables']['rundown_items']['Insert'][] = [];

  for (const item of RUNDOWN_SEEDS) {
    const existingId = existingRundownByOrder.get(item.sort_order);
    const payload = {
      tournament_id: tournamentId,
      sort_order: item.sort_order,
      start_time: `${item.start_time}:00`,
      end_time: `${item.end_time}:00`,
      duration_minutes: item.duration_minutes,
      title: item.title,
      details: item.details,
      area_court: item.area_court,
      pic: item.pic,
      updated_at: new Date().toISOString(),
    };

    if (existingId) {
      const { error: updateError } = await supabase
        .from('rundown_items')
        .update(payload)
        .eq('id', existingId);
      if (updateError) {
        throw new Error(
          `[SEED_RUNDOWN_ERROR] Failed to update rundown item #${item.sort_order}: ${updateError.message}`,
        );
      }
    } else {
      rundownToInsert.push({ ...payload, status: 'pending' });
    }
  }

  if (rundownToInsert.length > 0) {
    const { error: insertRundownError } = await supabase
      .from('rundown_items')
      .insert(rundownToInsert);
    if (insertRundownError) {
      throw new Error(
        `[SEED_RUNDOWN_ERROR] Failed to insert rundown items: ${insertRundownError.message}`,
      );
    }
  }

  console.info(
    `[SEED] Rundown synced (${RUNDOWN_SEEDS.length} items total; ${rundownToInsert.length} newly inserted).`,
  );

  // 2. Seed 6 pools idempotently by (tournament_id, code)
  const { data: pools, error: poolsError } = await supabase
    .from('pools')
    .upsert(
      POOL_SEEDS.map((pool) => ({
        tournament_id: tournamentId,
        code: pool.code,
        name: pool.name,
        sort_order: pool.sort_order,
      })),
      { onConflict: 'tournament_id,code' },
    )
    .select('id, code, sort_order');

  if (poolsError || !pools) {
    throw new Error(
      `[SEED_POOLS_ERROR] Failed to upsert pools: ${poolsError?.message ?? 'No rows returned'}`,
    );
  }

  const poolIdByCode = new Map<string, string>(pools.map((pool) => [pool.code, pool.id]));
  console.info(`[SEED] Pools synced (${pools.length} pools).`);

  // 3. Seed 4 editable placeholder pairs per pool (24 total) without overwriting edited team names
  const { data: existingTeams, error: existingTeamsError } = await supabase
    .from('teams')
    .select('id, pool_id, slot_number')
    .eq('tournament_id', tournamentId);

  if (existingTeamsError) {
    throw new Error(
      `[SEED_TEAMS_ERROR] Failed to read existing teams: ${existingTeamsError.message}`,
    );
  }

  const existingTeamKeys = new Set<string>(
    (existingTeams ?? [])
      .filter((team) => team.pool_id !== null && team.slot_number !== null)
      .map((team) => `${team.pool_id}:${team.slot_number}`),
  );

  const teamsToInsert: Database['public']['Tables']['teams']['Insert'][] = [];

  for (const pool of POOL_SEEDS) {
    const poolId = poolIdByCode.get(pool.code);
    if (!poolId) {
      throw new Error(`[SEED_TEAMS_ERROR] Missing pool ID for pool code '${pool.code}'.`);
    }

    for (const slotNumber of TEAM_SLOTS_PER_POOL) {
      const slotKey = `${poolId}:${slotNumber}`;
      if (!existingTeamKeys.has(slotKey)) {
        teamsToInsert.push({
          tournament_id: tournamentId,
          pool_id: poolId,
          display_name: buildPlaceholderTeamName(pool.code, slotNumber),
          player_1_name: '',
          player_2_name: '',
          slot_number: slotNumber,
        });
      }
    }
  }

  if (teamsToInsert.length > 0) {
    const { error: insertTeamsError } = await supabase.from('teams').insert(teamsToInsert);
    if (insertTeamsError) {
      throw new Error(
        `[SEED_TEAMS_ERROR] Failed to insert placeholder teams: ${insertTeamsError.message}`,
      );
    }
  }

  console.info(
    `[SEED] Placeholder teams synced (${POOL_SEEDS.length * TEAM_SLOTS_PER_POOL.length} slots total; ${teamsToInsert.length} newly inserted).`,
  );

  // 4. Seed 11 knockout match slots idempotently by (tournament_id, match_code)
  const { data: existingMatches, error: existingMatchesError } = await supabase
    .from('matches')
    .select('match_code')
    .eq('tournament_id', tournamentId)
    .in(
      'match_code',
      KNOCKOUT_MATCH_SEEDS.map((match) => match.match_code),
    );

  if (existingMatchesError) {
    throw new Error(
      `[SEED_MATCHES_ERROR] Failed to read existing knockout matches: ${existingMatchesError.message}`,
    );
  }

  const existingMatchCodes = new Set<string>(
    (existingMatches ?? []).map((match) => match.match_code),
  );

  const knockoutMatchesToInsert: Database['public']['Tables']['matches']['Insert'][] =
    KNOCKOUT_MATCH_SEEDS.filter((match) => !existingMatchCodes.has(match.match_code)).map(
      (match) => ({
        tournament_id: tournamentId,
        stage: match.stage,
        pool_id: null,
        match_code: match.match_code,
        label: match.label,
        court_name: match.court_name,
        race_to: match.race_to,
        team_a_placeholder: match.team_a_placeholder,
        team_b_placeholder: match.team_b_placeholder,
        status: 'scheduled',
        sort_order: match.sort_order,
      }),
    );

  if (knockoutMatchesToInsert.length > 0) {
    const { error: insertMatchesError } = await supabase
      .from('matches')
      .insert(knockoutMatchesToInsert);

    if (insertMatchesError) {
      throw new Error(
        `[SEED_MATCHES_ERROR] Failed to insert knockout match slots: ${insertMatchesError.message}`,
      );
    }
  }

  console.info(
    `[SEED] Knockout bracket slots synced (${KNOCKOUT_MATCH_SEEDS.length} slots total; ${knockoutMatchesToInsert.length} newly inserted).`,
  );
  console.info(
    `[SEED] Completed successfully for tournament '${TOURNAMENT_SEED.slug}' (${tournamentId}).`,
  );
}

function isDirectExecution(): boolean {
  const entryScript = process.argv[1];
  if (!entryScript) {
    return false;
  }
  return resolve(entryScript) === resolve(fileURLToPath(import.meta.url));
}

if (isDirectExecution()) {
  const reset = process.argv.includes('--reset');
  seedPadelEvent({ reset }).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[SEED_FATAL_ERROR]', message);
    process.exitCode = 1;
  });
}
