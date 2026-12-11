import { describe, expect, it } from 'vitest';
import type { MatchRow, PoolRow, RundownItemRow, TeamRow } from '@/lib/supabase/types';
import { computeAllPoolStandings, resolveBracketState } from '@/lib/tournament-engine';
import {
  buildTeamSlotBadge,
  buildTeamsByIdMap,
  classifyRundownPhase,
  compareRundownItemsChronologically,
  filterPoolsByTeamSearch,
  filterRundownItems,
  formatIndonesianDate,
  formatPlayerPairSubtitle,
  formatSignedDiff,
  formatTimeWib,
  formatTimeWindowWib,
  getPoolMatchesSummary,
  groupKnockoutMatchesByStage,
  parseAdminTabParam,
  parseRulesConfig,
  parseTabParam,
  resolveEffectiveRundownItems,
  resolveMatchTeamDisplay,
  selectActiveRundownItem,
} from './public-helpers';

function makeRundownItem(
  sortOrder: number,
  status: RundownItemRow['status'],
  title = `Sesi ${sortOrder}`,
): RundownItemRow {
  return {
    id: `rundown-${sortOrder}`,
    tournament_id: '00000000-0000-4000-8000-000000000001',
    sort_order: sortOrder,
    start_time: '12:00:00',
    end_time: '12:40:00',
    duration_minutes: 40,
    title,
    details: '',
    area_court: 'Court 1',
    pic: 'Panitia',
    status,
    notes: null,
    updated_at: '2026-12-10T00:00:00Z',
  };
}

