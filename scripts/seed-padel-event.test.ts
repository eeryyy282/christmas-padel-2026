import { describe, expect, it } from 'vitest';
import {
  buildPlaceholderTeamName,
  DEFAULT_RULES_CONFIG,
  KNOCKOUT_MATCH_SEEDS,
  POOL_SEEDS,
  RUNDOWN_SEEDS,
  TEAM_SLOTS_PER_POOL,
  TOURNAMENT_SEED,
} from './seed-padel-event';

describe('seed-padel-event deterministic dataset — Christmas Mini Tournament Padel Beginner 2026', () => {
  it('defines the official December 12 Ladies Beginner tournament metadata and PDF rules_config', () => {
    expect(TOURNAMENT_SEED.slug).toBe('padel-reserve-mini-tournament-2026-12-12');
    expect(TOURNAMENT_SEED.title).toBe('Christmas Mini Tournament Padel Beginner 2026');
    expect(TOURNAMENT_SEED.venue).toBe('Padel Reserve');
    expect(TOURNAMENT_SEED.event_date).toBe('2026-12-12');
    expect(TOURNAMENT_SEED.time_range_label).toBe('12.00 - 18.00 WIB');
    expect(TOURNAMENT_SEED.format_label).toBe(
      'Ladies Beginner · 4 Pool Round Robin + Knockout (4 Court)',
    );
    expect(TOURNAMENT_SEED.court_count).toBe(4);

    expect(DEFAULT_RULES_CONFIG).toMatchObject({
      group_race_to: 4,
      qf_race_to: 4,
      sf_race_to: 4,
      third_place_race_to: 4,
      final_race_to: 6,
      golden_point: true,
    });
    expect(DEFAULT_RULES_CONFIG.announcement?.categoryLabel).toBe('Ladies Beginner (Women)');
    expect(DEFAULT_RULES_CONFIG.announcement?.arrivalMinutes).toBe(45);
  });

  it('contains exact 9 contiguous 24-hour WIB rundown items totaling 360 minutes (12:00 to 18:00) without legacy artifacts', () => {
    expect(RUNDOWN_SEEDS).toHaveLength(9);
    expect(RUNDOWN_SEEDS[0]?.start_time).toBe('12:00');
    expect(RUNDOWN_SEEDS[RUNDOWN_SEEDS.length - 1]?.end_time).toBe('18:00');

    const totalMinutes = RUNDOWN_SEEDS.reduce((sum, item) => sum + item.duration_minutes, 0);
    expect(totalMinutes).toBe(360);

    for (let index = 0; index < RUNDOWN_SEEDS.length; index += 1) {
      const current = RUNDOWN_SEEDS[index];
      expect(current).toBeDefined();
      expect(current?.sort_order).toBe(index + 1);
      expect(current?.duration_minutes).toBeGreaterThan(0);
      expect(current?.title.toLowerCase()).not.toContain('play-off');
      expect(current?.title.toLowerCase()).not.toContain('bright gas');
      expect(current?.details.toLowerCase()).not.toContain('bright gas');
      expect(current?.details.toLowerCase()).not.toContain('3 court');

      if (index > 0) {
        const previous = RUNDOWN_SEEDS[index - 1];
        expect(current?.start_time).toBe(previous?.end_time);
      }
    }
  });

  it('seeds 4 pools (POOL A–D) with 4 placeholder teams each and 8 direct cross-pool knockout slots', () => {
    expect(POOL_SEEDS.map((pool) => pool.code)).toEqual(['A', 'B', 'C', 'D']);
    expect(TEAM_SLOTS_PER_POOL).toEqual([1, 2, 3, 4]);
    expect(buildPlaceholderTeamName('A', 1)).toBe('Tim A1');
    expect(buildPlaceholderTeamName('D', 4)).toBe('Tim D4');

    expect(KNOCKOUT_MATCH_SEEDS).toHaveLength(8);
    expect(KNOCKOUT_MATCH_SEEDS.map((match) => match.match_code)).toEqual([
      'QF-1',
      'QF-2',
      'QF-3',
      'QF-4',
      'SF-1',
      'SF-2',
      '3RD',
      'FINAL',
    ]);

    expect(KNOCKOUT_MATCH_SEEDS[0]).toMatchObject({
      match_code: 'QF-1',
      court_name: 'Court 1',
      race_to: 4,
      team_a_placeholder: 'Juara Pool A',
      team_b_placeholder: 'Runner-Up Pool B',
    });
    expect(KNOCKOUT_MATCH_SEEDS[4]).toMatchObject({
      match_code: 'SF-1',
      court_name: 'Court 2',
      race_to: 4,
    });
    expect(KNOCKOUT_MATCH_SEEDS[5]).toMatchObject({
      match_code: 'SF-2',
      court_name: 'Court 3',
      race_to: 4,
    });
    expect(KNOCKOUT_MATCH_SEEDS[6]).toMatchObject({
      match_code: '3RD',
      court_name: 'Court 2',
      race_to: 4,
    });
    expect(KNOCKOUT_MATCH_SEEDS[7]).toMatchObject({
      match_code: 'FINAL',
      court_name: 'Court 2',
      race_to: 6,
      team_a_placeholder: 'Pemenang SF-1',
      team_b_placeholder: 'Pemenang SF-2',
    });
  });
});
