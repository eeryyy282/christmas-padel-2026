import { describe, expect, it } from 'vitest';
import type { RundownItemRow } from '@/lib/supabase/types';
import {
  filterRundownItems,
  formatIndonesianDate,
  formatTimeWib,
  formatTimeWindowWib,
  parseRulesConfig,
  parseTabParam,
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
});
