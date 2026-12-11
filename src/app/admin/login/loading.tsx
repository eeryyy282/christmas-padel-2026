import { BrandedLoadingBar } from '@/components/ui/branded-loading-bar';
import { id as copy } from '@/i18n/id';

export default function AdminLoginLoading() {
  return (
    <div
      aria-busy="true"
      aria-label={copy.loadingStates.adminLogin}
      className="flex min-h-screen flex-col bg-surface lg:grid lg:grid-cols-12"
    >
      {/* Desktop (lg+) Left Festive Padel Club Showcase Skeleton */}
      <aside className="court-header-pattern hidden flex-col justify-between border-r border-pine-border p-10 text-white lg:col-span-7 lg:flex xl:p-14">
        <div className="flex items-center justify-between gap-4">
          <div className="skeleton-shimmer-dark h-8 w-52 rounded bg-pine-elevated" />
          <div className="skeleton-shimmer-dark h-8 w-40 rounded bg-pine-elevated" />
        </div>

        <div className="my-auto space-y-5 py-6">
          <div className="skeleton-shimmer-dark h-48 w-full max-w-[420px] rounded-lg bg-pine-elevated" />
          <div className="max-w-xl space-y-2.5">
            <div className="skeleton-shimmer-dark h-5 w-56 rounded bg-pine-elevated" />
            <div className="skeleton-shimmer-dark h-9 w-96 max-w-full rounded bg-pine-elevated" />
            <div className="skeleton-shimmer-dark h-4 w-full rounded bg-pine-elevated" />
          </div>
          <div className="max-w-xl rounded-lg border border-pine-border bg-pine-elevated p-4">
            <div className="skeleton-shimmer-dark h-5 w-64 rounded bg-white/10" />
            <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-pine-border pt-3">
              <div className="skeleton-shimmer-dark h-4 w-32 rounded bg-white/10" />
              <div className="skeleton-shimmer-dark h-4 w-36 rounded bg-white/10" />
              <div className="skeleton-shimmer-dark h-4 w-28 rounded bg-white/10" />
              <div className="skeleton-shimmer-dark h-4 w-24 rounded bg-white/10" />
            </div>
          </div>
        </div>

        <div className="border-t border-pine-border pt-4">
          <div className="skeleton-shimmer-dark h-4 w-64 rounded bg-pine-elevated" />
        </div>
      </aside>

      {/* Mobile (< lg) Deep Pine Header Skeleton */}
      <header className="court-header-pattern border-b border-pine-border px-4 py-4 text-white sm:px-6 lg:hidden">
        <div className="mx-auto max-w-md space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="skeleton-shimmer-dark h-7 w-44 rounded bg-pine-elevated" />
            <div className="skeleton-shimmer-dark h-9 w-20 rounded bg-pine-elevated" />
          </div>
          <div className="skeleton-shimmer-dark h-24 w-full rounded-lg bg-pine-elevated" />
        </div>
      </header>

      {/* Right Sign-In Panel Skeleton on Warm Ivory */}
      <main className="flex flex-1 flex-col justify-between bg-surface px-4 py-7 sm:px-8 lg:col-span-5 lg:px-10 lg:py-10 xl:px-12">
        <div className="hidden justify-end lg:flex">
          <div className="skeleton-shimmer h-9 w-40 rounded bg-surface-muted" />
        </div>

        <div className="mx-auto my-auto w-full max-w-md space-y-5 py-6">
          <BrandedLoadingBar
            label={copy.loadingStates.adminLogin}
            subtitle={copy.loadingStates.adminLoginSubtitle}
          />

          <div className="space-y-4 rounded-lg border border-border bg-surface-elevated p-6 shadow-xs">
            <div className="space-y-2">
              <div className="skeleton-shimmer h-6 w-44 rounded bg-surface-muted" />
              <div className="skeleton-shimmer h-4 w-64 max-w-full rounded bg-surface-muted" />
            </div>
            <div className="space-y-1.5 pt-2">
              <div className="skeleton-shimmer h-3.5 w-24 rounded bg-surface-muted" />
              <div className="skeleton-shimmer h-11 w-full rounded bg-surface-muted" />
            </div>
            <div className="space-y-1.5">
              <div className="skeleton-shimmer h-3.5 w-24 rounded bg-surface-muted" />
              <div className="skeleton-shimmer h-11 w-full rounded bg-surface-muted" />
            </div>
            <div className="skeleton-shimmer h-11 w-full rounded bg-surface-muted" />
          </div>
        </div>

        <div className="flex justify-center">
          <div className="skeleton-shimmer h-3.5 w-56 rounded bg-surface-muted" />
        </div>
      </main>
    </div>
  );
}
