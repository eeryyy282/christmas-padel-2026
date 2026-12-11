'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { id as copy } from '@/i18n/id';
import {
  buildCalendarMonthGrid,
  getTodayIsoDateWib,
  parseIsoDateParts,
  shiftCalendarMonth,
} from '@/lib/date-time-helpers';
import { formatIndonesianDate } from '@/lib/public-helpers';

export interface DatePickerProps {
  id: string;
  name: string;
  value: string;
  onChange: (nextIsoDate: string) => void;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
}

export function DatePicker({
  id,
  name,
  value,
  onChange,
  ariaInvalid = false,
  ariaDescribedBy,
}: DatePickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const parsedSelected = useMemo(() => parseIsoDateParts(value), [value]);
  const [viewMonth, setViewMonth] = useState<{ year: number; monthIndex: number }>(() => {
    if (parsedSelected) {
      return { year: parsedSelected.year, monthIndex: parsedSelected.monthIndex };
    }
    const todayParts = parseIsoDateParts(getTodayIsoDateWib());
    return todayParts
      ? { year: todayParts.year, monthIndex: todayParts.monthIndex }
      : { year: 2026, monthIndex: 11 };
  });

  useEffect(() => {
    if (parsedSelected) {
      setViewMonth({ year: parsedSelected.year, monthIndex: parsedSelected.monthIndex });
    }
  }, [parsedSelected]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const calendarCells = useMemo(
    () => buildCalendarMonthGrid(viewMonth.year, viewMonth.monthIndex),
    [viewMonth.monthIndex, viewMonth.year],
  );

  const todayIso = useMemo(() => getTodayIsoDateWib(), []);
  const monthLabel = copy.pickers.months[viewMonth.monthIndex] ?? '';
  const displayLabel = value ? formatIndonesianDate(value) : copy.pickers.selectDate;

  const handleSelectDate = (isoDate: string) => {
    onChange(isoDate);
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    const nowToday = getTodayIsoDateWib();
    const parts = parseIsoDateParts(nowToday);
    if (parts) {
      setViewMonth({ year: parts.year, monthIndex: parts.monthIndex });
    }
    onChange(nowToday);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <input type="hidden" name={name} value={value} />

      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-describedby={ariaDescribedBy}
        data-invalid={ariaInvalid || undefined}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex h-11 w-full items-center justify-between gap-2 rounded border bg-surface-elevated px-3 text-left text-sm transition-colors duration-150 ease-out focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue ${
          ariaInvalid
            ? 'border-danger text-ink'
            : 'border-border text-ink hover:border-court-navy/50'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Calendar aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
          <span className="truncate font-medium text-ink">{displayLabel}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen ? (
          <motion.div
            role="dialog"
            aria-label={copy.pickers.selectDate}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute left-0 top-[calc(100%+6px)] z-50 w-[min(18rem,calc(100vw-2rem))] rounded-md border border-border bg-surface-elevated p-3 shadow-lg sm:w-80"
          >
            {/* Month Header */}
            <div className="mb-2.5 flex items-center justify-between rounded bg-court-navy px-2 py-1.5 text-white">
              <button
                type="button"
                aria-label={copy.pickers.prevMonth}
                onClick={() =>
                  setViewMonth((prev) => shiftCalendarMonth(prev.year, prev.monthIndex, -1))
                }
                className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-200 transition-colors hover:bg-court-navy-elevated hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-optic-lime"
              >
                <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              </button>

              <span className="font-heading text-xs font-bold tracking-wide text-white">
                {monthLabel}{' '}
                <span className="font-scoreboard-inline font-bold">{viewMonth.year}</span>
              </span>

              <button
                type="button"
                aria-label={copy.pickers.nextMonth}
                onClick={() =>
                  setViewMonth((prev) => shiftCalendarMonth(prev.year, prev.monthIndex, 1))
                }
                className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-200 transition-colors hover:bg-court-navy-elevated hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-optic-lime"
              >
                <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            {/* Monday-First Weekday Headers */}
            <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-ink-muted">
              {copy.pickers.weekdaysShort.map((dayName) => (
                <span key={dayName} className="py-1">
                  {dayName}
                </span>
              ))}
            </div>

            {/* 42-cell Calendar Grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell) => {
                const isSelected = cell.isoDate === value;
                const isToday = cell.isoDate === todayIso;

                let cellStyle = 'text-ink hover:bg-surface-muted/80';
                if (isSelected) {
                  cellStyle =
                    'bg-court-navy font-bold text-white ring-2 ring-inset ring-optic-lime';
                } else if (isToday) {
                  cellStyle =
                    'border border-court-navy/40 bg-surface-subtle font-bold text-court-navy hover:bg-surface-muted';
                } else if (!cell.isCurrentMonth) {
                  cellStyle = 'text-ink-muted/50 hover:bg-surface-subtle hover:text-ink-muted';
                }

                return (
                  <button
                    key={cell.isoDate}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectDate(cell.isoDate)}
                    className={`font-scoreboard flex h-8 w-full items-center justify-center rounded text-xs transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-court-blue ${cellStyle}`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            {/* Quick Footer Actions */}
            <div className="mt-2.5 flex items-center justify-between border-t border-border-subtle pt-2">
              <button
                type="button"
                onClick={handleSelectToday}
                className="rounded px-2.5 py-1 text-xs font-semibold text-court-blue transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-court-blue"
              >
                {copy.pickers.today}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded bg-surface-subtle px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-court-blue"
              >
                {copy.common.close}
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
