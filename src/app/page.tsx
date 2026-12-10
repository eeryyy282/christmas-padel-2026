import Link from 'next/link';
import { Suspense } from 'react';
import { PublicTournamentShell } from '@/components/public/public-tournament-shell';
import { TournamentProvider } from '@/components/public/tournament-provider';
import { id as copy } from '@/i18n/id';
import { parseTabParam } from '@/lib/public-helpers';
import { getActiveTournamentSnapshot } from '@/lib/queries/tournament';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams: Promise<{ tab?: string | string[] }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const [resolvedParams, result] = await Promise.all([searchParams, getActiveTournamentSnapshot()]);
  const initialTab = parseTabParam(resolvedParams.tab);

  if (!result.ok) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 px-4 py-12 sm:px-6">
        <div className="rounded-md border border-border border-l-4 border-l-danger bg-surface-elevated p-6">
          <h1 className="text-xl font-bold tracking-tight text-ink">
            {copy.publicStates.loadErrorTitle}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">{copy.publicStates.loadErrorDescription}</p>
        </div>
      </main>
    );
  }

  if (!result.snapshot) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 px-4 py-12 sm:px-6">
        <div className="rounded-md border border-border bg-surface-elevated p-6">
          <h1 className="text-xl font-bold tracking-tight text-ink">
            {copy.publicStates.noActiveTitle}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">{copy.publicStates.noActiveDescription}</p>
          <div className="mt-4">
            <Link
              href="/admin"
              className="text-sm font-semibold text-court-blue underline-offset-4 hover:underline"
            >
              {copy.header.adminLink}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <TournamentProvider initialSnapshot={result.snapshot}>
      <Suspense fallback={null}>
        <PublicTournamentShell initialTab={initialTab} />
      </Suspense>
    </TournamentProvider>
  );
}
