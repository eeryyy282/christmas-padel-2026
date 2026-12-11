'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { id as copy } from '@/i18n/id';

export type AdminToastTone = 'success' | 'error' | 'warning';

export interface AdminToastInput {
  tone: AdminToastTone;
  message: string;
}

interface AdminToastItem extends AdminToastInput {
  id: number;
}

interface AdminToastContextValue {
  notify: (toast: AdminToastInput) => void;
}

const TOAST_DURATION_MS = 4000;
const MAX_VISIBLE_TOASTS = 4;

const AdminToastContext = createContext<AdminToastContextValue>({
  notify: () => {},
});

export function useAdminToast(): AdminToastContextValue {
  return useContext(AdminToastContext);
}

export function AdminToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<AdminToastItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, number>>(new Map());

  const dismiss = useCallback((toastId: number) => {
    const timer = timersRef.current.get(toastId);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(toastId);
    }
    setToasts((current) => current.filter((item) => item.id !== toastId));
  }, []);

  const notify = useCallback(({ tone, message }: AdminToastInput) => {
    const trimmed = message.trim();
    if (!trimmed) {
      return;
    }

    const id = nextIdRef.current;
    nextIdRef.current += 1;

    setToasts((current) => {
      const next = [...current, { id, tone, message: trimmed }];
      if (next.length > MAX_VISIBLE_TOASTS) {
        const evicted = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
        for (const item of evicted) {
          const timer = timersRef.current.get(item.id);
          if (timer !== undefined) {
            window.clearTimeout(timer);
            timersRef.current.delete(item.id);
          }
        }
        return next.slice(-MAX_VISIBLE_TOASTS);
      }
      return next;
    });

    const timer = window.setTimeout(() => {
      timersRef.current.delete(id);
      setToasts((current) => current.filter((item) => item.id !== id));
    }, TOAST_DURATION_MS);
    timersRef.current.set(id, timer);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  return (
    <AdminToastContext.Provider value={{ notify }}>
      {children}

      <div
        aria-live="polite"
        aria-relevant="additions text"
        className="pointer-events-none fixed inset-x-4 top-4 z-[80] flex flex-col gap-2 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:top-auto sm:w-full sm:max-w-sm"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const isSuccess = toast.tone === 'success';
            const isWarning = toast.tone === 'warning';
            const isError = toast.tone === 'error';

            const containerClass = isSuccess
              ? 'border-pine-border border-l-champagne bg-pine text-white'
              : isWarning
                ? 'border-amber-300 border-l-warning bg-surface-elevated text-ink'
                : 'border-berry-border border-l-danger bg-surface-elevated text-ink';

            const closeButtonClass = isSuccess
              ? 'text-stone-300 hover:bg-pine-elevated hover:text-champagne focus-visible:outline-champagne'
              : 'text-ink-muted hover:bg-surface-subtle hover:text-ink focus-visible:outline-court-blue';

            return (
              <motion.div
                key={toast.id}
                role={isError ? 'alert' : 'status'}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className={`pointer-events-auto flex items-start gap-2.5 rounded-md border border-l-4 px-3.5 py-3 text-xs font-semibold shadow-lg ${containerClass}`}
              >
                {isSuccess ? (
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-champagne"
                  />
                ) : isWarning ? (
                  <AlertTriangle
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                  />
                ) : (
                  <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                )}

                <p className="min-w-0 flex-1 leading-relaxed">{toast.message}</p>

                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label={copy.admin.toast.closeAria}
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded transition-colors focus-visible:outline-2 ${closeButtonClass}`}
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </AdminToastContext.Provider>
  );
}
