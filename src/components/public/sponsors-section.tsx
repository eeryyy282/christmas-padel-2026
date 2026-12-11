import Image from 'next/image';
import { id as copy } from '@/i18n/id';
import { OFFICIAL_SPONSORS } from '@/lib/sponsors';

export function SponsorsSection() {
  return (
    <section
      aria-label={copy.sponsors.regionAria}
      className="mx-auto max-w-6xl px-4 pb-10 pt-2 sm:px-6"
    >
      <div className="rounded-xl border border-border bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col items-start gap-2 border-b border-border-subtle pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center rounded bg-pine px-2.5 py-1 text-[11px] font-bold tracking-wide text-champagne">
              {copy.sponsors.eyebrow}
            </span>
            <h2 className="font-heading text-sm font-bold tracking-tight text-pine sm:text-base">
              {copy.sponsors.title}
            </h2>
          </div>
        </div>

        <ul className="mt-5 grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 md:grid-cols-7 lg:grid-cols-7">
          {OFFICIAL_SPONSORS.map((sponsor) => (
            <li
              key={sponsor.id}
              className="flex h-16 min-w-0 items-center justify-center rounded-lg border border-border-subtle/70 bg-white p-2.5 transition-colors duration-150 hover:border-pine/30 sm:h-20 sm:p-3"
            >
              <Image
                src={sponsor.logoSrc}
                alt={sponsor.name}
                width={160}
                height={80}
                unoptimized
                loading="lazy"
                className="max-h-full max-w-full object-contain"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
