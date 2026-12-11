import { z } from 'zod';
import { id as copy } from '@/i18n/id';
import { normalizeExternalUrl } from '@/lib/public-helpers';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const positiveInt = z
  .number()
  .int(copy.validation.positiveInteger)
  .min(1, copy.validation.positiveInteger);

const nonEmptyTrimmedText = z.string().trim().min(1, copy.validation.requiredText);

const optionalExternalUrl = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (typeof value !== 'string') {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .superRefine((value, ctx) => {
    if (value === null) {
      return;
    }
    if (normalizeExternalUrl(value) === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: copy.validation.invalidUrl,
      });
    }
  })
  .transform((value) => (value === null ? null : normalizeExternalUrl(value)));

export const rulesAnnouncementSchema = z.object({
  categoryLabel: nonEmptyTrimmedText,
  formatDescription: nonEmptyTrimmedText,
  servicePointRule: nonEmptyTrimmedText,
  courtChangeRule: nonEmptyTrimmedText,
  verificationRule: nonEmptyTrimmedText,
  rosterLockRule: nonEmptyTrimmedText,
  arrivalMinutes: positiveInt,
  arrivalRule: nonEmptyTrimmedText,
  woCallRule: nonEmptyTrimmedText,
  scheduleComplianceRule: nonEmptyTrimmedText,
  refereeFinalRule: nonEmptyTrimmedText,
});

export const rulesConfigSchema = z.object({
  group_race_to: positiveInt,
  playoff_race_to: positiveInt.optional(),
  qf_race_to: positiveInt,
  sf_race_to: positiveInt,
  third_place_race_to: positiveInt,
  final_race_to: positiveInt,
  golden_point: z.boolean(),
  announcement: rulesAnnouncementSchema.optional(),
  documentation_url: optionalExternalUrl,
});

export const updateTournamentSettingsSchema = z.object({
  id: z.string().uuid(copy.validation.invalidUuid),
  title: nonEmptyTrimmedText,
  venue: nonEmptyTrimmedText,
  event_date: z.string().regex(ISO_DATE_REGEX, copy.validation.invalidDate),
  time_range_label: nonEmptyTrimmedText,
  format_label: nonEmptyTrimmedText,
  court_count: positiveInt,
  rules_config: rulesConfigSchema,
});

export type RulesAnnouncementInput = z.infer<typeof rulesAnnouncementSchema>;
export type RulesConfigInput = z.infer<typeof rulesConfigSchema>;
export type UpdateTournamentSettingsInput = z.infer<typeof updateTournamentSettingsSchema>;