describe('public view helpers', () => {
  it('parses tab query params safely and defaults unknown values to rundown', () => {
    expect(parseTabParam('rundown')).toBe('rundown');
    expect(parseTabParam('pools')).toBe('pools');
    expect(parseTabParam('BRACKET')).toBe('bracket');
    expect(parseTabParam(['pools', 'bracket'])).toBe('pools');
    expect(parseTabParam('invalid-tab')).toBe('rundown');
    expect(parseTabParam(undefined)).toBe('rundown');
    expect(parseTabParam(null)).toBe('rundown');

    expect(parseAdminTabParam('rundown')).toBe('rundown');
    expect(parseAdminTabParam('pools')).toBe('pools');
    expect(parseAdminTabParam('KNOCKOUT')).toBe('knockout');
    expect(parseAdminTabParam('settings')).toBe('settings');
    expect(parseAdminTabParam('unknown')).toBe('rundown');
  });

  it('normalizes 24-hour WIB times and time windows', () => {
    expect(formatTimeWib('12:00:00')).toBe('12:00');
    expect(formatTimeWib('09:05:00')).toBe('09:05');
    expect(formatTimeWib('18:30')).toBe('18:30');
    expect(formatTimeWindowWib('12:00:00', '12:40:00')).toBe('12:00 - 12:40 WIB');
  });

  it('formats ISO dates into deterministic Indonesian calendar labels', () => {
    expect(formatIndonesianDate('2026-12-12')).toBe('Sabtu, 12 Desember 2026');
    expect(formatIndonesianDate('2026-01-01')).toBe('Kamis, 1 Januari 2026');
    expect(formatIndonesianDate('invalid-date')).toBe('invalid-date');
  });

  it('selects the ongoing rundown session first, falling back to the next pending session', () => {
    const withOngoing = [
      makeRundownItem(2, 'pending'),
      makeRundownItem(1, 'completed'),
      makeRundownItem(3, 'ongoing', 'Babak Penyisihan'),
    ];
    expect(selectActiveRundownItem(withOngoing)).toMatchObject({
      mode: 'ongoing',
      item: { sort_order: 3, title: 'Babak Penyisihan' },
    });

    const onlyPending = [
      makeRundownItem(3, 'pending'),
      makeRundownItem(1, 'completed'),
      makeRundownItem(2, 'pending', 'Registrasi'),
    ];
    expect(selectActiveRundownItem(onlyPending)).toMatchObject({
      mode: 'upcoming',
      item: { sort_order: 2, title: 'Registrasi' },
    });

    const allCompleted = [makeRundownItem(1, 'completed'), makeRundownItem(2, 'completed')];
    expect(selectActiveRundownItem(allCompleted)).toBeNull();
    expect(selectActiveRundownItem([])).toBeNull();
  });

  it('filters rundown items in sort_order without mutating input array', () => {
    const items = Object.freeze([
      makeRundownItem(3, 'pending'),
      makeRundownItem(1, 'completed'),
      makeRundownItem(2, 'ongoing'),
    ]);

    expect(filterRundownItems(items, 'all').map((item) => item.sort_order)).toEqual([1, 2, 3]);
    expect(filterRundownItems(items, 'ongoing').map((item) => item.sort_order)).toEqual([2]);
    expect(filterRundownItems(items, 'pending').map((item) => item.sort_order)).toEqual([3]);
    expect(items[0]?.sort_order).toBe(3);
  });

  it('parses rules_config JSON safely with defaults for missing fields', () => {
    expect(parseRulesConfig(null)).toEqual({
      group_race_to: 4,
      playoff_race_to: 3,
      qf_race_to: 4,
      sf_race_to: 5,
      third_place_race_to: 5,
      final_race_to: 6,
      golden_point: true,
    });

    expect(parseRulesConfig({ group_race_to: 5, golden_point: false })).toMatchObject({
      group_race_to: 5,
      playoff_race_to: 3,
      golden_point: false,
    });
  });

  it('formats player pair subtitles and signed game differences cleanly', () => {
    expect(formatPlayerPairSubtitle('Budi', 'Andi')).toBe('Budi / Andi');
    expect(formatPlayerPairSubtitle('Budi', '')).toBe('Budi');
    expect(formatPlayerPairSubtitle('', 'Andi')).toBe('Andi');
    expect(formatPlayerPairSubtitle('  ', null)).toBeNull();

    expect(formatSignedDiff(5)).toBe('+5');
    expect(formatSignedDiff(0)).toBe('0');
    expect(formatSignedDiff(-3)).toBe('-3');
  });

  it('resolves populated teams, null placeholders, and fallback labels deterministically', () => {
    const teams: TeamRow[] = [
      {
        id: 'team-1',
        tournament_id: '00000000-0000-4000-8000-000000000001',
        pool_id: 'pool-a',
        display_name: 'Garuda Pair',
        player_1_name: 'Budi',
        player_2_name: 'Andi',
        slot_number: 1,
        manual_wins: null,
        manual_losses: null,
        manual_game_diff: null,
        manual_rank: null,
        override_note: null,
        created_at: '2026-12-10T00:00:00Z',
        updated_at: '2026-12-10T00:00:00Z',
      },
    ];
    const teamsById = buildTeamsByIdMap(teams);

    expect(resolveMatchTeamDisplay('team-1', 'Juara Grup #1', teamsById, 'Menunggu')).toEqual({
      name: 'Garuda Pair',
      subtitle: 'Budi / Andi',
      isPlaceholder: false,
    });

    expect(resolveMatchTeamDisplay(null, 'Pemenang PO #1', teamsById, 'Menunggu')).toEqual({
      name: 'Pemenang PO #1',
      subtitle: null,
      isPlaceholder: true,
    });

    expect(resolveMatchTeamDisplay('missing-id', '  ', teamsById, 'Menunggu')).toEqual({
      name: 'Menunggu',
      subtitle: null,
      isPlaceholder: true,
    });
  });

  it('summarizes pool group matches including completed and walkover statuses in sort_order', () => {
    const matches: MatchRow[] = [
      {
        id: 'm-2',
        tournament_id: 't1',
        stage: 'group',
        pool_id: 'pool-a',
        match_code: 'GRP-A-2',
        label: 'Match 2',
        court_name: 'Court 1',
        race_to: 4,
        team_a_id: 'a3',
        team_b_id: 'a4',
        team_a_placeholder: null,
        team_b_placeholder: null,
        score_a: null,
        score_b: null,
        winner_team_id: 'a3',
        status: 'walkover',
        is_manual_override: false,
        override_reason: null,
        sort_order: 2,
        updated_at: '2026-12-10T00:00:00Z',
      },
      {
        id: 'm-1',
        tournament_id: 't1',
        stage: 'group',
        pool_id: 'pool-a',
        match_code: 'GRP-A-1',
        label: 'Match 1',
        court_name: 'Court 1',
        race_to: 4,
        team_a_id: 'a1',
        team_b_id: 'a2',
        team_a_placeholder: null,
        team_b_placeholder: null,
        score_a: 4,
        score_b: 2,
        winner_team_id: 'a1',
        status: 'completed',
        is_manual_override: false,
        override_reason: null,
        sort_order: 1,
        updated_at: '2026-12-10T00:00:00Z',
      },
      {
        id: 'm-3',
        tournament_id: 't1',
        stage: 'group',
        pool_id: 'pool-a',
        match_code: 'GRP-A-3',
        label: 'Match 3',
        court_name: 'Court 2',
        race_to: 4,
        team_a_id: 'a1',
        team_b_id: 'a3',
        team_a_placeholder: null,
        team_b_placeholder: null,
        score_a: null,
        score_b: null,
        winner_team_id: null,
        status: 'scheduled',
        is_manual_override: false,
        override_reason: null,
        sort_order: 3,
        updated_at: '2026-12-10T00:00:00Z',
      },
      {
        id: 'm-other',
        tournament_id: 't1',
        stage: 'playoff',
        pool_id: null,
        match_code: 'PO-1',
        label: 'PO 1',
        court_name: 'Court 1',
        race_to: 3,
        team_a_id: null,
        team_b_id: null,
        team_a_placeholder: 'RU A',
        team_b_placeholder: 'RU B',
        score_a: null,
        score_b: null,
        winner_team_id: null,
        status: 'scheduled',
        is_manual_override: false,
        override_reason: null,
        sort_order: 1,
        updated_at: '2026-12-10T00:00:00Z',
      },
    ];

    const summary = getPoolMatchesSummary('pool-a', matches);
    expect(summary.totalCount).toBe(3);
    expect(summary.completedCount).toBe(2);
    expect(summary.matches.map((match) => match.match_code)).toEqual([
      'GRP-A-1',
      'GRP-A-2',
      'GRP-A-3',
    ]);
  });

  it('groups knockout stages cleanly including manual overrides and unresolved Play-Off ties', () => {
    const pools: PoolRow[] = ['A', 'B', 'C', 'D', 'E', 'F'].map((code, idx) => ({
      id: `pool-${code}`,
      tournament_id: 't1',
      code,
      name: `POOL ${code}`,
      sort_order: idx + 1,
    }));

    const teams: TeamRow[] = pools.flatMap((pool) => [
      {
        id: `W-${pool.code}`,
        tournament_id: 't1',
        pool_id: pool.id,
        display_name: `Winner ${pool.code}`,
        player_1_name: '',
        player_2_name: '',
        slot_number: 1,
        manual_wins: 3,
        manual_losses: 0,
        manual_game_diff: 6,
        manual_rank: 1,
        override_note: 'Manual seed',
        created_at: '2026-12-10T00:00:00Z',
        updated_at: '2026-12-10T00:00:00Z',
      },
      {
        id: `RU-${pool.code}`,
        tournament_id: 't1',
        pool_id: pool.id,
        display_name: `RU ${pool.code}`,
        player_1_name: '',
        player_2_name: '',
        slot_number: 2,
        manual_wins: 2,
        manual_losses: 1,
        manual_game_diff: 2,
        manual_rank: 2,
        override_note: null,
        created_at: '2026-12-10T00:00:00Z',
        updated_at: '2026-12-10T00:00:00Z',
      },
    ]);

    const poolStandings = computeAllPoolStandings(pools, teams, []);
    const playoffMatches: MatchRow[] = [
      {
        id: 'po-1',
        tournament_id: 't1',
        stage: 'playoff',
        pool_id: null,
        match_code: 'PO-1',
        label: 'MATCH PO-1',
        court_name: 'Court 1',
        race_to: 3,
        team_a_id: 'RU-A',
        team_b_id: 'RU-B',
        team_a_placeholder: 'RU Grup A',
        team_b_placeholder: 'RU Grup B',
        score_a: 3,
        score_b: 1,
        winner_team_id: 'RU-A',
        status: 'completed',
        is_manual_override: false,
        override_reason: null,
        sort_order: 1,
        updated_at: '2026-12-10T00:00:00Z',
      },
      {
        id: 'po-2',
        tournament_id: 't1',
        stage: 'playoff',
        pool_id: null,
        match_code: 'PO-2',
        label: 'MATCH PO-2',
        court_name: 'Court 2',
        race_to: 3,
        team_a_id: 'RU-C',
        team_b_id: 'RU-D',
        team_a_placeholder: 'RU Grup C',
        team_b_placeholder: 'RU Grup D',
        score_a: 3,
        score_b: 1,
        winner_team_id: 'RU-C',
        status: 'completed',
        is_manual_override: false,
        override_reason: null,
        sort_order: 2,
        updated_at: '2026-12-10T00:00:00Z',
      },
      {
        id: 'po-3',
        tournament_id: 't1',
        stage: 'playoff',
        pool_id: null,
        match_code: 'PO-3',
        label: 'MATCH PO-3',
        court_name: 'Court 3',
        race_to: 3,
        team_a_id: 'RU-E',
        team_b_id: 'RU-F',
        team_a_placeholder: 'RU Grup E',
        team_b_placeholder: 'RU Grup F',
        score_a: 3,
        score_b: 1,
        winner_team_id: 'RU-E',
        status: 'completed',
        is_manual_override: true,
        override_reason: 'Referee verified',
        sort_order: 3,
        updated_at: '2026-12-10T00:00:00Z',
      },
    ];

    const bracketState = resolveBracketState(playoffMatches, poolStandings, {
      mode: 'performance',
    });
    const stages = groupKnockoutMatchesByStage(bracketState);

    expect(stages.playoff.map((match) => match.matchCode)).toEqual(['PO-1', 'PO-2', 'PO-3']);
    expect(stages.qf.map((match) => match.matchCode)).toEqual(['QF-1', 'QF-2', 'QF-3', 'QF-4']);
    expect(stages.sf.map((match) => match.matchCode)).toEqual(['SF-1', 'SF-2']);
    expect(stages.final.matchCode).toBe('FINAL');
    expect(stages.thirdPlace.matchCode).toBe('3RD');
    expect(stages.playoff[2].isManualOverride).toBe(true);
    expect(bracketState.playoffBestTwo.requiresManualResolution).toBe(true);
    expect(bracketState.playoffBestTwo.tiedCandidateIds).toEqual(['RU-A', 'RU-C', 'RU-E']);
  });

  it('displays official bracket placeholders instead of placeholder pool teams before group play begins', () => {
    const pools: PoolRow[] = ['A', 'B', 'C', 'D', 'E', 'F'].map((code, idx) => ({
      id: `pool-${code}`,
      tournament_id: 't1',
      code,
      name: `POOL ${code}`,
      sort_order: idx + 1,
    }));

    const teams: TeamRow[] = pools.flatMap((pool) =>
      [1, 2, 3, 4].map((slot) => ({
        id: `team-${pool.code}${slot}`,
        tournament_id: 't1',
        pool_id: pool.id,
        display_name: `Tim ${pool.code}${slot}`,
        player_1_name: '',
        player_2_name: '',
        slot_number: slot,
        manual_wins: null,
        manual_losses: null,
        manual_game_diff: null,
        manual_rank: null,
        override_note: null,
        created_at: '2026-12-10T00:00:00Z',
        updated_at: '2026-12-10T00:00:00Z',
      })),
    );

    const teamsById = buildTeamsByIdMap(teams);
    const unplayedPoolStandings = computeAllPoolStandings(pools, teams, []);
    const bracketState = resolveBracketState([], unplayedPoolStandings, { mode: 'performance' });

    const po1A = resolveMatchTeamDisplay(
      bracketState.matchesByCode['PO-1'].teamAId,
      bracketState.matchesByCode['PO-1'].teamAPlaceholder,
      teamsById,
      'Menunggu Hasil',
    );
    const qf1A = resolveMatchTeamDisplay(
      bracketState.matchesByCode['QF-1'].teamAId,
      bracketState.matchesByCode['QF-1'].teamAPlaceholder,
      teamsById,
      'Menunggu Hasil',
    );

    expect(po1A).toEqual({ name: 'RU Grup A', subtitle: null, isPlaceholder: true });
    expect(qf1A).toEqual({ name: 'Juara Grup #1', subtitle: null, isPlaceholder: true });
  });

  it('sorts rundown items chronologically by start_time -> end_time -> sort_order and classifies phases accurately', () => {
    const items: RundownItemRow[] = [
      { ...makeRundownItem(1, 'pending', 'Opening'), start_time: '12:40:00', end_time: '12:55:00' },
      {
        ...makeRundownItem(5, 'pending', 'Briefing Wasit'),
        start_time: '11:30:00',
        end_time: '11:55:00',
      },
      {
        ...makeRundownItem(2, 'pending', 'Registrasi Ulang & Check-in'),
        start_time: '12:00:00',
        end_time: '12:40:00',
      },
    ];

    const sorted = [...items].sort(compareRundownItemsChronologically);
    expect(sorted.map((item) => item.start_time)).toEqual(['11:30:00', '12:00:00', '12:40:00']);

    expect(classifyRundownPhase({ title: 'Registrasi Ulang & Check-in', details: '' })).toBe(
      'agenda',
    );
    expect(classifyRundownPhase('Registrasi Ulang & Check-in')).toBe('agenda');
    expect(
      classifyRundownPhase({
        title: 'Babak Penyisihan - Sesi 1 (GRUP A, B, C dan D)',
        details: '',
      }),
    ).toBe('group');
    expect(classifyRundownPhase('Babak Quarter Final (8 Besar)')).toBe('knockout');
    expect(classifyRundownPhase({ title: 'Babak Semi Final (4 Besar)', details: '' })).toBe(
      'knockout',
    );
    expect(classifyRundownPhase('FINAL & Perebutan Juara 3')).toBe('final');
    expect(classifyRundownPhase({ title: 'Awarding, Foto Bersama & Closing', details: '' })).toBe(
      'final',
    );
  });

  it('auto-progresses pending rundown items by Asia/Jakarta (WIB) clock while preserving manual Admin overrides', () => {
    const eventDate = '2026-12-12';
    const baseItems: RundownItemRow[] = [
      {
        ...makeRundownItem(1, 'pending', 'Registrasi'),
        id: 'r-1',
        start_time: '12:00:00',
        end_time: '12:40:00',
      },
      {
        ...makeRundownItem(2, 'pending', 'Opening'),
        id: 'r-2',
        start_time: '12:40:00',
        end_time: '12:55:00',
      },
      {
        ...makeRundownItem(3, 'delayed', 'Sesi Tertunda Manual'),
        id: 'r-3',
        start_time: '12:55:00',
        end_time: '13:30:00',
      },
      {
        ...makeRundownItem(4, 'completed', 'Sesi Selesai Manual'),
        id: 'r-4',
        start_time: '13:30:00',
        end_time: '14:45:00',
      },
      {
        ...makeRundownItem(5, 'pending', 'Sesi Sore'),
        id: 'r-5',
        start_time: '14:45:00',
        end_time: '16:00:00',
      },
    ];

    // 1. Before eventDate (2026-12-11 20:00 WIB == 2026-12-11T13:00:00Z): all pending stay pending
    const beforeDate = resolveEffectiveRundownItems(
      baseItems,
      eventDate,
      new Date('2026-12-11T13:00:00Z'),
    );
    expect(beforeDate.map((i) => ({ id: i.id, status: i.status, auto: i.isAutoTimed }))).toEqual([
      { id: 'r-1', status: 'pending', auto: false },
      { id: 'r-2', status: 'pending', auto: false },
      { id: 'r-3', status: 'delayed', auto: false },
      { id: 'r-4', status: 'completed', auto: false },
      { id: 'r-5', status: 'pending', auto: false },
    ]);

    // 2. Exact start_time minute on eventDate in WIB (12:00 WIB == 05:00 UTC): r-1 auto-transitions to ongoing
    const atKickoff = resolveEffectiveRundownItems(
      baseItems,
      eventDate,
      new Date('2026-12-12T05:00:00Z'),
    );
    expect(atKickoff[0]).toMatchObject({
      id: 'r-1',
      status: 'ongoing',
      rawStatus: 'pending',
      isAutoTimed: true,
    });
    expect(atKickoff[1]).toMatchObject({
      id: 'r-2',
      status: 'pending',
      isAutoTimed: false,
    });

    // 3. Past r-1 end_time & inside r-3 window (13:10 WIB == 06:10 UTC):
    //    r-1 & r-2 auto-complete, manual 'delayed' on r-3 & manual 'completed' on r-4 are strictly preserved!
    const midAfternoon = resolveEffectiveRundownItems(
      baseItems,
      eventDate,
      new Date('2026-12-12T06:10:00Z'),
    );
    expect(midAfternoon.map((i) => ({ id: i.id, status: i.status, auto: i.isAutoTimed }))).toEqual([
      { id: 'r-1', status: 'completed', auto: true },
      { id: 'r-2', status: 'completed', auto: true },
      { id: 'r-3', status: 'delayed', auto: false },
      { id: 'r-4', status: 'completed', auto: false },
      { id: 'r-5', status: 'pending', auto: false },
    ]);

    // 4. Explicit manual 'ongoing' is preserved and prioritized by selectActiveRundownItem even outside its clock window
    const withManualOngoing: RundownItemRow[] = [
      ...baseItems.slice(0, 4),
      {
        ...baseItems[4]!,
        status: 'ongoing',
      },
    ];
    const manualOverrideResolved = resolveEffectiveRundownItems(
      withManualOngoing,
      eventDate,
      new Date('2026-12-12T05:10:00Z'), // 12:10 WIB (inside r-1's window, but r-5 is manually ongoing)
    );
    expect(manualOverrideResolved[4]).toMatchObject({
      id: 'r-5',
      status: 'ongoing',
      rawStatus: 'ongoing',
      isAutoTimed: false,
    });
    expect(selectActiveRundownItem(manualOverrideResolved)?.item.id).toBe('r-5');
  });

  it('filters pools and highlights matching teams across Pools A-F by team name, player name, or slot code', () => {
    const pools: PoolRow[] = [
      { id: 'p-a', tournament_id: 't1', code: 'A', name: 'POOL A', sort_order: 1 },
      { id: 'p-b', tournament_id: 't1', code: 'B', name: 'POOL B', sort_order: 2 },
    ];
    const teams: TeamRow[] = [
      {
        id: 't-a1',
        tournament_id: 't1',
        pool_id: 'p-a',
        display_name: 'Garuda Smash',
        player_1_name: 'Rizky',
        player_2_name: 'Dimas',
        slot_number: 1,
        manual_wins: null,
        manual_losses: null,
        manual_game_diff: null,
        manual_rank: null,
        override_note: null,
        created_at: '2026-12-10T00:00:00Z',
        updated_at: '2026-12-10T00:00:00Z',
      },
      {
        id: 't-b2',
        tournament_id: 't1',
        pool_id: 'p-b',
        display_name: 'Reserve Aces',
        player_1_name: 'Hendra',
        player_2_name: 'Fajar',
        slot_number: 2,
        manual_wins: null,
        manual_losses: null,
        manual_game_diff: null,
        manual_rank: null,
        override_note: null,
        created_at: '2026-12-10T00:00:00Z',
        updated_at: '2026-12-10T00:00:00Z',
      },
    ];

    expect(buildTeamSlotBadge('a', 1, 1)).toBe('A1');
    expect(buildTeamSlotBadge('B', null, 3)).toBe('B3');

    const teamsById = buildTeamsByIdMap(teams);
    const standings = computeAllPoolStandings(pools, teams, []);

    const byPlayer = filterPoolsByTeamSearch(standings, teamsById, 'fajar');
    expect(byPlayer.isFiltering).toBe(true);
    expect(byPlayer.filteredPools.map((p) => p.pool.code)).toEqual(['B']);
    expect(byPlayer.matchedTeamIds.has('t-b2')).toBe(true);
    expect(byPlayer.totalMatchedTeams).toBe(1);

    const bySlot = filterPoolsByTeamSearch(standings, teamsById, 'a1');
    expect(bySlot.filteredPools.map((p) => p.pool.code)).toEqual(['A']);
    expect(bySlot.matchedTeamIds.has('t-a1')).toBe(true);

    const noMatch = filterPoolsByTeamSearch(standings, teamsById, 'zzz-not-found');
    expect(noMatch.isFiltering).toBe(true);
    expect(noMatch.filteredPools).toHaveLength(0);
    expect(noMatch.totalMatchedTeams).toBe(0);
  });
});
