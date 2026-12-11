'use client';

import { X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { id as copy } from '@/i18n/id';

export type AdminDialogTone = 'default' | 'danger' | 'warning';

interface AdminDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  footer: ReactNode;
  children: ReactNode;
  tone?: AdminDialogTone;
  size?: 'md' | 'lg';
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  busy?: boolean;
}

const TONE_BORDER_CLASS: Record<AdminDialogTone, string> = {
  default: 'border-t-optic-lime',
  danger: 'border-t-danger',
  warning: 'border-t-optic-lime',
};

function isPointOutsideElement(element: HTMLElement, clientX: number, clientY: number) {
  const rect = element.getBoundingClientRect();
  return clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom;
}

export function AdminDialog({
  open,
  onClose,
  title,
  footer,
  children,
  tone = 'default',
  size = 'md',
  onSubmit,
  busy = false,
}: AdminDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const backdropPointerDownRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      backdropPointerDownRef.current = false;
      dialog.showModal();
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    } else if (!open && dialog.open) {
      backdropPointerDownRef.current = false;
      dialog.close();
    }
  }, [open]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDialogElement>) => {
    const boundsTarget = shellRef.current ?? event.currentTarget;
    backdropPointerDownRef.current =
      event.target === event.currentTarget &&
      isPointOutsideElement(boundsTarget, event.clientX, event.clientY);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDialogElement>) => {
    const boundsTarget = shellRef.current ?? event.currentTarget;
    const shouldDismiss =
      !busy &&
      backdropPointerDownRef.current &&
      event.target === event.currentTarget &&
      isPointOutsideElement(boundsTarget, event.clientX, event.clientY);
    backdropPointerDownRef.current = false;
    if (shouldDismiss) {
      onClose();
    }
  };

  const sizeClass = size === 'lg' ? 'max-w-lg' : 'max-w-md';

  const inner = (
    <>
      <div
        className={`flex shrink-0 items-center justify-between gap-3 border-t-4 bg-court-navy px-5 py-3.5 text-white ${TONE_BORDER_CLASS[tone]}`}
      >
        <h2 id={titleId} className="text-base font-bold text-white">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label={copy.common.close}
          className="inline-flex h-11 min-h-[44px] w-11 shrink-0 items-center justify-center rounded border border-white/15 bg-court-navy-elevated text-slate-200 transition-colors hover:border-optic-lime hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-optic-lime disabled:opacity-50"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      <div
        data-dialog-scroll-body="true"
        className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4"
      >
        {children}
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-border bg-white px-5 py-3.5">
        {footer}
      </div>
    </>
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) {
          onClose();
        }
      }}
      onClose={() => {
        if (open) {
          onClose();
        }
      }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className={`m-auto max-h-[90dvh] w-[calc(100vw-1.5rem)] ${sizeClass} overflow-visible bg-transparent p-0 text-ink`}
    >
      {open ? (
        <div
          ref={shellRef}
          className="flex max-h-[90dvh] flex-col overflow-hidden rounded-lg border border-border bg-surface-elevated shadow-xl"
        >
          {onSubmit ? (
            <form
              onSubmit={onSubmit}
              noValidate
              className="flex min-h-0 max-h-[90dvh] flex-1 flex-col"
            >
              {inner}
            </form>
          ) : (
            inner
          )}
        </div>
      ) : null}
    </dialog>
  );
}

export const ADMIN_INPUT_CLASS =
  'h-11 min-h-[44px] w-full rounded border border-border bg-surface-elevated px-3 text-sm text-ink transition-colors duration-150 ease-out hover:border-court-navy/45 focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue disabled:cursor-not-allowed disabled:opacity-60';

export const ADMIN_SECONDARY_BUTTON_CLASS =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded border border-border bg-surface-elevated px-4 text-xs font-semibold text-ink hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-court-blue disabled:opacity-60';

export const ADMIN_PRIMARY_BUTTON_CLASS =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded bg-court-navy px-4 text-xs font-bold text-white transition-colors duration-150 ease-out hover:bg-court-navy-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue disabled:opacity-60';

export const ADMIN_DANGER_BUTTON_CLASS =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded bg-danger px-4 text-xs font-bold text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-danger disabled:opacity-60';

export const ADMIN_GOLD_ON_PINE_BUTTON_CLASS =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded bg-optic-lime px-4 text-xs font-bold text-court-navy transition-colors duration-150 ease-out hover:bg-optic-lime-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-navy disabled:opacity-60';
