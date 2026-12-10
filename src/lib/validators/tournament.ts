import { z } from 'zod';
import { id as copy } from '@/i18n/id';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const positiveInt = z
  .number()
  .int(copy.validation.positiveInteger)
  .min(1, copy.validation.positiveInteger);

export const rulesConfigSchema = z.object({
  group_race_to: positiveInt,
  playoff_race_to: positiveInt,
  qf_race_to: positiveInt,
  sf_race_to: positiveInt,
  third_place_race_to: positiveInt,
  final_race_to: positiveInt,
  golden_point: z.boolean(),
});

export const updateTournamentSettingsSchema = z.object({
  id: z.string().uuid(copy.validation.invalidUuid),
  title: z.string().trim().min(1, copy.validation.requiredText),
  venue: z.string().trim().min(1, copy.validation.requiredText),
  event_date: z.string().regex(ISO_DATE_REGEX, copy.validation.invalidDate),
  time_range_label: z.string().trim().min(1, copy.validation.requiredText),
  format_label: z.string().trim().min(1, copy.validation.requiredText),
  court_count: positiveInt,
  rules_config: rulesConfigSchema,
});

export type RulesConfigInput = z.infer<typeof rulesConfigSchema>;
export type UpdateTournamentSettingsInput = z.infer<typeof updateTournamentSettingsSchema>;
