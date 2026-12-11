import { z } from 'zod';
import { id as copy } from '@/i18n/id';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const positiveInt = z
  .number()
  .int(copy.validation.positiveInteger)
  .min(1, copy.validation.positiveInteger);

const nonEmptyTrimmedText = z.string().trim().min(1, copy.validation.requiredText);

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
