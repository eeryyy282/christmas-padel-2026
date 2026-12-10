'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { id as copy } from '@/i18n/id';

export interface CustomSelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  dotClassName?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface CustomSelectProps<T extends string = string> {
  id: string;
  name?: string;
  value: T;
  options: readonly CustomSelectOption<T>[];
  onChange: (nextValue: T) => void;
  placeholder?: string;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  ariaLabel?: string;
  disabled?: boolean;
  align?: 'left' | 'right';
}

/**
 * Pure keyboard navigation helper for listbox option cycling (skips disabled options).
 */
export function getNextEnabledOptionIndex<T extends string>(
  options: readonly CustomSelectOption<T>[],
  currentIndex: number,
  key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End',
): number {
  const enabledIndices: number[] = [];
  options.forEach((opt, idx) => {
    if (!opt.disabled) {
      enabledIndices.push(idx);
    }
  });

  if (enabledIndices.length === 0) {
    return -1;
  }

  if (key === 'Home') {
    return enabledIndices[0] ?? -1;
  }
  if (key === 'End') {
    return enabledIndices[enabledIndices.length - 1] ?? -1;
  }

  const posInEnabled = enabledIndices.indexOf(currentIndex);
  if (posInEnabled === -1) {
    return key === 'ArrowDown'
      ? (enabledIndices[0] ?? -1)
      : (enabledIndices[enabledIndices.length - 1] ?? -1);
  }

  if (key === 'ArrowDown') {
    const nextPos = (posInEnabled + 1) % enabledIndices.length;
    return enabledIndices[nextPos] ?? -1;
  }

  const prevPos = (posInEnabled - 1 + enabledIndices.length) % enabledIndices.length;
  return enabledIndices[prevPos] ?? -1;
}

export function CustomSelect<T extends string = string>({
  id,
  name,
  value,
  options,
  onChange,
  placeholder = copy.pickers.selectOption,
  ariaInvalid = false,
  ariaDescribedBy,
  ariaLabel,
  disabled = false,
  align = 'left',
}: CustomSelectProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listboxRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const [isOpen, setIsOpen] = useState(false);

  const selectedIndex = useMemo(
    () => options.findIndex((opt) => opt.value === value),
    [options, value],
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const [activeIndex, setActiveIndex] = useState<number>(() =>
    selectedIndex >= 0 ? selectedIndex : 0,
  );

  useEffect(() => {
    if (selectedIndex >= 0) {
      setActiveIndex(selectedIndex);
    }
  }, [selectedIndex]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const activeEl = listboxRef.current?.querySelector<HTMLElement>(
      `[data-option-index="${activeIndex}"]`,
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleGlobalKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [isOpen]);

  const handleSelectOption = (option: CustomSelectOption<T>) => {
    if (option.disabled) {
      return;
    }
    onChange(option.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) {
      return;
    }

    if (
      event.key === 'ArrowDown' ||
      event.key === 'ArrowUp' ||
      event.key === 'Home' ||
      event.key === 'End'
    ) {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        const startIdx =
          selectedIndex >= 0 ? selectedIndex : getNextEnabledOptionIndex(options, -1, 'ArrowDown');
        if (startIdx >= 0) {
          setActiveIndex(startIdx);
        }
        return;
      }

      const nextIdx = getNextEnabledOptionIndex(options, activeIndex, event.key);
      if (nextIdx >= 0) {
        setActiveIndex(nextIdx);
      }
      return;
    }

    if (isOpen && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      const targetOption = options[activeIndex];
      if (targetOption && !targetOption.disabled) {
        handleSelectOption(targetOption);
      }
      return;
    }

    if (isOpen && event.key === 'Tab') {
      setIsOpen(false);
    }
  };

  const activeOptionId =
    isOpen && activeIndex >= 0 && options[activeIndex]
      ? `${listboxId}-opt-${activeIndex}`
      : undefined;

  return (
    <div ref={containerRef} className="relative">
      {name ? <input type="hidden" name={name} value={value} /> : null}

      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={activeOptionId}
        aria-describedby={ariaDescribedBy}
        aria-label={ariaLabel}
        data-invalid={ariaInvalid || undefined}
        onClick={() => {
          if (!disabled) {
            setIsOpen((prev) => !prev);
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`flex h-11 w-full items-center justify-between gap-2 rounded border bg-surface-elevated px-3 text-left text-sm transition-colors duration-150 ease-out focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue disabled:cursor-not-allowed disabled:opacity-60 ${
          ariaInvalid
            ? 'border-danger text-ink'
            : 'border-border text-ink hover:border-court-navy/50'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          {selectedOption?.icon ? (
            <span className="shrink-0 text-ink-muted">{selectedOption.icon}</span>
          ) : selectedOption?.dotClassName ? (
            <span
              aria-hidden="true"
              className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${selectedOption.dotClassName}`}
            />
          ) : null}
          <span
            className={`truncate font-medium ${selectedOption ? 'text-ink' : 'text-ink-muted'}`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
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
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={id}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute top-[calc(100%+6px)] z-50 max-h-64 min-w-full overflow-y-auto rounded-md border border-border bg-surface-elevated p-1.5 shadow-lg ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            {options.map((option, idx) => {
              const isSelected = option.value === value;
              const isHighlighted = idx === activeIndex;

              return (
                <div
                  key={option.value}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  tabIndex={-1}
                  data-option-index={idx}
                  aria-selected={isSelected}
                  aria-disabled={option.disabled || undefined}
                  onMouseEnter={() => {
                    if (!option.disabled) {
                      setActiveIndex(idx);
                    }
                  }}
                  onClick={() => handleSelectOption(option)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleSelectOption(option);
                    }
                  }}
                  className={`flex min-h-[38px] cursor-pointer items-center justify-between gap-2.5 rounded px-2.5 py-2 text-sm transition-colors duration-100 ${
                    option.disabled
                      ? 'cursor-not-allowed opacity-45'
                      : isSelected
                        ? 'bg-court-navy font-semibold text-white'
                        : isHighlighted
                          ? 'bg-surface-muted/80 text-ink'
                          : 'text-ink hover:bg-surface-subtle'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {option.icon ? (
                      <span
                        className={`shrink-0 ${isSelected ? 'text-optic-lime' : 'text-ink-muted'}`}
                      >
                        {option.icon}
                      </span>
                    ) : option.dotClassName ? (
                      <span
                        aria-hidden="true"
                        className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${option.dotClassName}`}
                      />
                    ) : null}

                    <div className="min-w-0">
                      <div className="truncate leading-snug">{option.label}</div>
                      {option.description ? (
                        <div
                          className={`truncate text-[11px] ${
                            isSelected ? 'text-slate-300' : 'text-ink-muted'
                          }`}
                        >
                          {option.description}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {isSelected ? (
                    <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-optic-lime" />
                  ) : null}
                </div>
              );
            })}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
