'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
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
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="court-header-pattern border-b border-court-navy-elevated text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-full bg-optic-lime"
            />
            <span className="font-heading text-sm font-bold tracking-tight text-white">
              {copy.admin.login.brandBadge}
            </span>
          </div>

          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center rounded border border-white/25 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-150 ease-out hover:border-optic-lime hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-optic-lime"
          >
            {copy.admin.login.backToPublic}
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <section className="overflow-hidden rounded-md border border-border bg-surface-elevated">
          <div className="border-t-4 border-t-optic-lime bg-court-navy px-6 py-5 text-white">
            <h1 className="text-xl font-bold tracking-tight text-white">
              {copy.admin.login.heading}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {copy.admin.login.subheading}
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4 p-6">
            {formError ? (
              <div
                role="alert"
                className="rounded border border-red-200 border-l-4 border-l-danger bg-red-50 px-3.5 py-2.5 text-xs font-medium text-danger"
              >
                {formError}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor={emailId} className="block text-xs font-semibold text-ink">
                {copy.admin.login.emailLabel}
              </label>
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
                className="min-h-[44px] w-full rounded border border-border bg-surface-elevated px-3 py-2 text-base text-ink transition-colors duration-150 ease-out focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-court-blue sm:text-sm"
              />
              {fieldErrors.email ? (
                <p id={`${emailId}-error`} className="text-xs font-medium text-danger">
                  {fieldErrors.email}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={passwordId} className="block text-xs font-semibold text-ink">
                  {copy.admin.login.passwordLabel}
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-xs font-semibold text-court-blue underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
                >
                  {showPassword ? copy.admin.login.hidePassword : copy.admin.login.showPassword}
                </button>
              </div>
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
                className="min-h-[44px] w-full rounded border border-border bg-surface-elevated px-3 py-2 text-base text-ink transition-colors duration-150 ease-out focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-court-blue sm:text-sm"
              />
              {fieldErrors.password ? (
                <p id={`${passwordId}-error`} className="text-xs font-medium text-danger">
                  {fieldErrors.password}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded bg-court-navy px-4 py-2.5 text-sm font-bold text-white transition-colors duration-150 ease-out hover:bg-court-navy-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? copy.admin.login.submitting : copy.admin.login.submit}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
