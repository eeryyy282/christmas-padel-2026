import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/admin-shell';
import { id as copy } from '@/i18n/id';
import { signOutAdminAction } from '@/lib/actions/auth';
import { parseAdminTabParam, parsePoolParam } from '@/lib/public-helpers';
import { getActiveTournamentSnapshot } from '@/lib/queries/tournament';
import { getAdminAccessState } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface AdminPageProps {
  searchParams: Promise<{ tab?: string | string[]; pool?: string | string[] }>;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const access = await getAdminAccessState();

  if (access.status === 'unauthenticated') {
    redirect('/admin/login');
  }

  if (access.status === 'unauthorized') {
    return (
      <div className="flex min-h-screen flex-col bg-surface">
        <header className="court-header-pattern border-b border-court-navy-elevated text-white">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <span className="font-heading text-sm font-bold text-white">{copy.admin.title}</span>
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center rounded border border-white/25 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:border-optic-lime hover:text-optic-lime"
            >
              {copy.admin.login.backToPublic}
            </Link>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12 sm:px-6">
          <section className="overflow-hidden rounded-md border border-border bg-surface-elevated">
            <div className="border-t-4 border-t-danger bg-court-navy px-6 py-4 text-white">
              <h1 className="text-lg font-bold text-white">
                {copy.admin.login.unauthorizedHeading}
              </h1>
            </div>
            <div className="space-y-4 p-6">
              <p className="text-sm leading-relaxed text-ink-muted">
                {copy.admin.login.unauthorizedDescription}
              </p>

              {access.email ? (
                <div className="rounded border border-border-subtle bg-surface-subtle px-3 py-2 text-xs text-ink">
                  <span className="text-ink-muted">{copy.admin.login.signedInAsLabel}:</span>{' '}
                  <span className="font-scoreboard font-semibold">{access.email}</span>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <form action={signOutAdminAction}>
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] items-center justify-center rounded bg-court-navy px-4 py-2 text-xs font-bold text-white hover:bg-court-navy-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
                  >
                    {copy.admin.login.logout}
                  </button>
                </form>

                <Link
                  href="/"
                  className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface-elevated px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-subtle"
                >
                  {copy.admin.nav.publicPortal}
                </Link>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const [resolvedParams, snapshotResult] = await Promise.all([
    searchParams,
    getActiveTournamentSnapshot(),
  ]);
  const initialTab = parseAdminTabParam(resolvedParams.tab);
  const initialPoolId = initialTab === 'scores' ? parsePoolParam(resolvedParams.pool) : null;

  return (
    <AdminShell
      session={access.session}
      snapshotResult={snapshotResult}
      initialTab={initialTab}
      initialPoolId={initialPoolId}
    />
  );
}
