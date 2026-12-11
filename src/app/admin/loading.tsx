import { BrandedLoadingBar } from '@/components/ui/branded-loading-bar';
import { id as copy } from '@/i18n/id';

const ADMIN_CARDS = [1, 2, 3, 4] as const;

export default function AdminLoading() {
  return (
    <div
      aria-busy="true"
      aria-label={copy.loadingStates.adminPanel}
      className="relative min-h-screen bg-surface text-ink"
    >
      <BrandedLoadingBar
        label={copy.loadingStates.adminPanel}
        subtitle={copy.loadingStates.adminSubtitle}
      />

      {/* Compact Deep Pine Emerald Admin Top Bar */}
      <header className="court-header-pattern border-b border-pine-border text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="skeleton-shimmer-dark h-7 w-7 rounded bg-pine-elevated" />
            <div className="skeleton-shimmer-dark h-5 w-48 rounded bg-pine-elevated" />
          </div>
          <div className="flex items-center gap-2.5">
            <div className="skeleton-shimmer-dark h-9 w-36 rounded bg-pine-elevated" />
            <div className="skeleton-shimmer-dark h-9 w-24 rounded bg-pine-elevated" />
          </div>
        </div>
      </header>

      {/* Sticky 5-Tab Admin Navigation Skeleton */}
      <div className="border-b border-border bg-surface-elevated">
        <div className="mx-auto flex max-w-6xl gap-6 px-4 py-3.5 sm:px-6">
          <div className="skeleton-shimmer h-4 w-16 rounded bg-surface-muted" />
          <div className="skeleton-shimmer h-4 w-20 rounded bg-surface-muted" />
          <div className="skeleton-shimmer h-4 w-20 rounded bg-surface-muted" />
          <div className="skeleton-shimmer h-4 w-20 rounded bg-surface-muted" />
          <div className="skeleton-shimmer h-4 w-24 rounded bg-surface-muted" />
        </div>
      </div>

      {/* Admin Workspace Card Skeleton */}
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="skeleton-shimmer h-6 w-52 rounded bg-surface-muted" />
            <div className="skeleton-shimmer h-3.5 w-80 max-w-full rounded bg-surface-muted" />
          </div>
          <div className="flex gap-2">
            <div className="skeleton-shimmer h-11 w-32 rounded bg-surface-muted" />
            <div className="skeleton-shimmer h-11 w-36 rounded bg-surface-muted" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {ADMIN_CARDS.map((card) => (
            <div
              key={card}
              className="overflow-hidden rounded-md border border-border bg-surface-elevated"
            >
              <div className="space-y-2.5 bg-pine px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="skeleton-shimmer-dark h-5 w-28 rounded bg-white/15" />
                  <div className="skeleton-shimmer-dark h-6 w-20 rounded bg-white/15" />
                </div>
                <div className="skeleton-shimmer-dark h-2 w-full rounded-full bg-white/15" />
              </div>
              <div className="space-y-3 p-4">
                <div className="skeleton-shimmer h-10 w-full rounded bg-surface-muted" />
                <div className="skeleton-shimmer h-10 w-full rounded bg-surface-muted" />
                <div className="skeleton-shimmer h-10 w-full rounded bg-surface-muted" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
