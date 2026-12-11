'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Camera,
  ChevronDown,
  ExternalLink,
  Eye,
  Link2,
  Loader2,
  RotateCcw,
  Save,
  ScrollText,
} from 'lucide-react';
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
import {
  DEFAULT_RULES_ANNOUNCEMENT,
  normalizeExternalUrl,
  parseRulesConfig,
  resolveDocumentationUrl,
} from '@/lib/public-helpers';
import type { TournamentRow } from '@/lib/supabase/types';
import {
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDialog,
} from './admin-dialog';
import { useAdminToast } from './admin-toast';

interface EventSettingsFormProps {
  tournament: TournamentRow;
  hasActiveOrCompletedMatches?: boolean;
}

const UNIFORM_INPUT_CLASS =
  'h-11 w-full rounded border border-border bg-surface-elevated px-3 text-sm text-ink transition-colors duration-150 ease-out hover:border-pine/45 focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue';

const UNIFORM_TEXTAREA_CLASS =
  'w-full rounded border border-border bg-surface-elevated px-3 py-2.5 text-sm leading-relaxed text-ink transition-colors duration-150 ease-out hover:border-pine/45 focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue';

export function EventSettingsForm({
  tournament,
  hasActiveOrCompletedMatches = false,
}: EventSettingsFormProps) {
  const router = useRouter();
  const { notify } = useAdminToast();
  const [isPending, startTransition] = useTransition();
  const baseId = useId();
  const announcementPanelId = useId();

  const initialRules = parseRulesConfig(tournament.rules_config);
  const initialParsedRange = parseWibTimeRangeLabel(tournament.time_range_label);

  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const [title, setTitle] = useState(tournament.title);
  const [venue, setVenue] = useState(tournament.venue);
  const [eventDate, setEventDate] = useState(tournament.event_date);
  const [rangeStart, setRangeStart] = useState(initialParsedRange?.startTime ?? '12:00');
  const [rangeEnd, setRangeEnd] = useState(initialParsedRange?.endTime ?? '18:00');
  const [formatLabel, setFormatLabel] = useState(tournament.format_label);
  const [courtCount, setCourtCount] = useState(String(tournament.court_count));
  const [documentationUrl, setDocumentationUrl] = useState(
    resolveDocumentationUrl(tournament.rules_config) ?? '',
  );

  const [groupRaceTo, setGroupRaceTo] = useState(String(initialRules.group_race_to));
  const [qfRaceTo, setQfRaceTo] = useState(String(initialRules.qf_race_to));
  const [sfRaceTo, setSfRaceTo] = useState(String(initialRules.sf_race_to));
  const [thirdPlaceRaceTo, setThirdPlaceRaceTo] = useState(
    String(initialRules.third_place_race_to),
  );
  const [finalRaceTo, setFinalRaceTo] = useState(String(initialRules.final_race_to));
  const [goldenPoint, setGoldenPoint] = useState(initialRules.golden_point);

  // Official Announcement Rules State
  const [isAnnouncementOpen, setIsAnnouncementOpen] = useState(true);
  const [categoryLabel, setCategoryLabel] = useState(initialRules.announcement.categoryLabel);
  const [arrivalMinutes, setArrivalMinutes] = useState(
    String(initialRules.announcement.arrivalMinutes),
  );
  const [formatDescription, setFormatDescription] = useState(
    initialRules.announcement.formatDescription,
  );
  const [servicePointRule, setServicePointRule] = useState(
    initialRules.announcement.servicePointRule,
  );
  const [courtChangeRule, setCourtChangeRule] = useState(initialRules.announcement.courtChangeRule);
  const [verificationRule, setVerificationRule] = useState(
    initialRules.announcement.verificationRule,
  );
  const [rosterLockRule, setRosterLockRule] = useState(initialRules.announcement.rosterLockRule);
  const [arrivalRule, setArrivalRule] = useState(initialRules.announcement.arrivalRule);
  const [woCallRule, setWoCallRule] = useState(initialRules.announcement.woCallRule);
  const [scheduleComplianceRule, setScheduleComplianceRule] = useState(
    initialRules.announcement.scheduleComplianceRule,
  );
  const [refereeFinalRule, setRefereeFinalRule] = useState(
    initialRules.announcement.refereeFinalRule,
  );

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
  const validDocumentationUrl = useMemo(
    () => normalizeExternalUrl(documentationUrl),
    [documentationUrl],
  );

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

  const hasRaceToChanged =
    Number(groupRaceTo) !== initialRules.group_race_to ||
    Number(qfRaceTo) !== initialRules.qf_race_to ||
    Number(sfRaceTo) !== initialRules.sf_race_to ||
    Number(thirdPlaceRaceTo) !== initialRules.third_place_race_to ||
    Number(finalRaceTo) !== initialRules.final_race_to ||
    goldenPoint !== initialRules.golden_point;

  const handleResetAnnouncementDefaults = () => {
    setCategoryLabel(DEFAULT_RULES_ANNOUNCEMENT.categoryLabel);
    setArrivalMinutes(String(DEFAULT_RULES_ANNOUNCEMENT.arrivalMinutes));
    setFormatDescription(DEFAULT_RULES_ANNOUNCEMENT.formatDescription);
    setServicePointRule(DEFAULT_RULES_ANNOUNCEMENT.servicePointRule);
    setCourtChangeRule(DEFAULT_RULES_ANNOUNCEMENT.courtChangeRule);
    setVerificationRule(DEFAULT_RULES_ANNOUNCEMENT.verificationRule);
    setRosterLockRule(DEFAULT_RULES_ANNOUNCEMENT.rosterLockRule);
    setArrivalRule(DEFAULT_RULES_ANNOUNCEMENT.arrivalRule);
    setWoCallRule(DEFAULT_RULES_ANNOUNCEMENT.woCallRule);
    setScheduleComplianceRule(DEFAULT_RULES_ANNOUNCEMENT.scheduleComplianceRule);
    setRefereeFinalRule(DEFAULT_RULES_ANNOUNCEMENT.refereeFinalRule);
    setConfirmResetOpen(false);
    notify({ tone: 'warning', message: copy.admin.settings.resetDefaultsToast });
  };

  const executeSaveSettings = () => {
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
        playoff_race_to: initialRules.playoff_race_to,
        qf_race_to: Number(qfRaceTo),
        sf_race_to: Number(sfRaceTo),
        third_place_race_to: Number(thirdPlaceRaceTo),
        final_race_to: Number(finalRaceTo),
        golden_point: goldenPoint,
        documentation_url: validDocumentationUrl,
        announcement: {
          categoryLabel,
          formatDescription,
          servicePointRule,
          courtChangeRule,
          verificationRule,
          rosterLockRule,
          arrivalMinutes: Number(arrivalMinutes),
          arrivalRule,
          woCallRule,
          scheduleComplianceRule,
          refereeFinalRule,
        },
      },
    };

    startTransition(async () => {
      const result = await updateTournamentSettingsAction(payload);
      setConfirmSaveOpen(false);
      if (!result.ok) {
        const nextErrors = result.fieldErrors ?? {};
        if (Object.keys(nextErrors).some((key) => key.startsWith('rules_config.announcement.'))) {
          setIsAnnouncementOpen(true);
        }
        setFeedback({ type: 'error', message: result.error });
        setFieldErrors(nextErrors);
        notify({ tone: 'error', message: result.error });
        return;
      }

      setFeedback({ type: 'success', message: copy.admin.settings.savedSuccess });
      notify({ tone: 'success', message: copy.admin.settings.savedSuccess });
      router.refresh();
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);
    setFieldErrors({});

    if (!isTimeRangeValid) {
      setFieldErrors({ time_range_label: copy.validation.endMustBeAfterStart });
      setFeedback({ type: 'error', message: copy.validation.endMustBeAfterStart });
      notify({ tone: 'error', message: copy.validation.endMustBeAfterStart });
      return;
    }

    if (documentationUrl.trim().length > 0 && !validDocumentationUrl) {
      setFieldErrors({ 'rules_config.documentation_url': copy.validation.invalidUrl });
      setFeedback({ type: 'error', message: copy.validation.invalidUrl });
      notify({ tone: 'error', message: copy.validation.invalidUrl });
      return;
    }

    setConfirmSaveOpen(true);
  };

  const raceFields = [
    {
      key: 'rules_config.group_race_to',
      label: copy.admin.settings.groupRaceTo,
      value: groupRaceTo,
      onChange: setGroupRaceTo,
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

  const announcementTextareaFields = [
    {
      key: 'rules_config.announcement.formatDescription',
      label: copy.admin.settings.announcement.formatDescriptionLabel,
      rows: 2,
      value: formatDescription,
      onChange: setFormatDescription,
    },
    {
      key: 'rules_config.announcement.servicePointRule',
      label: copy.admin.settings.announcement.servicePointRuleLabel,
      rows: 3,
      value: servicePointRule,
      onChange: setServicePointRule,
    },
    {
      key: 'rules_config.announcement.courtChangeRule',
      label: copy.admin.settings.announcement.courtChangeRuleLabel,
      rows: 2,
      value: courtChangeRule,
      onChange: setCourtChangeRule,
    },
    {
      key: 'rules_config.announcement.verificationRule',
      label: copy.admin.settings.announcement.verificationRuleLabel,
      rows: 2,
      value: verificationRule,
      onChange: setVerificationRule,
    },
    {
      key: 'rules_config.announcement.rosterLockRule',
      label: copy.admin.settings.announcement.rosterLockRuleLabel,
      rows: 3,
      value: rosterLockRule,
      onChange: setRosterLockRule,
    },
    {
      key: 'rules_config.announcement.arrivalRule',
      label: copy.admin.settings.announcement.arrivalRuleLabel,
      rows: 3,
      value: arrivalRule,
      onChange: setArrivalRule,
    },
    {
      key: 'rules_config.announcement.woCallRule',
      label: copy.admin.settings.announcement.woCallRuleLabel,
      rows: 3,
      value: woCallRule,
      onChange: setWoCallRule,
    },
    {
      key: 'rules_config.announcement.scheduleComplianceRule',
      label: copy.admin.settings.announcement.scheduleComplianceRuleLabel,
      rows: 2,
      value: scheduleComplianceRule,
      onChange: setScheduleComplianceRule,
    },
    {
      key: 'rules_config.announcement.refereeFinalRule',
      label: copy.admin.settings.announcement.refereeFinalRuleLabel,
      rows: 2,
      value: refereeFinalRule,
      onChange: setRefereeFinalRule,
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
              : 'border-berry-border border-l-danger bg-berry-tint text-danger'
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
          <div className="rounded-t-md bg-pine px-4 py-3 text-xs font-bold tracking-tight text-white">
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
                      className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded border border-pine bg-pine px-3.5 py-2 text-white"
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-200">
                        <Eye aria-hidden="true" className="h-3.5 w-3.5 text-champagne" />
                        <span>{copy.admin.settings.timeRangePreviewPrefix}:</span>
                      </span>
                      <span className="font-scoreboard text-xs font-bold text-champagne">
                        {derivedTimeRangeLabel}
                      </span>
                    </div>
                  ) : (
                    <div
                      role="alert"
                      className="flex h-11 items-center gap-2 rounded border border-berry-border bg-berry-tint px-3 text-xs font-semibold text-danger"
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

        {/* Google Drive Documentation Link Card (persisted in rules_config.documentation_url) */}
        <section className="overflow-hidden rounded-md border border-border bg-surface-elevated">
          <div className="flex items-center gap-2 bg-pine px-4 py-3 text-xs font-bold tracking-tight text-white">
            <Camera aria-hidden="true" className="h-4 w-4 shrink-0 text-champagne" />
            <h3>{copy.admin.settings.documentationSection}</h3>
          </div>

          <div className="space-y-2.5 p-4 sm:p-6">
            <label
              htmlFor={`${baseId}-documentation-url`}
              className="block text-xs font-semibold text-ink"
            >
              {copy.admin.settings.documentationLabel}
            </label>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Link2
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                />
                <input
                  id={`${baseId}-documentation-url`}
                  name="rules_config.documentation_url"
                  type="url"
                  inputMode="url"
                  value={documentationUrl}
                  placeholder={copy.admin.settings.documentationPlaceholder}
                  onChange={(e) => {
                    setDocumentationUrl(e.target.value);
                    clearFieldError('rules_config.documentation_url');
                  }}
                  aria-invalid={Boolean(fieldErrors['rules_config.documentation_url'])}
                  aria-describedby={
                    fieldErrors['rules_config.documentation_url']
                      ? `${baseId}-doc-url-err`
                      : `${baseId}-doc-url-hint`
                  }
                  className={`${UNIFORM_INPUT_CLASS} pl-9`}
                />
              </div>

              {validDocumentationUrl ? (
                <a
                  href={validDocumentationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${ADMIN_SECONDARY_BUTTON_CLASS} shrink-0`}
                >
                  <span>{copy.admin.settings.documentationOpenButton}</span>
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                </a>
              ) : null}
            </div>

            {fieldErrors['rules_config.documentation_url'] ? (
              <p id={`${baseId}-doc-url-err`} className="text-xs font-medium text-danger">
                {fieldErrors['rules_config.documentation_url']}
              </p>
            ) : null}

            <p id={`${baseId}-doc-url-hint`} className="text-xs leading-relaxed text-ink-muted">
              {copy.admin.settings.documentationHint}
            </p>
          </div>
        </section>

        {/* Active PDF Stages Race-To Rules Configuration Fieldset */}
        <fieldset className="overflow-hidden rounded-md border border-border bg-surface-elevated">
          <legend className="w-full bg-pine px-4 py-3 text-xs font-bold tracking-tight text-white">
            {copy.admin.settings.rulesHeading}
          </legend>

          <div className="space-y-4 p-4 sm:p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
                className="h-5 w-5 rounded border-border accent-pine focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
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

        {/* Collapsible Structured Official Rules Announcement Editor (persisted into rules_config JSONB) */}
        <section className="overflow-hidden rounded-md border border-border bg-surface-elevated">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-pine px-4 py-3 text-white">
            <div className="flex flex-wrap items-center gap-2.5">
              <ScrollText aria-hidden="true" className="h-4 w-4 shrink-0 text-champagne" />
              <h3 className="text-xs font-bold tracking-tight text-white">
                {copy.admin.settings.announcement.sectionHeading}
              </h3>
              <span className="inline-flex min-h-5 max-w-full items-center rounded border border-berry-border bg-berry-tint px-2 py-0.5 text-[10px] font-bold leading-snug whitespace-normal break-words text-berry">
                {copy.admin.settings.announcement.sectionBadge}
              </span>
            </div>

            <button
              type="button"
              aria-expanded={isAnnouncementOpen}
              aria-controls={announcementPanelId}
              onClick={() => setIsAnnouncementOpen((prev) => !prev)}
              className="inline-flex h-8 items-center gap-1.5 rounded border border-white/20 bg-pine-elevated px-3 text-xs font-semibold text-white transition-colors hover:border-champagne hover:text-champagne focus-visible:outline-2 focus-visible:outline-champagne"
            >
              <span>
                {isAnnouncementOpen
                  ? copy.admin.settings.announcement.collapseButton
                  : copy.admin.settings.announcement.expandButton}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  isAnnouncementOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          <AnimatePresence initial={false}>
            {isAnnouncementOpen ? (
              <motion.div
                id={announcementPanelId}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="space-y-4 p-4 sm:p-6">
                  <div className="flex flex-col justify-between gap-3 border-b border-border-subtle pb-4 sm:flex-row sm:items-center">
                    <p className="text-xs leading-relaxed text-ink-muted">
                      {copy.admin.settings.announcement.sectionDescription}
                    </p>
                    <button
                      type="button"
                      onClick={() => setConfirmResetOpen(true)}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded border border-border bg-surface-subtle px-3 text-xs font-semibold text-ink transition-colors hover:border-pine/45 hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-court-blue sm:self-auto"
                    >
                      <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{copy.admin.settings.announcement.resetDefaultsButton}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label
                        htmlFor={`${baseId}-category-label`}
                        className="block text-xs font-semibold text-ink"
                      >
                        {copy.admin.settings.announcement.categoryLabel}
                      </label>
                      <input
                        id={`${baseId}-category-label`}
                        name="rules_config.announcement.categoryLabel"
                        type="text"
                        required
                        value={categoryLabel}
                        onChange={(e) => {
                          setCategoryLabel(e.target.value);
                          clearFieldError('rules_config.announcement.categoryLabel');
                        }}
                        aria-invalid={Boolean(
                          fieldErrors['rules_config.announcement.categoryLabel'],
                        )}
                        className={UNIFORM_INPUT_CLASS}
                      />
                      {fieldErrors['rules_config.announcement.categoryLabel'] ? (
                        <p className="text-xs font-medium text-danger">
                          {fieldErrors['rules_config.announcement.categoryLabel']}
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={`${baseId}-arrival-minutes`}
                        className="block text-xs font-semibold text-ink"
                      >
                        {copy.admin.settings.announcement.arrivalMinutesLabel}
                      </label>
                      <input
                        id={`${baseId}-arrival-minutes`}
                        name="rules_config.announcement.arrivalMinutes"
                        type="number"
                        min={1}
                        step={1}
                        required
                        inputMode="numeric"
                        value={arrivalMinutes}
                        onChange={(e) => {
                          setArrivalMinutes(e.target.value);
                          clearFieldError('rules_config.announcement.arrivalMinutes');
                        }}
                        aria-invalid={Boolean(
                          fieldErrors['rules_config.announcement.arrivalMinutes'],
                        )}
                        className={`font-scoreboard ${UNIFORM_INPUT_CLASS}`}
                      />
                      {fieldErrors['rules_config.announcement.arrivalMinutes'] ? (
                        <p className="text-xs font-medium text-danger">
                          {fieldErrors['rules_config.announcement.arrivalMinutes']}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {announcementTextareaFields.map((field) => {
                      const textareaId = `${baseId}-${field.key}`;
                      const errorMsg = fieldErrors[field.key];
                      return (
                        <div key={field.key} className="space-y-1.5">
                          <label
                            htmlFor={textareaId}
                            className="block text-xs font-semibold text-ink"
                          >
                            {field.label}
                          </label>
                          <textarea
                            id={textareaId}
                            name={field.key}
                            rows={field.rows}
                            required
                            value={field.value}
                            onChange={(e) => {
                              field.onChange(e.target.value);
                              clearFieldError(field.key);
                            }}
                            aria-invalid={Boolean(errorMsg)}
                            aria-describedby={errorMsg ? `${textareaId}-err` : undefined}
                            className={UNIFORM_TEXTAREA_CLASS}
                          />
                          {errorMsg ? (
                            <p id={`${textareaId}-err`} className="text-xs font-medium text-danger">
                              {errorMsg}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-11 items-center justify-center gap-2 rounded bg-pine px-5 text-sm font-bold text-white transition-colors duration-150 ease-out hover:bg-pine-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue disabled:cursor-not-allowed disabled:opacity-60"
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

      <AdminDialog
        open={confirmSaveOpen}
        onClose={() => setConfirmSaveOpen(false)}
        busy={isPending}
        tone={hasRaceToChanged && hasActiveOrCompletedMatches ? 'warning' : 'default'}
        title={copy.admin.settings.confirmSaveTitle}
        footer={
          <>
            <button
              type="button"
              data-autofocus
              onClick={() => setConfirmSaveOpen(false)}
              disabled={isPending}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              {copy.common.cancel}
            </button>
            <button
              type="button"
              onClick={executeSaveSettings}
              disabled={isPending}
              className={ADMIN_PRIMARY_BUTTON_CLASS}
            >
              {isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                  <span>{copy.admin.settings.savingButton}</span>
                </>
              ) : (
                <span>{copy.admin.settings.confirmSaveButton}</span>
              )}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-muted">
          {copy.admin.settings.confirmSaveMessage}
        </p>
        {hasRaceToChanged && hasActiveOrCompletedMatches ? (
          <div className="rounded border border-amber-300 border-l-4 border-l-warning bg-amber-50 px-3 py-2.5 text-xs font-medium leading-relaxed text-amber-900">
            {copy.admin.settings.confirmSaveRaceChangedWarning}
          </div>
        ) : null}
      </AdminDialog>

      <AdminDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        tone="warning"
        title={copy.admin.settings.resetDefaultsConfirmTitle}
        footer={
          <>
            <button
              type="button"
              data-autofocus
              onClick={() => setConfirmResetOpen(false)}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              {copy.common.cancel}
            </button>
            <button
              type="button"
              onClick={handleResetAnnouncementDefaults}
              className={ADMIN_PRIMARY_BUTTON_CLASS}
            >
              {copy.admin.settings.resetDefaultsConfirmButton}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-muted">
          {copy.admin.settings.resetDefaultsConfirmMessage}
        </p>
      </AdminDialog>
    </section>
  );
}
