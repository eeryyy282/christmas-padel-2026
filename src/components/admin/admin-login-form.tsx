'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { PadelCourtHeroArt, PadelRacketEmblem } from '@/components/ui/padel-illustrations';
import { id as copy } from '@/i18n/id';
import { signInAdminAction } from '@/lib/actions/auth';

export function AdminLoginForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const emailId = useId();
  const passwordId = useId();
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await signInAdminAction({ email, password });
      if (!result.ok) {
        setFormError(result.error);
        const nextFieldErrors = result.fieldErrors ?? {};
        setFieldErrors(nextFieldErrors);

        if (nextFieldErrors.email) {
          emailInputRef.current?.focus();
        } else if (nextFieldErrors.password) {
          passwordInputRef.current?.focus();
        }
        return;
      }

      router.push(result.data.redirectTo);
      router.refresh();
    });
  };

  return (
    <div className="min-h-screen bg-surface-elevated lg:grid lg:grid-cols-12">
      {/* Desktop (lg+) Left Premier Court Showcase Panel */}
      <aside className="court-header-pattern hidden flex-col justify-between border-r border-court-navy-elevated p-10 text-white lg:col-span-7 lg:flex xl:p-14">
        <div className="flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-3">
            <PadelRacketEmblem variant="dark" className="h-9 w-9" />
            <span className="font-heading text-xs font-bold tracking-wide text-slate-200">
              {copy.admin.login.showcaseEyebrow}
            </span>
          </div>

          <div className="inline-flex items-center gap-2 rounded border border-optic-lime/35 bg-court-navy-elevated px-3 py-1.5 text-xs font-semibold text-optic-lime">
            <span className="relative flex h-2 w-2">
              <span
                aria-hidden="true"
                className="absolute inline-flex h-full w-full animate-ping rounded-full bg-optic-lime opacity-75"
              />
              <span
                aria-hidden="true"
                className="relative inline-flex h-2 w-2 rounded-full bg-optic-lime"
              />
            </span>
            <span>{copy.admin.login.showcaseLiveBadge}</span>
          </div>
        </div>

        <div className="my-auto space-y-6 py-8">
          <PadelCourtHeroArt className="h-auto w-full max-w-[440px]" />

          <div className="max-w-xl space-y-2.5">
            <p className="text-xs font-bold tracking-wide text-optic-lime">
              {copy.admin.login.showcaseSummary}
            </p>
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-white">
              {copy.admin.login.showcaseTitle}
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              {copy.admin.login.showcaseDescription}
            </p>
          </div>
        </div>

        <div className="border-t border-white/10 pt-4 text-xs text-slate-400">
          {copy.admin.login.showcaseFooter}
        </div>
      </aside>

      {/* Mobile (< lg) Compact Court Navy Branded Header Banner */}
      <header className="court-header-pattern border-b border-court-navy-elevated px-4 py-4 text-white sm:px-6 lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <div className="inline-flex min-w-0 items-center gap-2.5">
            <PadelRacketEmblem variant="dark" className="h-7 w-7" />
            <div className="min-w-0">
              <div className="truncate font-heading text-xs font-bold text-white">
                {copy.admin.login.brandBadge}
              </div>
              <div className="truncate text-[11px] font-medium text-optic-lime">
                {copy.admin.login.showcaseSummary}
              </div>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded border border-white/25 bg-white/5 px-3 text-xs font-semibold text-white transition-colors duration-150 hover:border-optic-lime hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-optic-lime"
          >
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{copy.common.back}</span>
          </Link>
        </div>
      </header>

      {/* Right Sign-In Panel */}
      <main className="flex flex-col justify-between bg-surface-subtle px-4 py-8 sm:px-8 lg:col-span-5 lg:bg-surface-elevated lg:px-10 lg:py-10 xl:px-12">
        <div className="hidden justify-end lg:flex">
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded border border-border bg-surface-subtle px-3 text-xs font-semibold text-ink transition-colors duration-150 hover:border-court-navy/50 hover:text-court-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
          >
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{copy.admin.login.backToPublic}</span>
          </Link>
        </div>

        <section className="mx-auto my-auto w-full max-w-sm rounded-md border border-border bg-surface-elevated p-6 shadow-xs lg:border-0 lg:p-0 lg:shadow-none">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              {copy.admin.login.heading}
            </h1>
            <p className="text-sm leading-relaxed text-ink-muted">{copy.admin.login.subheading}</p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <AnimatePresence initial={false}>
              {formError ? (
                <motion.div
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="rounded border border-red-200 border-l-4 border-l-danger bg-red-50 px-3.5 py-2.5 text-xs font-medium text-danger"
                >
                  {formError}
                </motion.div>
              ) : null}
            </AnimatePresence>

            <div className="space-y-1.5">
              <label htmlFor={emailId} className="block text-xs font-semibold text-ink">
                {copy.admin.login.emailLabel}
              </label>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                />
                <input
                  ref={emailInputRef}
                  id={emailId}
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  placeholder={copy.admin.login.emailPlaceholder}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: '' }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? `${emailId}-error` : undefined}
                  className="h-11 w-full rounded border border-border bg-surface-elevated pl-9 pr-3 text-sm text-ink transition-colors duration-150 ease-out hover:border-court-navy/45 focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-court-blue"
                />
              </div>
              {fieldErrors.email ? (
                <p id={`${emailId}-error`} className="text-xs font-medium text-danger">
                  {fieldErrors.email}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor={passwordId} className="block text-xs font-semibold text-ink">
                {copy.admin.login.passwordLabel}
              </label>
              <div className="relative">
                <Lock
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                />
                <input
                  ref={passwordInputRef}
                  id={passwordId}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  enterKeyHint="done"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: '' }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? `${passwordId}-error` : undefined}
                  className="h-11 w-full rounded border border-border bg-surface-elevated pl-9 pr-10 text-sm text-ink transition-colors duration-150 ease-out hover:border-court-navy/45 focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-court-blue"
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={
                    showPassword ? copy.admin.login.hidePassword : copy.admin.login.showPassword
                  }
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-court-blue"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Eye aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password ? (
                <p id={`${passwordId}-error`} className="text-xs font-medium text-danger">
                  {fieldErrors.password}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded bg-court-navy px-4 text-sm font-bold text-white transition-colors duration-150 ease-out hover:bg-optic-lime hover:text-court-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  <span>{copy.admin.login.submitting}</span>
                </>
              ) : (
                <>
                  <span>{copy.admin.login.submit}</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </section>

        <div className="mt-8 text-center text-xs text-ink-muted lg:text-left">
          {copy.meta.siteName}
        </div>
      </main>
    </div>
  );
}
