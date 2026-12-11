import { describe, expect, it } from 'vitest';
import type { MatchRow, PoolRow, RundownItemRow, TeamRow } from '@/lib/supabase/types';
import { computeAllPoolStandings, resolveBracketState } from '@/lib/tournament-engine';
import {
  buildAdminTabUrl,
  buildTabUrl,
  buildTeamSlotBadge,
  buildTeamsByIdMap,
  classifyRundownPhase,
  compareRundownItemsChronologically,
  DEFAULT_DOCUMENTATION_URL,
  DEFAULT_RULES_ANNOUNCEMENT,
  extractMatchNumber,
  filterPoolsByTeamSearch,
  filterRundownItems,
  formatGamePercentage,
  formatIndonesianDate,
  formatPlayerPairSubtitle,
  formatSignedDiff,
  formatTimeWib,
  formatTimeWindowWib,
  getPoolMatchesSummary,
  groupKnockoutMatchesByStage,
  normalizeExternalUrl,
  parseAdminTabParam,
  parsePoolParam,
  parseRulesConfig,
  parseTabParam,
  resolveDocumentationUrl,
  resolveEffectiveRundownItems,
  resolveMatchTeamDisplay,
  resolveTeamDisplayLines,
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
  it('parses tab query params including ?tab=rules safely and defaults unknown values to rundown', () => {
    expect(parseTabParam('rundown')).toBe('rundown');
    expect(parseTabParam('pools')).toBe('pools');
    expect(parseTabParam('BRACKET')).toBe('bracket');
    expect(parseTabParam('rules')).toBe('rules');
    expect(parseTabParam('RULES')).toBe('rules');
    expect(parseTabParam(['rules', 'bracket'])).toBe('rules');
    expect(parseTabParam('invalid-tab')).toBe('rundown');
    expect(parseTabParam(undefined)).toBe('rundown');
    expect(parseTabParam(null)).toBe('rundown');

    expect(parseAdminTabParam('rundown')).toBe('rundown');
    expect(parseAdminTabParam('pools')).toBe('pools');
    expect(parseAdminTabParam('scores')).toBe('scores');
    expect(parseAdminTabParam('SCORES')).toBe('scores');
    expect(parseAdminTabParam('KNOCKOUT')).toBe('knockout');
    expect(parseAdminTabParam('settings')).toBe('settings');
    expect(parseAdminTabParam('unknown')).toBe('rundown');
  });

  it('normalizes 24-hour WIB times, dates, and Game Percentage labels', () => {
    expect(formatTimeWib('12:00:00')).toBe('12:00');
    expect(formatTimeWib('09:05:00')).toBe('09:05');
    expect(formatTimeWindowWib('12:00:00', '12:40:00')).toBe('12:00 - 12:40 WIB');
    expect(formatIndonesianDate('2026-12-12')).toBe('Sabtu, 12 Desember 2026');
    expect(formatIndonesianDate('invalid-date')).toBe('invalid-date');

    expect(formatGamePercentage(0)).toBe('0%');
    expect(formatGamePercentage(Number.NaN)).toBe('0%');
    expect(formatGamePercentage(62.5)).toBe('62.5%');
    expect(formatGamePercentage((2 / 3) * 100)).toBe('66.7%');
    expect(formatGamePercentage(100)).toBe('100%');
  });

  it('parses rules_config JSON backward-compatibly with official PDF announcement defaults', () => {
    const parsedNull = parseRulesConfig(null);
    expect(parsedNull).toEqual({
      group_race_to: 4,
      playoff_race_to: 4,
      qf_race_to: 4,
      sf_race_to: 4,
      third_place_race_to: 4,
      final_race_to: 6,
      golden_point: true,
      announcement: DEFAULT_RULES_ANNOUNCEMENT,
      documentation_url: DEFAULT_DOCUMENTATION_URL,
    });

    const parsedPartial = parseRulesConfig({
      group_race_to: 5,
      golden_point: false,
      documentation_url: 'https://drive.google.com/drive/folders/abc123',
      announcement: {
        categoryLabel: 'Women Beginner Open',
        arrivalMinutes: 60,
      },
    });
    expect(parsedPartial.group_race_to).toBe(5);
    expect(parsedPartial.golden_point).toBe(false);
    expect(parsedPartial.documentation_url).toBe('https://drive.google.com/drive/folders/abc123');
    expect(parsedPartial.announcement.categoryLabel).toBe('Women Beginner Open');
    expect(parsedPartial.announcement.arrivalMinutes).toBe(60);
    expect(parsedPartial.announcement.woCallRule).toBe(DEFAULT_RULES_ANNOUNCEMENT.woCallRule);
  });

  it('selects ongoing rundown session first and filters items without mutating input array', () => {
    const withOngoing = [
      makeRundownItem(2, 'pending'),
      makeRundownItem(1, 'completed'),
      makeRundownItem(3, 'ongoing', 'Babak Penyisihan'),
    ];
    expect(selectActiveRundownItem(withOngoing)).toMatchObject({
      mode: 'ongoing',
      item: { sort_order: 3, title: 'Babak Penyisihan' },
    });

    const items = Object.freeze([
      makeRundownItem(3, 'pending'),
      makeRundownItem(1, 'completed'),
      makeRundownItem(2, 'ongoing'),
    ]);
    expect(filterRundownItems(items, 'all').map((item) => item.sort_order)).toEqual([1, 2, 3]);
    expect(filterRundownItems(items, 'ongoing').map((item) => item.sort_order)).toEqual([2]);
  });

  it('formats player pair subtitles, signed diffs, and match team displays deterministically', () => {
    expect(formatPlayerPairSubtitle('Siti', 'Nadia')).toBe('Siti / Nadia');
    expect(formatPlayerPairSubtitle('Siti', '')).toBe('Siti');
    expect(formatPlayerPairSubtitle('  ', null)).toBeNull();
    expect(formatSignedDiff(5)).toBe('+5');
    expect(formatSignedDiff(-3)).toBe('-3');

    const teams: TeamRow[] = [
      {
        id: 'team-1',
        tournament_id: 't1',
        pool_id: 'pool-a',
        display_name: 'Emerald Queens',
        player_1_name: 'Siti',
        player_2_name: 'Nadia',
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

    expect(resolveMatchTeamDisplay('team-1', 'Juara Pool A', teamsById, 'Menunggu')).toEqual({
      name: 'Emerald Queens',
      subtitle: 'Siti / Nadia',
      isPlaceholder: false,
    });
    expect(resolveMatchTeamDisplay(null, 'Runner-Up Pool B', teamsById, 'Menunggu')).toEqual({
      name: 'Runner-Up Pool B',
      subtitle: null,
      isPlaceholder: true,
    });
  });

  it('groups direct 8-team knockout stages cleanly and shows official cross-pool placeholders before pool play begins', () => {
    const pools: PoolRow[] = ['A', 'B', 'C', 'D'].map((code, idx) => ({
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
    const unplayedStandings = computeAllPoolStandings(pools, teams, []);
    const bracketState = resolveBracketState([], unplayedStandings);
    const stages = groupKnockoutMatchesByStage(bracketState);

    expect(stages.qf.map((match) => match.matchCode)).toEqual(['QF-1', 'QF-2', 'QF-3', 'QF-4']);
    expect(stages.sf.map((match) => match.matchCode)).toEqual(['SF-1', 'SF-2']);
    expect(stages.final.matchCode).toBe('FINAL');
    expect(stages.thirdPlace.matchCode).toBe('3RD');

    const qf1A = resolveMatchTeamDisplay(
      stages.qf[0].teamAId,
      stages.qf[0].teamAPlaceholder,
      teamsById,
      'Menunggu Hasil',
    );
    const qf1B = resolveMatchTeamDisplay(
      stages.qf[0].teamBId,
      stages.qf[0].teamBPlaceholder,
      teamsById,
      'Menunggu Hasil',
    );

    expect(qf1A).toEqual({ name: 'Juara Pool A', subtitle: null, isPlaceholder: true });
    expect(qf1B).toEqual({ name: 'Runner-Up Pool B', subtitle: null, isPlaceholder: true });
  });

  it('summarizes pool matches, auto-progresses WIB rundown items, and filters teams across Pools A-D (including 5th slot)', () => {
    const matches: MatchRow[] = [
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
    ];
    expect(getPoolMatchesSummary('pool-a', matches).completedCount).toBe(1);

    const items: RundownItemRow[] = [
      { ...makeRundownItem(2, 'pending', 'Opening'), start_time: '12:40:00', end_time: '12:55:00' },
      {
        ...makeRundownItem(1, 'pending', 'Registrasi Ulang & Check-in'),
        start_time: '12:00:00',
        end_time: '12:40:00',
      },
    ];
    expect([...items].sort(compareRundownItemsChronologically)[0]?.start_time).toBe('12:00:00');
    expect(classifyRundownPhase('Babak Penyisihan Round Robin (Pool A, B, C & D)')).toBe('group');
    expect(classifyRundownPhase('Rekapitulasi Klasemen Pool & Pengumuman 8 Besar')).toBe('agenda');
    expect(classifyRundownPhase('Babak Quarter Final (8 Besar)')).toBe('knockout');
    expect(classifyRundownPhase('Grand Final & Perebutan Juara 3')).toBe('final');

    const resolvedAtKickoff = resolveEffectiveRundownItems(
      items,
      '2026-12-12',
      new Date('2026-12-12T05:00:00Z'), // 12:00 WIB
    );
    expect(resolvedAtKickoff[0]).toMatchObject({ status: 'ongoing', isAutoTimed: true });

    const pools: PoolRow[] = [
      { id: 'p-d', tournament_id: 't1', code: 'D', name: 'POOL D', sort_order: 4 },
    ];
    const teams: TeamRow[] = [
      {
        id: 't-d5',
        tournament_id: 't1',
        pool_id: 'p-d',
        display_name: 'Festive Smashers',
        player_1_name: 'Clara',
        player_2_name: 'Amanda',
        slot_number: 5,
        manual_wins: null,
        manual_losses: null,
        manual_game_diff: null,
        manual_rank: null,
        override_note: null,
        created_at: '2026-12-10T00:00:00Z',
        updated_at: '2026-12-10T00:00:00Z',
      },
    ];
    expect(buildTeamSlotBadge('d', 5, 1)).toBe('D5');

    const standings = computeAllPoolStandings(pools, teams, []);
    const bySlot = filterPoolsByTeamSearch(standings, buildTeamsByIdMap(teams), 'd5');
    expect(bySlot.totalMatchedTeams).toBe(1);
    expect(bySlot.matchedTeamIds.has('t-d5')).toBe(true);
  });

  it('builds client tab URLs preserving unrelated query params and hash cleanly', () => {
    expect(buildTabUrl('/', '', 'pools')).toBe('/?tab=pools');
    expect(buildTabUrl('/', '?tab=rundown&search=tim', 'bracket')).toBe('/?tab=bracket&search=tim');
    expect(buildTabUrl('/admin', '?tab=rundown&pool=A', 'knockout', '#top')).toBe(
      '/admin?tab=knockout&pool=A#top',
    );
    expect(buildTabUrl('', 'foo=1&bar=2', 'rules')).toBe('/?foo=1&bar=2&tab=rules');
  });

  it('builds admin tab URLs with ?tab=scores pool filtering and cleans up pool param on other tabs', () => {
    expect(buildAdminTabUrl('/admin', '?tab=pools', 'scores', { poolId: 'pool-a' })).toBe(
      '/admin?tab=scores&pool=pool-a',
    );
    expect(buildAdminTabUrl('/admin', '?tab=scores&pool=pool-a', 'pools')).toBe('/admin?tab=pools');
    expect(
      buildAdminTabUrl('/admin', '?tab=scores&pool=pool-a&view=compact', 'scores', {
        poolId: null,
        hash: '#list',
      }),
    ).toBe('/admin?tab=scores&view=compact#list');
    expect(buildAdminTabUrl('/admin', '?tab=scores&pool=pool-b', 'knockout')).toBe(
      '/admin?tab=knockout',
    );

    expect(parsePoolParam('pool-a')).toBe('pool-a');
    expect(parsePoolParam(['  pool-b  ', 'pool-c'])).toBe('pool-b');
    expect(parsePoolParam('   ')).toBeNull();
    expect(parsePoolParam(undefined)).toBeNull();

    expect(extractMatchNumber('GRP-A-3', 1)).toBe(3);
    expect(extractMatchNumber('GRP-D-10', 2)).toBe(10);
    expect(extractMatchNumber('FINAL', 7)).toBe(7);
  });

  it('sanitizes external documentation URLs and rejects unsafe schemes or malformed strings', () => {
    expect(normalizeExternalUrl('  https://drive.google.com/drive/folders/xyz  ')).toBe(
      'https://drive.google.com/drive/folders/xyz',
    );
    expect(normalizeExternalUrl('http://photos.example.com/album?id=1')).toBe(
      'http://photos.example.com/album?id=1',
    );
    expect(normalizeExternalUrl('')).toBeNull();
    expect(normalizeExternalUrl('   ')).toBeNull();
    expect(normalizeExternalUrl(null)).toBeNull();
    expect(normalizeExternalUrl(undefined)).toBeNull();
    expect(normalizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeExternalUrl('JAVASCRIPT:void(0)')).toBeNull();
    expect(normalizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(normalizeExternalUrl('drive.google.com/folders/missing-scheme')).toBeNull();
    expect(normalizeExternalUrl('not a url')).toBeNull();

    // resolveDocumentationUrl defaults to official Drive link when unset/undefined, while honoring explicit clears or custom URLs
    expect(resolveDocumentationUrl(undefined)).toBe(DEFAULT_DOCUMENTATION_URL);
    expect(resolveDocumentationUrl(null)).toBe(DEFAULT_DOCUMENTATION_URL);
    expect(resolveDocumentationUrl({})).toBe(DEFAULT_DOCUMENTATION_URL);
    expect(resolveDocumentationUrl({ documentation_url: undefined })).toBe(
      DEFAULT_DOCUMENTATION_URL,
    );
    expect(resolveDocumentationUrl({ documentation_url: null })).toBeNull();
    expect(resolveDocumentationUrl({ documentation_url: '' })).toBeNull();
    expect(
      resolveDocumentationUrl({
        documentation_url: '  https://drive.google.com/drive/folders/custom123  ',
      }),
    ).toBe('https://drive.google.com/drive/folders/custom123');
    expect(resolveDocumentationUrl({ documentation_url: 'javascript:alert(1)' })).toBeNull();
  });

  it('deduplicates identical team and player names while keeping distinct team nicknames', () => {
    expect(
      resolveTeamDisplayLines({
        display_name: 'Aina / Putri ayu',
        player_1_name: 'Aina',
        player_2_name: 'Putri Ayu',
      }),
    ).toEqual({ primaryName: 'Aina / Putri ayu', secondaryPlayers: null });

    expect(
      resolveTeamDisplayLines({
        display_name: 'Vivi & Yuli   yana',
        player_1_name: 'Vivi',
        player_2_name: 'Yuli Yana',
      }),
    ).toEqual({ primaryName: 'Vivi & Yuli   yana', secondaryPlayers: null });

    expect(
      resolveTeamDisplayLines({
        display_name: 'Fthree - Novi',
        player_1_name: 'Fthree',
        player_2_name: 'Novi',
      }),
    ).toEqual({ primaryName: 'Fthree - Novi', secondaryPlayers: null });

    expect(
      resolveTeamDisplayLines({
        display_name: 'Novi / Fthree',
        player_1_name: 'Fthree',
        player_2_name: 'Novi',
      }),
    ).toEqual({ primaryName: 'Novi / Fthree', secondaryPlayers: null });

    expect(
      resolveTeamDisplayLines({
        display_name: 'Padel Queens',
        player_1_name: 'Fthree',
        player_2_name: 'Novi',
      }),
    ).toEqual({ primaryName: 'Padel Queens', secondaryPlayers: 'Fthree / Novi' });

    expect(
      resolveTeamDisplayLines({
        display_name: '',
        player_1_name: 'Fthree',
        player_2_name: 'Novi',
      }),
    ).toEqual({ primaryName: 'Fthree / Novi', secondaryPlayers: null });

    const duplicateTeam: TeamRow = {
      id: 'team-dup',
      tournament_id: 't1',
      pool_id: 'pool-a',
      display_name: 'Fthree / Novi',
      player_1_name: 'Fthree',
      player_2_name: 'Novi',
      slot_number: 2,
      manual_wins: null,
      manual_losses: null,
      manual_game_diff: null,
      manual_rank: null,
      override_note: null,
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    };

    expect(
      resolveMatchTeamDisplay('team-dup', null, buildTeamsByIdMap([duplicateTeam]), 'Menunggu'),
    ).toEqual({
      name: 'Fthree / Novi',
      subtitle: null,
      isPlaceholder: false,
    });
  });
});
