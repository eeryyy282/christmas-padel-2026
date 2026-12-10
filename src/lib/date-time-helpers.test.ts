import { describe, expect, it } from 'vitest';
import { getNextEnabledOptionIndex } from '@/components/ui/custom-select';
import {
  HOURS_24,
  MINUTES_5_STEP,
  buildCalendarMonthGrid,
  buildKickoffTimestampMs,
  computeCountdownParts,
  computeDurationMinutes,
  formatIsoDate,
  formatTimeHm,
  formatWibTimeRangeLabel,
  getTodayIsoDateWib,
  parseIsoDateParts,
  parseTimeHmParts,
  parseWibTimeRangeLabel,
  shiftCalendarMonth,
  stepMinuteInTimeHm,
} from './date-time-helpers';

describe('date-time-helpers', () => {
  describe('ISO date parsing & calendar grid', () => {
    it('parses valid ISO dates and rejects impossible calendar dates', () => {
      expect(parseIsoDateParts('2026-12-12')).toEqual({
        year: 2026,
        monthIndex: 11,
        day: 12,
      });
      expect(parseIsoDateParts('2024-02-29')).toEqual({
        year: 2024,
        monthIndex: 1,
        day: 29,
      });
      expect(parseIsoDateParts('2026-02-29')).toBeNull();
      expect(parseIsoDateParts('2026-13-01')).toBeNull();
      expect(parseIsoDateParts('12-12-2026')).toBeNull();
    });

    it('shifts calendar months cleanly across year boundaries', () => {
      expect(shiftCalendarMonth(2026, 11, 1)).toEqual({ year: 2027, monthIndex: 0 });
      expect(shiftCalendarMonth(2026, 0, -1)).toEqual({ year: 2025, monthIndex: 11 });
    });

    it('builds a 42-cell Monday-first grid for December 2026', () => {
      // 2026-12-01 is Tuesday -> grid starts Monday 2026-11-30
      const cells = buildCalendarMonthGrid(2026, 11);
      expect(cells).toHaveLength(42);
      expect(cells[0]).toEqual({
        isoDate: '2026-11-30',
        year: 2026,
        monthIndex: 10,
        day: 30,
        isCurrentMonth: false,
      });
      expect(cells[1]).toEqual({
        isoDate: '2026-12-01',
        year: 2026,
        monthIndex: 11,
        day: 1,
        isCurrentMonth: true,
      });
      const matchdayCell = cells.find((c) => c.isoDate === '2026-12-12');
      expect(matchdayCell?.isCurrentMonth).toBe(true);
      expect(matchdayCell?.day).toBe(12);
    });

    it('computes today in WIB (UTC+7) accurately around UTC midnight', () => {
      // 2026-12-11T18:30:00Z is 2026-12-12 01:30 WIB
      const utcMs = Date.UTC(2026, 11, 11, 18, 30, 0);
      expect(getTodayIsoDateWib(utcMs)).toBe('2026-12-12');
      expect(formatIsoDate(2026, 11, 5)).toBe('2026-12-05');
    });
  });

  describe('time parsing, stepping & WIB range formatting', () => {
    it('exposes standard 24-hour and 5-minute preset lists', () => {
      expect(HOURS_24).toHaveLength(24);
      expect(HOURS_24[0]).toBe('00');
      expect(HOURS_24[23]).toBe('23');
      expect(MINUTES_5_STEP).toHaveLength(12);
      expect(MINUTES_5_STEP[0]).toBe('00');
      expect(MINUTES_5_STEP[11]).toBe('55');
    });

    it('parses, formats, and steps minutes cleanly across hour/day boundaries', () => {
      expect(parseTimeHmParts('12:55:00')).toEqual({ hour: 12, minute: 55 });
      expect(parseTimeHmParts('20.20')).toEqual({ hour: 20, minute: 20 });
      expect(parseTimeHmParts('25:00')).toBeNull();
      expect(formatTimeHm(9, 5)).toBe('09:05');

      expect(stepMinuteInTimeHm('12:59', 1)).toBe('13:00');
      expect(stepMinuteInTimeHm('00:00', -1)).toBe('23:59');
    });

    it('computes session duration in minutes and returns null when end < start', () => {
      expect(computeDurationMinutes('12:00', '12:40')).toBe(40);
      expect(computeDurationMinutes('13:00', '14:45')).toBe(105);
      expect(computeDurationMinutes('14:00', '13:30')).toBeNull();
    });

    it('round-trips Indonesian WIB time range labels cleanly', () => {
      expect(parseWibTimeRangeLabel('12.00 - 20.20 WIB')).toEqual({
        startTime: '12:00',
        endTime: '20:20',
      });
      expect(parseWibTimeRangeLabel('08:30 – 17:15 wib')).toEqual({
        startTime: '08:30',
        endTime: '17:15',
      });
      expect(parseWibTimeRangeLabel('Siang s/d Malam')).toBeNull();
      expect(formatWibTimeRangeLabel('12:00', '20:20')).toBe('12.00 - 20.20 WIB');
      expect(formatWibTimeRangeLabel('8:05', '17.45')).toBe('08.05 - 17.45 WIB');
      expect(formatWibTimeRangeLabel('invalid', '20:20')).toBe('invalid - 20:20 WIB');
    });
  });

  describe('CustomSelect keyboard navigation helper', () => {
    it('cycles through enabled options and skips disabled entries cleanly', () => {
      const options = [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B', disabled: true },
        { value: 'c', label: 'C' },
      ] as const;

      expect(getNextEnabledOptionIndex(options, 0, 'ArrowDown')).toBe(2);
      expect(getNextEnabledOptionIndex(options, 2, 'ArrowDown')).toBe(0);
      expect(getNextEnabledOptionIndex(options, 0, 'ArrowUp')).toBe(2);
      expect(getNextEnabledOptionIndex(options, 2, 'Home')).toBe(0);
      expect(getNextEnabledOptionIndex(options, 0, 'End')).toBe(2);
    });
  });

  describe('kickoff timestamp & countdown', () => {
    it('builds WIB kickoff epoch timestamp and computes remaining days/hours/minutes/seconds', () => {
      const targetMs = buildKickoffTimestampMs('2026-12-12', '12:00');
      // 2026-12-12 12:00 WIB == 2026-12-12 05:00 UTC
      expect(targetMs).toBe(Date.UTC(2026, 11, 12, 5, 0, 0));

      const nowMs = Date.UTC(2026, 11, 10, 2, 29, 15);
      const parts = computeCountdownParts(targetMs!, nowMs);
      expect(parts).toEqual({
        isReached: false,
        totalSeconds: 2 * 86400 + 2 * 3600 + 30 * 60 + 45,
        days: 2,
        hours: 2,
        minutes: 30,
        seconds: 45,
      });

      expect(computeCountdownParts(targetMs!, targetMs!)).toEqual({
        isReached: true,
        totalSeconds: 0,
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
      });
    });
  });
});
