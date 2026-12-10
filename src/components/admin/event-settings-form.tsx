'use client';

import { AlertCircle, Eye, Loader2, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useState, useTransition, type FormEvent } from 'react';
import { DatePicker } from '@/components/ui/date-picker';
import { TimePicker } from '@/components/ui/time-picker';
import { id as copy } from '@/i18n/id';
import { updateTournamentSettingsAction } from '@/lib/actions/tournament';
import {
  computeDurationMinutes,
  formatWibTimeRangeLabel,
  parseWibTimeRangeLabel,
} from '@/lib/date-time-helpers';
import { parseRulesConfig } from '@/lib/public-helpers';
import type { TournamentRow } from '@/lib/supabase/types';

interface EventSettingsFormProps {
  tournament: TournamentRow;
}

const UNIFORM_INPUT_CLASS =
  'h-11 w-full rounded border border-border bg-surface-elevated px-3 text-sm text-ink transition-colors duration-150 ease-out hover:border-court-navy/45 focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue';

export function EventSettingsForm({ tournament }: EventSettingsFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const baseId = useId();

  const initialRules = parseRulesConfig(tournament.rules_config);
  const initialParsedRange = parseWibTimeRangeLabel(tournament.time_range_label);

  const [title, setTitle] = useState(tournament.title);
  const [venue, setVenue] = useState(tournament.venue);
  const [eventDate, setEventDate] = useState(tournament.event_date);
  const [rangeStart, setRangeStart] = useState(initialParsedRange?.startTime ?? '12:00');
  const [rangeEnd, setRangeEnd] = useState(initialParsedRange?.endTime ?? '20:20');
  const [formatLabel, setFormatLabel] = useState(tournament.format_label);
  const [courtCount, setCourtCount] = useState(String(tournament.court_count));

  const [groupRaceTo, setGroupRaceTo] = useState(String(initialRules.group_race_to));
  const [playoffRaceTo, setPlayoffRaceTo] = useState(String(initialRules.playoff_race_to));
  const [qfRaceTo, setQfRaceTo] = useState(String(initialRules.qf_race_to));
  const [sfRaceTo, setSfRaceTo] = useState(String(initialRules.sf_race_to));
  const [thirdPlaceRaceTo, setThirdPlaceRaceTo] = useState(
    String(initialRules.third_place_race_to),
  );
  const [finalRaceTo, setFinalRaceTo] = useState(String(initialRules.final_race_to));
  const [goldenPoint, setGoldenPoint] = useState(initialRules.golden_point);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const derivedTimeRangeLabel = useMemo(
    () => formatWibTimeRangeLabel(rangeStart, rangeEnd, copy.common.wib),
    [rangeEnd, rangeStart],
  );

  const rangeDurationMinutes = useMemo(
    () => computeDurationMinutes(rangeStart, rangeEnd),
    [rangeEnd, rangeStart],
  );
  const isTimeRangeValid = rangeDurationMinutes !== null && rangeDurationMinutes > 0;

  const clearFieldError = (key: string) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleRangeStartChange = (nextStart: string) => {
    setRangeStart(nextStart);
    clearFieldError('time_range_label');
  };

  const handleRangeEndChange = (nextEnd: string) => {
    setRangeEnd(nextEnd);
    clearFieldError('time_range_label');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);
    setFieldErrors({});

    if (!isTimeRangeValid) {
      setFieldErrors({ time_range_label: copy.validation.endMustBeAfterStart });
      setFeedback({ type: 'error', message: copy.validation.endMustBeAfterStart });
      return;
    }

    const payload = {
      id: tournament.id,
      title,
      venue,
      event_date: eventDate,
      time_range_label: derivedTimeRangeLabel,
      format_label: formatLabel,
      court_count: Number(courtCount),
      rules_config: {
        group_race_to: Number(groupRaceTo),
        playoff_race_to: Number(playoffRaceTo),
        qf_race_to: Number(qfRaceTo),
        sf_race_to: Number(sfRaceTo),
        third_place_race_to: Number(thirdPlaceRaceTo),
        final_race_to: Number(finalRaceTo),
        golden_point: goldenPoint,
      },
    };

    startTransition(async () => {
      const result = await updateTournamentSettingsAction(payload);
      if (!result.ok) {
        setFeedback({ type: 'error', message: result.error });
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      setFeedback({ type: 'success', message: copy.admin.settings.savedSuccess });
      router.refresh();
    });
  };

  const raceFields = [
    {
      key: 'rules_config.group_race_to',
      label: copy.admin.settings.groupRaceTo,
      value: groupRaceTo,
      onChange: setGroupRaceTo,
    },
    {
      key: 'rules_config.playoff_race_to',
      label: copy.admin.settings.playoffRaceTo,
      value: playoffRaceTo,
      onChange: setPlayoffRaceTo,
    },
    {
      key: 'rules_config.qf_race_to',
      label: copy.admin.settings.qfRaceTo,
      value: qfRaceTo,
      onChange: setQfRaceTo,
    },
    {
      key: 'rules_config.sf_race_to',
      label: copy.admin.settings.sfRaceTo,
      value: sfRaceTo,
      onChange: setSfRaceTo,
    },
    {
      key: 'rules_config.third_place_race_to',
      label: copy.admin.settings.thirdPlaceRaceTo,
      value: thirdPlaceRaceTo,
      onChange: setThirdPlaceRaceTo,
    },
    {
      key: 'rules_config.final_race_to',
      label: copy.admin.settings.finalRaceTo,
      value: finalRaceTo,
      onChange: setFinalRaceTo,
    },
  ] as const;

  return (
    <section aria-labelledby={`${baseId}-heading`} className="space-y-4">
      <div>
        <h2 id={`${baseId}-heading`} className="text-lg font-bold tracking-tight text-ink">
          {copy.admin.settings.heading}
        </h2>
        <p className="mt-1 text-xs text-ink-muted">{copy.admin.settings.subheading}</p>
      </div>

      {feedback ? (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-md border border-l-4 px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 border-l-success bg-emerald-50 text-success'
              : 'border-red-200 border-l-danger bg-red-50 text-danger'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        noValidate
        aria-labelledby={`${baseId}-heading`}
        className="space-y-6"
      >
        {/* Main Tournament Metadata Card (overflow-visible so DatePicker/TimePicker popovers layer cleanly) */}
        <div className="rounded-md border border-border bg-surface-elevated">
          <div className="rounded-t-md bg-court-navy px-4 py-3 text-xs font-bold tracking-tight text-white">
            {copy.admin.settings.metadataSection}
          </div>

          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor={`${baseId}-title`} className="block text-xs font-semibold text-ink">
                {copy.admin.settings.titleLabel}
              </label>
              <input
                id={`${baseId}-title`}
                name="title"
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  clearFieldError('title');
                }}
                aria-invalid={Boolean(fieldErrors.title)}
                aria-describedby={fieldErrors.title ? `${baseId}-title-err` : undefined}
                className={UNIFORM_INPUT_CLASS}
              />
              {fieldErrors.title ? (
                <p id={`${baseId}-title-err`} className="text-xs font-medium text-danger">
                  {fieldErrors.title}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`${baseId}-venue`} className="block text-xs font-semibold text-ink">
                {copy.admin.settings.venueLabel}
              </label>
              <input
                id={`${baseId}-venue`}
                name="venue"
                type="text"
                required
                value={venue}
                onChange={(e) => {
                  setVenue(e.target.value);
                  clearFieldError('venue');
                }}
                aria-invalid={Boolean(fieldErrors.venue)}
                aria-describedby={fieldErrors.venue ? `${baseId}-venue-err` : undefined}
                className={UNIFORM_INPUT_CLASS}
              />
              {fieldErrors.venue ? (
                <p id={`${baseId}-venue-err`} className="text-xs font-medium text-danger">
                  {fieldErrors.venue}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`${baseId}-date`} className="block text-xs font-semibold text-ink">
                {copy.admin.settings.dateLabel}
              </label>
              <DatePicker
                id={`${baseId}-date`}
                name="event_date"
                value={eventDate}
                onChange={(nextDate) => {
                  setEventDate(nextDate);
                  clearFieldError('event_date');
                }}
                ariaInvalid={Boolean(fieldErrors.event_date)}
                ariaDescribedBy={fieldErrors.event_date ? `${baseId}-date-err` : undefined}
              />
              {fieldErrors.event_date ? (
                <p id={`${baseId}-date-err`} className="text-xs font-medium text-danger">
                  {fieldErrors.event_date}
                </p>
              ) : null}
            </div>

            {/* Paired WIB TimePickers + Automatic Non-Editable Live Preview Pill */}
            <div className="space-y-1.5 sm:col-span-2">
              <span className="block text-xs font-semibold text-ink">
                {copy.admin.settings.timeRangeLabel}
              </span>
              <input type="hidden" name="time_range_label" value={derivedTimeRangeLabel} />

              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label
                    htmlFor={`${baseId}-range-start`}
                    className="block text-[11px] font-medium text-ink-muted"
                  >
                    {copy.pickers.startTimeShort}
                  </label>
                  <TimePicker
                    id={`${baseId}-range-start`}
                    name="time_range_start_helper"
                    value={rangeStart}
                    onChange={handleRangeStartChange}
                    ariaInvalid={!isTimeRangeValid || Boolean(fieldErrors.time_range_label)}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor={`${baseId}-range-end`}
                    className="block text-[11px] font-medium text-ink-muted"
                  >
                    {copy.pickers.endTimeShort}
                  </label>
                  <TimePicker
                    id={`${baseId}-range-end`}
                    name="time_range_end_helper"
                    value={rangeEnd}
                    onChange={handleRangeEndChange}
                    ariaInvalid={!isTimeRangeValid || Boolean(fieldErrors.time_range_label)}
                  />
                </div>

                {/* Sleek Non-Editable Live Public Label Preview Pill */}
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-ink-muted">
                    {copy.admin.settings.timeRangePreviewPrefix}
                  </span>
                  {isTimeRangeValid ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex h-11 items-center justify-between gap-2 rounded border border-court-navy bg-court-navy px-3.5 text-white"
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                        <Eye aria-hidden="true" className="h-3.5 w-3.5 text-optic-lime" />
                        <span>{copy.admin.settings.timeRangePreviewPrefix}:</span>
                      </span>
                      <span className="font-scoreboard text-xs font-bold text-optic-lime">
                        {derivedTimeRangeLabel}
                      </span>
                    </div>
                  ) : (
                    <div
                      role="alert"
                      className="flex h-11 items-center gap-2 rounded border border-red-200 bg-red-50 px-3 text-xs font-semibold text-danger"
                    >
                      <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
                      <span className="truncate">{copy.validation.endMustBeAfterStart}</span>
                    </div>
                  )}
                </div>
              </div>

              {fieldErrors.time_range_label ? (
                <p id={`${baseId}-time-range-err`} className="text-xs font-medium text-danger">
                  {fieldErrors.time_range_label}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`${baseId}-format`} className="block text-xs font-semibold text-ink">
                {copy.admin.settings.formatLabel}
              </label>
              <input
                id={`${baseId}-format`}
                name="format_label"
                type="text"
                required
                value={formatLabel}
                onChange={(e) => {
                  setFormatLabel(e.target.value);
                  clearFieldError('format_label');
                }}
                aria-invalid={Boolean(fieldErrors.format_label)}
                aria-describedby={fieldErrors.format_label ? `${baseId}-format-err` : undefined}
                className={UNIFORM_INPUT_CLASS}
              />
              {fieldErrors.format_label ? (
                <p id={`${baseId}-format-err`} className="text-xs font-medium text-danger">
                  {fieldErrors.format_label}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`${baseId}-courts`} className="block text-xs font-semibold text-ink">
                {copy.admin.settings.courtCountLabel}
              </label>
              <input
                id={`${baseId}-courts`}
                name="court_count"
                type="number"
                min={1}
                step={1}
                required
                inputMode="numeric"
                value={courtCount}
                onChange={(e) => {
                  setCourtCount(e.target.value);
                  clearFieldError('court_count');
                }}
                aria-invalid={Boolean(fieldErrors.court_count)}
                aria-describedby={fieldErrors.court_count ? `${baseId}-courts-err` : undefined}
                className={`font-scoreboard ${UNIFORM_INPUT_CLASS}`}
              />
              {fieldErrors.court_count ? (
                <p id={`${baseId}-courts-err`} className="text-xs font-medium text-danger">
                  {fieldErrors.court_count}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        {/* Race-To Rules Configuration Fieldset */}
        <fieldset className="overflow-hidden rounded-md border border-border bg-surface-elevated">
          <legend className="w-full bg-court-navy px-4 py-3 text-xs font-bold tracking-tight text-white">
            {copy.admin.settings.rulesHeading}
          </legend>

          <div className="space-y-4 p-4 sm:p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {raceFields.map((field) => {
                const inputId = `${baseId}-${field.key}`;
                const errorMsg = fieldErrors[field.key];
                return (
                  <div key={field.key} className="space-y-1.5">
                    <label htmlFor={inputId} className="block text-xs font-semibold text-ink">
                      {field.label}
                    </label>
                    <input
                      id={inputId}
                      name={field.key}
                      type="number"
                      min={1}
                      step={1}
                      required
                      inputMode="numeric"
                      value={field.value}
                      onChange={(e) => {
                        field.onChange(e.target.value);
                        clearFieldError(field.key);
                      }}
                      aria-invalid={Boolean(errorMsg)}
                      aria-describedby={errorMsg ? `${inputId}-err` : undefined}
                      className={`font-scoreboard ${UNIFORM_INPUT_CLASS}`}
                    />
                    {errorMsg ? (
                      <p id={`${inputId}-err`} className="text-xs font-medium text-danger">
                        {errorMsg}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="flex min-h-[44px] items-center gap-3 border-t border-border-subtle pt-4">
              <input
                id={`${baseId}-golden-point`}
                name="golden_point"
                type="checkbox"
                checked={goldenPoint}
                onChange={(e) => setGoldenPoint(e.target.checked)}
                className="h-5 w-5 rounded border-border accent-court-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
              />
              <label
                htmlFor={`${baseId}-golden-point`}
                className="cursor-pointer text-sm font-semibold text-ink"
              >
                {copy.admin.settings.goldenPoint}
              </label>
            </div>
          </div>
        </fieldset>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-11 items-center justify-center gap-2 rounded bg-court-navy px-5 text-sm font-bold text-white transition-colors duration-150 ease-out hover:bg-court-navy-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? (
              <>
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                <span>{copy.admin.settings.savingButton}</span>
              </>
            ) : (
              <>
                <Save aria-hidden="true" className="h-4 w-4" />
                <span>{copy.admin.settings.saveButton}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
