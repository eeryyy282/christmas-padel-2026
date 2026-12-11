'use client';

import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  CalendarCheck2,
  Clock,
  Gavel,
  Scale,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import { useId } from 'react';
import { id as copy } from '@/i18n/id';
import { useTournament } from './tournament-provider';

function SectionHeader({ number, title }: { number: string; title: string }) {
  return (
    <header className="flex items-center gap-3 border-b border-border pb-3">
      <span className="font-scoreboard inline-flex h-7 w-9 shrink-0 items-center justify-center rounded bg-pine text-xs font-bold leading-none text-champagne">
        {number}
      </span>
      <h3 className="text-base font-bold tracking-tight text-ink sm:text-lg">{title}</h3>
    </header>
  );
}

export function RulesView() {
  const { rulesConfig, snapshot } = useTournament();
  const headingId = useId();
  const { announcement } = rulesConfig;

  const stageChips = [
    { label: copy.header.raceToStages.group, raceTo: rulesConfig.group_race_to },
    { label: copy.header.raceToStages.qf, raceTo: rulesConfig.qf_race_to },
    { label: copy.header.raceToStages.sf, raceTo: rulesConfig.sf_race_to },
    { label: copy.header.raceToStages.thirdPlace, raceTo: rulesConfig.third_place_race_to },
  ];

  return (
    <section aria-labelledby={headingId} className="space-y-6">
      {/* Editorial Rulebook Masthead */}
      <div className="court-header-pattern overflow-hidden rounded-md border border-pine-border text-white">
        <div className="border-t-4 border-t-champagne px-4 py-5 sm:px-6 sm:py-6">
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="min-w-0 text-xs font-bold tracking-wide text-champagne">
              {copy.rules.eyebrow}
            </span>
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-berry-border bg-berry-tint px-2.5 py-1 text-xs font-bold leading-snug whitespace-normal break-words text-berry">
              <Award aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span>{announcement.categoryLabel}</span>
            </span>
          </div>

          <h2
            id={headingId}
            className="mt-2 text-xl font-bold tracking-tight text-white sm:text-2xl"
          >
            {copy.rules.title}
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-stone-200">
            {copy.rules.subtitle}
          </p>
          <p className="mt-2.5 text-xs font-medium text-stone-300">
            {snapshot.tournament.title} · {snapshot.tournament.venue}
          </p>
        </div>
      </div>

      {/* Section 01: Kategori & Format Pertandingan */}
      <article className="space-y-4 rounded-md border border-border bg-surface-elevated p-4 sm:p-6">
        <SectionHeader number={copy.rules.sectionOne.number} title={copy.rules.sectionOne.title} />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Category & Pool Division Card */}
          <div className="flex min-w-0 flex-col justify-between rounded-md border border-berry-border bg-berry-tint/65 p-4">
            <div className="space-y-2.5">
              <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-bold text-berry">
                  <Users aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>{copy.rules.sectionOne.poolFormatCardLabel}</span>
                </span>
                <span className="inline-flex max-w-full items-center rounded-md border border-berry-border bg-white px-2.5 py-1 text-xs font-semibold leading-snug whitespace-normal break-words text-berry">
                  {announcement.categoryLabel}
                </span>
              </div>

              <p className="text-sm font-semibold leading-relaxed text-ink">
                {announcement.formatDescription}
              </p>
            </div>

            <p className="mt-3 border-t border-berry-border/75 pt-2.5 text-xs leading-relaxed text-ink-muted">
              {copy.rules.sectionOne.poolAdvanceNote}
            </p>
          </div>

          {/* Scoring Scheme (Race-To) Card */}
          <div className="flex min-w-0 flex-col justify-between rounded-md border border-border bg-surface-subtle p-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-pine">
                <Trophy aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>{copy.rules.sectionOne.scoringCardLabel}</span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                {stageChips.map((chip) => (
                  <div
                    key={chip.label}
                    className="min-w-0 rounded border border-border bg-surface-elevated px-3 py-2"
                  >
                    <div className="text-[11px] font-medium leading-snug text-ink-muted">
                      {chip.label}
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-ink">
                      {copy.knockout.raceToPrefix}{' '}
                      <span className="font-scoreboard text-sm text-pine">{chip.raceTo}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded border border-pine bg-pine px-3.5 py-2.5 text-white">
              <span className="text-xs font-bold text-white">
                {copy.rules.sectionOne.finalStageLabel}
              </span>
              <span className="text-xs font-bold text-white">
                {copy.knockout.raceToPrefix}{' '}
                <span className="font-scoreboard text-base text-champagne">
                  {rulesConfig.final_race_to}
                </span>
              </span>
            </div>
          </div>

          {/* Golden Point & Deciding Service Card */}
          <div className="min-w-0 rounded-md border border-border bg-surface-elevated p-4">
            <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-bold text-pine">
                <Zap aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>{copy.rules.sectionOne.servicePointCardLabel}</span>
              </span>
              <span
                className={`inline-flex max-w-full items-center rounded-md px-2.5 py-1 text-[11px] font-bold leading-snug whitespace-normal break-words ${
                  rulesConfig.golden_point
                    ? 'bg-pine text-champagne'
                    : 'border border-border bg-surface-subtle text-ink-muted'
                }`}
              >
                {rulesConfig.golden_point
                  ? copy.rules.sectionOne.goldenPointBadge
                  : copy.rules.sectionOne.standardDeuceBadge}
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-ink">
              {announcement.servicePointRule}
            </p>
          </div>

          {/* Odd-Point Court Change Card */}
          <div className="rounded-md border border-border bg-surface-elevated p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-pine">
              <ArrowLeftRight aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>{copy.rules.sectionOne.courtChangeCardLabel}</span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-ink">
              {announcement.courtChangeRule}
            </p>
          </div>
        </div>
      </article>

      {/* Section 02: Penentuan Pemenang & Klasemen Pool */}
      <article className="space-y-4 rounded-md border border-border bg-surface-elevated p-4 sm:p-6">
        <SectionHeader number={copy.rules.sectionTwo.number} title={copy.rules.sectionTwo.title} />

        <p className="text-sm text-ink-muted">{copy.rules.sectionTwo.subtitle}</p>

        <ol className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {copy.rules.sectionTwo.steps.map((step) => (
            <li
              key={step.rank}
              className="flex min-w-0 flex-col justify-between rounded-md border border-border bg-surface-subtle p-4"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-scoreboard inline-flex h-7 w-7 shrink-0 items-center justify-center rounded bg-pine text-xs font-bold leading-none text-champagne">
                    {step.rank}
                  </span>
                  <span className="inline-flex min-h-6 max-w-full items-center rounded border border-border bg-surface-elevated px-2 py-1 text-[11px] font-semibold leading-snug whitespace-normal break-words text-ink-muted">
                    {step.badge}
                  </span>
                </div>
                <h4 className="mt-3 text-sm font-bold text-ink">{step.title}</h4>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>

        {/* High-Contrast Mathematical Formula Block */}
        <div className="rounded-md border border-pine-border bg-pine p-4 text-white sm:p-5">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-champagne">
            <Scale aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{copy.rules.sectionTwo.formulaHeading}</span>
          </div>

          <div className="mt-2.5 rounded border border-pine-border bg-pine-elevated px-3.5 py-3 sm:px-4">
            <code className="font-scoreboard block text-xs font-bold leading-relaxed whitespace-normal break-words text-champagne sm:text-base">
              {copy.rules.sectionTwo.formulaText}
            </code>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-stone-200">
            {copy.rules.sectionTwo.formulaExample}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-stone-300">
            {copy.rules.sectionTwo.refereeTieFallback}
          </p>
        </div>
      </article>

      {/* Section 03: Ketentuan Peserta & Pendaftaran */}
      <article className="space-y-4 rounded-md border border-border bg-surface-elevated p-4 sm:p-6">
        <SectionHeader
          number={copy.rules.sectionThree.number}
          title={copy.rules.sectionThree.title}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-md border border-border bg-surface-subtle p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-pine">
              <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0" />
              <h4>{copy.rules.sectionThree.verificationTitle}</h4>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink">{announcement.verificationRule}</p>
          </div>

          <div className="rounded-md border border-border bg-surface-subtle p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-pine">
              <UserCheck aria-hidden="true" className="h-4 w-4 shrink-0" />
              <h4>{copy.rules.sectionThree.rosterLockTitle}</h4>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink">{announcement.rosterLockRule}</p>
          </div>
        </div>
      </article>

      {/* Section 04: Kehadiran, Jadwal & Tata Tertib */}
      <article className="space-y-4 rounded-md border border-border bg-surface-elevated p-4 sm:p-6">
        <SectionHeader
          number={copy.rules.sectionFour.number}
          title={copy.rules.sectionFour.title}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Prominent 45-Minute Arrival Callout (Deep Pine Emerald + Champagne Gold) */}
          <div className="rounded-md border border-pine border-l-4 border-l-champagne bg-pine p-4 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-champagne">
                <Clock aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>
                  {copy.rules.sectionFour.arrivalBadgePrefix}{' '}
                  <span className="font-scoreboard-inline font-bold">
                    {announcement.arrivalMinutes}
                  </span>{' '}
                  {copy.rules.sectionFour.arrivalBadgeSuffix}
                </span>
              </span>
            </div>
            <h4 className="mt-2 text-sm font-bold text-white">
              {copy.rules.sectionFour.arrivalTitle}
            </h4>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-200">
              {announcement.arrivalRule}
            </p>
          </div>

          {/* Prominent 3 x 3 Minute WO Callout (Berry Crimson) */}
          <div className="rounded-md border border-berry-border border-l-4 border-l-berry bg-berry-tint p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-berry">
                <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>{copy.rules.sectionFour.woBadge}</span>
              </span>
            </div>
            <h4 className="mt-2 text-sm font-bold text-ink">{copy.rules.sectionFour.woTitle}</h4>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">{announcement.woCallRule}</p>
          </div>

          {/* Schedule Compliance */}
          <div className="rounded-md border border-border bg-surface-subtle p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-pine">
              <CalendarCheck2 aria-hidden="true" className="h-4 w-4 shrink-0" />
              <h4>{copy.rules.sectionFour.scheduleTitle}</h4>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink">
              {announcement.scheduleComplianceRule}
            </p>
          </div>

          {/* Referee Final Decision */}
          <div className="rounded-md border border-border bg-surface-subtle p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-pine">
              <Gavel aria-hidden="true" className="h-4 w-4 shrink-0" />
              <h4>{copy.rules.sectionFour.refereeTitle}</h4>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink">{announcement.refereeFinalRule}</p>
          </div>
        </div>
      </article>
    </section>
  );
}
