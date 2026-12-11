import { PadelRacketEmblem } from '@/components/ui/padel-illustrations';

interface BrandedLoadingBarProps {
  label: string;
  subtitle?: string;
}

export function BrandedLoadingBar({ label, subtitle }: BrandedLoadingBarProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-surface/55 px-4 backdrop-blur-[2px]">
      <div
        role="status"
        aria-live="polite"
        className="w-full max-w-sm overflow-hidden rounded-lg border border-pine-border bg-pine text-white shadow-xl"
      >
        <div className="flex flex-col items-center px-6 py-5 text-center">
          <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-pine-elevated">
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-spin rounded-full border-[2.5px] border-champagne/25 border-t-champagne"
            />
            <PadelRacketEmblem variant="dark" className="h-9 w-9" />
          </div>

          <div className="mt-3.5 font-heading text-sm font-bold tracking-tight text-white sm:text-base">
            {label}
          </div>

          {subtitle ? (
            <p className="mt-1 text-xs leading-relaxed text-stone-300">{subtitle}</p>
          ) : null}
        </div>

        <div className="h-1 w-full overflow-hidden bg-pine-elevated">
          <div className="animate-loading-bar h-full w-1/3 rounded-full bg-champagne" />
        </div>
      </div>
    </div>
  );
}
