import { id as copy } from '@/i18n/id';

const SKELETON_ROWS = [1, 2, 3, 4, 5, 6] as const;

export default function PublicLoading() {
  return (
    <div
      aria-busy="true"
      aria-label={copy.common.loading}
      className="min-h-screen bg-surface text-ink"
    >
      {/* Header skeleton matching Premier Court EventHeader height */}
      <header className="court-header-pattern border-b border-court-navy-elevated">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div className="h-8 w-64 rounded bg-court-navy-elevated" />
              <div className="h-4 w-80 max-w-full rounded bg-court-navy-elevated" />
            </div>
            <div className="flex items-center gap-3">
              <div className="h-7 w-16 rounded bg-court-navy-elevated" />
              <div className="h-7 w-24 rounded bg-court-navy-elevated" />
            </div>
          </div>

          <div className="mt-4 border-t border-white/10 pt-3">
            <div className="h-5 w-96 max-w-full rounded bg-court-navy-elevated" />
          </div>

          {/* Active session banner skeleton */}
          <div className="mt-4 rounded-md border border-white/10 border-l-4 border-l-optic-lime bg-court-navy-elevated px-4 py-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <div className="h-3.5 w-48 rounded bg-white/10" />
                <div className="h-5 w-72 max-w-full rounded bg-white/10" />
              </div>
              <div className="h-3.5 w-40 rounded bg-white/10" />
            </div>
          </div>
        </div>
      </header>

      {/* Sticky tab bar skeleton */}
      <div className="border-b border-border bg-surface-elevated">
        <div className="mx-auto flex max-w-6xl gap-6 px-4 py-3.5 sm:px-6">
          <div className="h-4 w-14 rounded bg-surface-muted" />
          <div className="h-4 w-20 rounded bg-surface-muted" />
          <div className="h-4 w-16 rounded bg-surface-muted" />
          <div className="h-4 w-18 rounded bg-surface-muted" />
        </div>
      </div>

      {/* Main rundown skeleton matching mobile cards and desktop table */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="h-6 w-44 rounded bg-surface-muted" />
          <div className="flex gap-1">
            <div className="h-7 w-16 rounded bg-surface-muted" />
            <div className="h-7 w-24 rounded bg-surface-muted" />
            <div className="h-7 w-16 rounded bg-surface-muted" />
            <div className="h-7 w-16 rounded bg-surface-muted" />
          </div>
        </div>

        {/* Mobile stacked card skeletons */}
        <div className="mt-4 space-y-3 md:hidden">
          {SKELETON_ROWS.map((row) => (
            <div
              key={row}
              className="space-y-2 rounded-md border border-border bg-surface-elevated p-4"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 w-36 rounded bg-surface-muted" />
                <div className="h-5 w-16 rounded bg-surface-muted" />
              </div>
              <div className="h-5 w-56 max-w-full rounded bg-surface-muted" />
              <div className="h-4 w-full rounded bg-surface-muted" />
              <div className="border-t border-border pt-2">
                <div className="h-3.5 w-44 rounded bg-surface-muted" />
              </div>
            </div>
          ))}
        </div>

        {/* Desktop table skeleton */}
        <div className="mt-4 hidden overflow-hidden rounded-md border border-border bg-surface-elevated md:block">
          <div className="grid grid-cols-12 gap-4 bg-court-navy px-4 py-3">
            <div className="col-span-3 h-3.5 w-24 rounded bg-white/20" />
            <div className="col-span-4 h-3.5 w-28 rounded bg-white/20" />
            <div className="col-span-2 h-3.5 w-20 rounded bg-white/20" />
            <div className="col-span-2 h-3.5 w-16 rounded bg-white/20" />
            <div className="col-span-1 h-3.5 w-12 rounded bg-white/20" />
          </div>
          <div className="divide-y divide-border">
            {SKELETON_ROWS.map((row) => (
              <div key={row} className="grid grid-cols-12 items-start gap-4 px-4 py-3.5">
                <div className="col-span-3 space-y-1.5">
                  <div className="h-4 w-32 rounded bg-surface-muted" />
                  <div className="h-3 w-16 rounded bg-surface-muted" />
                </div>
                <div className="col-span-4 space-y-1.5">
                  <div className="h-4 w-56 rounded bg-surface-muted" />
                  <div className="h-3 w-full rounded bg-surface-muted" />
                </div>
                <div className="col-span-2 h-4 w-24 rounded bg-surface-muted" />
                <div className="col-span-2 h-4 w-24 rounded bg-surface-muted" />
                <div className="col-span-1 h-5 w-16 rounded bg-surface-muted" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
