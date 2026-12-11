'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  Eye,
  EyeOff,
  LayoutGrid,
  Loader2,
  Lock,
  Mail,
  MapPin,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import { PadelCourtHeroArt, PadelRacketEmblem } from '@/components/ui/padel-illustrations';
import { id as copy } from '@/i18n/id';
import { signInAdminAction } from '@/lib/actions/auth';

export interface LoginTournamentSummary {
  title: string;
  venue: string;
  formattedDate: string;
  timeRangeLabel: string;
  courtCount: number;
}

interface AdminLoginFormProps {
  tournamentSummary?: LoginTournamentSummary;
}

const DEFAULT_TOURNAMENT_SUMMARY: LoginTournamentSummary = {
  title: copy.admin.login.fallbackTournamentTitle,
  venue: copy.admin.login.fallbackVenue,
  formattedDate: copy.admin.login.fallbackDate,
  timeRangeLabel: copy.admin.login.fallbackTimeRange,
  courtCount: copy.admin.login.fallbackCourtCount,
};

export function AdminLoginForm({
  tournamentSummary = DEFAULT_TOURNAMENT_SUMMARY,
}: AdminLoginFormProps) {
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
    <div className="flex min-h-screen flex-col bg-surface lg:grid lg:grid-cols-12">
      {/* Desktop (lg+) Left Premier Court Showcase Panel */}
      <aside className="court-header-pattern hidden flex-col justify-between border-r border-court-navy-elevated p-10 text-white lg:col-span-7 lg:flex xl:p-14">
        <div className="flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-3">
            <PadelRacketEmblem variant="dark" className="h-9 w-9" />
            <span className="font-heading text-xs font-bold tracking-wide text-slate-200">
              {copy.admin.login.showcaseEyebrow}
            </span>
          </div>

          <div className="inline-flex h-8 items-center gap-2 rounded border border-optic-lime/35 bg-court-navy-elevated px-3 text-xs font-semibold leading-none text-optic-lime">
            <span className="relative flex h-2 w-2">
              <span
                aria-hidden="true"
                className="animate-live-radar absolute inline-flex h-full w-full rounded-full bg-optic-lime"
              />
              <span
                aria-hidden="true"
                className="relative inline-flex h-2 w-2 rounded-full bg-optic-lime"
              />
            </span>
            <span>{copy.admin.login.showcaseLiveBadge}</span>
          </div>
        </div>

        <div className="my-auto space-y-6 py-6">
          <PadelCourtHeroArt className="h-auto w-full max-w-[420px]" />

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

          {/* Info Turnamen Aktif Summary Card */}
          <div className="max-w-xl rounded-lg border border-white/15 bg-court-navy-elevated p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold tracking-wide text-optic-lime">
                {copy.admin.login.activeTournamentCardTitle}
              </span>
              <span className="font-scoreboard-inline rounded border border-white/15 bg-court-navy px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                {tournamentSummary.courtCount} {copy.header.courtsLabel}
              </span>
            </div>
            <p className="mt-1 font-heading text-base font-bold text-white">
              {tournamentSummary.title}
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-3 text-xs text-slate-200">
              <span className="inline-flex items-center gap-1.5 font-medium text-white">
                <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-optic-lime" />
                <span className="truncate">{tournamentSummary.venue}</span>
              </span>

              <span className="inline-flex items-center gap-1.5">
                <Calendar aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{tournamentSummary.formattedDate}</span>
              </span>

              <span className="inline-flex items-center gap-1.5 text-white">
                <Clock aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="font-scoreboard-inline truncate">
                  {tournamentSummary.timeRangeLabel}
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5">
                <LayoutGrid aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  <span className="font-scoreboard-inline font-semibold text-white">
                    {tournamentSummary.courtCount}
                  </span>{' '}
                  {copy.header.courtsLabel}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 pt-4 text-xs text-slate-400">
          {copy.admin.login.showcaseFooter}
        </div>
      </aside>

      {/* Mobile (< lg) Athletic Mini Showcase Banner with Scaled Visible Court Art */}
      <header className="court-header-pattern border-b border-court-navy-elevated px-4 py-4 text-white sm:px-6 lg:hidden">
        <div className="mx-auto max-w-md space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex min-w-0 items-center gap-2.5">
              <PadelRacketEmblem variant="dark" className="h-7 w-7" />
              <span className="truncate font-heading text-xs font-bold text-white">
                {copy.admin.login.brandBadge}
              </span>
            </div>

            <Link
              href="/"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded border border-white/25 bg-white/5 px-3 text-xs font-semibold text-white transition-colors duration-150 hover:border-optic-lime hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-optic-lime"
            >
              <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{copy.common.back}</span>
            </Link>
          </div>

          {/* Mobile Mini Tournament Showcase + Visible Court Art */}
          <div className="grid grid-cols-[1fr_132px] items-center gap-3 rounded-lg border border-white/15 bg-court-navy-elevated p-3.5 sm:grid-cols-[1fr_168px]">
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-bold tracking-wide text-optic-lime">
                {copy.admin.login.activeTournamentCardTitle}
              </div>
              <div className="truncate font-heading text-sm font-bold text-white sm:text-base">
                {tournamentSummary.title}
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[11px] text-slate-200">
                <span className="inline-flex items-center gap-1 font-medium text-white">
                  <MapPin aria-hidden="true" className="h-3 w-3 shrink-0 text-optic-lime" />
                  <span>{tournamentSummary.venue}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar aria-hidden="true" className="h-3 w-3 shrink-0 text-slate-400" />
                  <span>{tournamentSummary.formattedDate}</span>
                </span>
              </div>
            </div>

            <PadelCourtHeroArt className="h-auto w-full" />
          </div>
        </div>
      </header>

      {/* Right Sign-In Panel on Crisp #F1F5F9 Light Canvas */}
      <main className="flex flex-1 flex-col justify-between bg-surface px-4 py-7 sm:px-8 lg:col-span-5 lg:px-10 lg:py-10 xl:px-12">
        <div className="hidden justify-end lg:flex">
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded border border-slate-200 bg-white px-3 text-xs font-semibold text-ink shadow-2xs transition-colors duration-150 hover:border-court-navy/50 hover:text-court-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
          >
            <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{copy.admin.login.backToPublic}</span>
          </Link>
        </div>

        {/* Refined Elevated White Login Card */}
        <section className="mx-auto my-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="space-y-3">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-surface-subtle">
              <PadelRacketEmblem variant="light" className="h-7 w-7" />
            </div>

            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-ink">
                {copy.admin.login.heading}
              </h1>
              <p className="text-sm leading-relaxed text-ink-muted">
                {copy.admin.login.subheading}
              </p>
            </div>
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

        {/* Creator Watermark (visible on both desktop and mobile) */}
        <footer className="mt-6 text-center text-xs font-medium text-ink-muted">
          {copy.admin.login.creatorWatermark}
        </footer>
      </main>
    </div>
  );
}
