'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Clock, Minus, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { id as copy } from '@/i18n/id';
import {
  HOURS_24,
  MINUTES_5_STEP,
  formatTimeHm,
  parseTimeHmParts,
  stepMinuteInTimeHm,
} from '@/lib/date-time-helpers';
import { useFloatingPopover } from './use-floating-popover';

export interface TimePickerProps {
  id: string;
  name: string;
  value: string;
  onChange: (nextTimeHm: string) => void;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  align?: 'left' | 'right' | 'responsive-right';
}

export function TimePicker({
  id,
  name,
  value,
  onChange,
  ariaInvalid = false,
  ariaDescribedBy,
  align = 'left',
}: TimePickerProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const hourListRef = useRef<HTMLDivElement | null>(null);
  const minuteListRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const parsed = useMemo(() => parseTimeHmParts(value) ?? { hour: 12, minute: 0 }, [value]);
  const normalizedValue = formatTimeHm(parsed.hour, parsed.minute);
  const selectedHourStr = String(parsed.hour).padStart(2, '0');
  const selectedMinuteStr = String(parsed.minute).padStart(2, '0');

  const { portalTarget, position } = useFloatingPopover({
    isOpen,
    onClose: () => setIsOpen(false),
    triggerRef,
    menuRef: popoverRef,
    preferredWidth: 256,
    estimatedHeight: 312,
    align,
    restoreFocusOnEscape: true,
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const centerActiveButton = (listEl: HTMLDivElement | null) => {
      if (!listEl) {
        return;
      }
      const activeBtn = listEl.querySelector<HTMLElement>('[data-active="true"]');
      if (!activeBtn) {
        return;
      }
      const targetTop = activeBtn.offsetTop - listEl.clientHeight / 2 + activeBtn.clientHeight / 2;
      listEl.scrollTop = Math.max(0, targetTop);
    };

    const frameId = window.requestAnimationFrame(() => {
      centerActiveButton(hourListRef.current);
      centerActiveButton(minuteListRef.current);
    });

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [isOpen]);

  const handleSelectHour = (hourStr: string) => {
    onChange(formatTimeHm(Number(hourStr), parsed.minute));
  };

  const handleSelectMinute = (minuteStr: string) => {
    onChange(formatTimeHm(parsed.hour, Number(minuteStr)));
  };

  return (
    <div className="relative">
      <input type="hidden" name={name} value={normalizedValue} />

      <button
        ref={triggerRef}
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
        <span className="flex items-center gap-2">
          <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
          <span className="font-scoreboard-inline font-semibold text-ink">{normalizedValue}</span>
          <span className="text-xs font-medium text-ink-muted">{copy.common.wib}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {portalTarget && position
        ? createPortal(
            <AnimatePresence>
              {isOpen ? (
                <motion.div
                  ref={popoverRef}
                  role="dialog"
                  aria-label={copy.pickers.selectTime}
                  data-floating-portal="true"
                  initial={{
                    opacity: 0,
                    y: position.placement === 'top' ? 4 : -4,
                    scale: 0.98,
                  }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{
                    opacity: 0,
                    y: position.placement === 'top' ? 4 : -4,
                    scale: 0.98,
                  }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    position: 'fixed',
                    left: position.left,
                    width: position.width,
                    maxHeight: position.maxHeight,
                    ...(position.placement === 'top'
                      ? { bottom: position.anchorBottom }
                      : { top: position.top }),
                  }}
                  className="z-[70] overflow-y-auto rounded-md border border-border bg-surface-elevated p-3 shadow-lg"
                >
                  {/* Active Readout & 1-Minute Fine Stepper */}
                  <div className="mb-2.5 flex items-center justify-between rounded bg-court-navy px-2.5 py-2 text-white">
                    <span className="font-scoreboard text-sm font-bold text-optic-lime">
                      {normalizedValue}{' '}
                      <span className="font-sans text-[11px] font-semibold text-slate-200">
                        {copy.common.wib}
                      </span>
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={copy.pickers.minuteMinusOne}
                        onClick={() => onChange(stepMinuteInTimeHm(normalizedValue, -1))}
                        className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-court-navy-elevated text-slate-200 transition-colors hover:border-optic-lime hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-optic-lime"
                      >
                        <Minus aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={copy.pickers.minutePlusOne}
                        onClick={() => onChange(stepMinuteInTimeHm(normalizedValue, 1))}
                        className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-court-navy-elevated text-slate-200 transition-colors hover:border-optic-lime hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-optic-lime"
                      >
                        <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Two Selectable Columns: Hours (00-23) & Minutes (00-55) */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="mb-1 text-center text-[11px] font-semibold text-ink-muted">
                        {copy.pickers.hourColumn}
                      </div>
                      <div
                        ref={hourListRef}
                        className="max-h-40 space-y-0.5 overflow-y-auto rounded border border-border-subtle bg-surface-subtle p-1"
                      >
                        {HOURS_24.map((hourStr) => {
                          const isSelected = hourStr === selectedHourStr;
                          return (
                            <button
                              key={hourStr}
                              type="button"
                              data-active={isSelected}
                              aria-pressed={isSelected}
                              onClick={() => handleSelectHour(hourStr)}
                              className={`font-scoreboard flex h-7 w-full items-center justify-center rounded text-xs transition-colors ${
                                isSelected
                                  ? 'bg-court-navy font-bold text-optic-lime'
                                  : 'text-ink hover:bg-surface-muted'
                              }`}
                            >
                              {hourStr}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 text-center text-[11px] font-semibold text-ink-muted">
                        {copy.pickers.minuteColumn}
                      </div>
                      <div
                        ref={minuteListRef}
                        className="max-h-40 space-y-0.5 overflow-y-auto rounded border border-border-subtle bg-surface-subtle p-1"
                      >
                        {MINUTES_5_STEP.map((minStr) => {
                          const isSelected = minStr === selectedMinuteStr;
                          return (
                            <button
                              key={minStr}
                              type="button"
                              data-active={isSelected}
                              aria-pressed={isSelected}
                              onClick={() => handleSelectMinute(minStr)}
                              className={`font-scoreboard flex h-7 w-full items-center justify-center rounded text-xs transition-colors ${
                                isSelected
                                  ? 'bg-court-navy font-bold text-optic-lime'
                                  : 'text-ink hover:bg-surface-muted'
                              }`}
                            >
                              {minStr}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex justify-end border-t border-border-subtle pt-2">
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="rounded bg-court-navy px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-court-navy-elevated focus-visible:outline-2 focus-visible:outline-court-blue"
                    >
                      {copy.pickers.done}
                    </button>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            portalTarget,
          )
        : null}
    </div>
  );
}
