import { describe, expect, it } from 'vitest';
import {
  buildPlaceholderTeamName,
  KNOCKOUT_MATCH_SEEDS,
  POOL_SEEDS,
  RUNDOWN_SEEDS,
  TEAM_SLOTS_PER_POOL,
  TOURNAMENT_SEED,
} from './seed-padel-event';

describe('seed-padel-event deterministic dataset', () => {
  it('defines the December 12 active tournament metadata', () => {
    expect(TOURNAMENT_SEED.slug).toBe('padel-reserve-mini-tournament-2026-12-12');
    expect(TOURNAMENT_SEED.title).toBe('Mini Turnamen Padel');
    expect(TOURNAMENT_SEED.venue).toBe('Padel Reserve');
    expect(TOURNAMENT_SEED.event_date).toBe('2026-12-12');
    expect(TOURNAMENT_SEED.time_range_label).toBe('12.00 - 20.20 WIB');
    expect(TOURNAMENT_SEED.court_count).toBe(4);
  });

  it('contains 12 contiguous 24-hour WIB rundown items spanning 12:00 to 20:20', () => {
    expect(RUNDOWN_SEEDS).toHaveLength(12);
    expect(RUNDOWN_SEEDS[0]?.start_time).toBe('12:00');
    expect(RUNDOWN_SEEDS[11]?.end_time).toBe('20:20');

    for (let index = 0; index < RUNDOWN_SEEDS.length; index += 1) {
      const current = RUNDOWN_SEEDS[index];
      expect(current).toBeDefined();
      expect(current?.sort_order).toBe(index + 1);
      expect(current?.duration_minutes).toBeGreaterThan(0);

      if (index > 0) {
        const previous = RUNDOWN_SEEDS[index - 1];
        expect(current?.start_time).toBe(previous?.end_time);
      }
    }
  });

  it('contains 6 pools with 4 placeholder teams each and 11 knockout slots', () => {
    expect(POOL_SEEDS.map((pool) => pool.code)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(TEAM_SLOTS_PER_POOL).toEqual([1, 2, 3, 4]);
    expect(buildPlaceholderTeamName('A', 1)).toBe('Tim A1');
    expect(buildPlaceholderTeamName('F', 4)).toBe('Tim F4');

    expect(KNOCKOUT_MATCH_SEEDS.map((match) => match.match_code)).toEqual([
      'PO-1',
      'PO-2',
      'PO-3',
      'QF-1',
      'QF-2',
      'QF-3',
      'QF-4',
      'SF-1',
      'SF-2',
      '3RD',
      'FINAL',
    ]);
  });
});
