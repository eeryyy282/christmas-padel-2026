import { PadelRacketEmblem } from '@/components/ui/padel-illustrations';

interface BrandedLoadingBarProps {
  label: string;
  subtitle?: string;
}

export function BrandedLoadingBar({ label, subtitle }: BrandedLoadingBarProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex max-w-full items-center gap-3 rounded-md border border-pine-border bg-pine-elevated px-3.5 py-2.5 text-white shadow-xs"
    >
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-2 border-champagne/25 border-t-champagne"
        />
        <PadelRacketEmblem variant="dark" className="h-6 w-6" />
      </div>

      <div className="min-w-0">
        <div className="font-heading text-xs font-bold tracking-tight text-white sm:text-sm">
          {label}
        </div>
        {subtitle ? (
          <p className="mt-0.5 truncate text-[11px] leading-snug text-stone-300">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}
