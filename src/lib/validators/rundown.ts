import { z } from 'zod';
import { id as copy } from '@/i18n/id';

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

export function parseTimeToMinutes(value: string): number {
  const match = TIME_24H_REGEX.exec(value);
  if (!match) {
    return Number.NaN;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export const rundownStatusSchema = z.enum(['pending', 'ongoing', 'completed', 'delayed']);

export const upsertRundownItemSchema = z
  .object({
    id: z.string().uuid(copy.validation.invalidUuid).optional(),
    tournament_id: z.string().uuid(copy.validation.invalidUuid),
    sort_order: z
      .number()
      .int(copy.validation.nonNegativeInteger)
      .min(0, copy.validation.nonNegativeInteger)
      .optional(),
    start_time: z.string().regex(TIME_24H_REGEX, copy.validation.invalidTime),
    end_time: z.string().regex(TIME_24H_REGEX, copy.validation.invalidTime),
    duration_minutes: z
      .number()
      .int(copy.validation.nonNegativeInteger)
      .min(0, copy.validation.nonNegativeInteger)
      .optional(),
    title: z.string().trim().min(1, copy.validation.requiredText),
    details: z.string().trim().default(''),
    area_court: z.string().trim().default(''),
    pic: z.string().trim().default(''),
    status: rundownStatusSchema.default('pending'),
    notes: z.string().trim().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    const startMinutes = parseTimeToMinutes(data.start_time);
    const endMinutes = parseTimeToMinutes(data.end_time);

    if (endMinutes < startMinutes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['end_time'],
        message: copy.validation.endBeforeStart,
      });
    }
  });

export const updateRundownStatusSchema = z.object({
  id: z.string().uuid(copy.validation.invalidUuid),
  status: rundownStatusSchema,
  markOtherOngoingCompleted: z.boolean().optional(),
  complete_previous_ongoing: z.boolean().optional(),
});

export const reorderRundownItemSchema = z.object({
  id: z.string().uuid(copy.validation.invalidUuid),
  direction: z.enum(['up', 'down']),
});

export const deleteRundownItemSchema = z.object({
  id: z.string().uuid(copy.validation.invalidUuid),
});

export type RundownStatusInput = z.infer<typeof rundownStatusSchema>;
export type UpsertRundownItemInput = z.infer<typeof upsertRundownItemSchema>;
export type UpdateRundownStatusInput = z.infer<typeof updateRundownStatusSchema>;
export type ReorderRundownItemInput = z.infer<typeof reorderRundownItemSchema>;
export type DeleteRundownItemInput = z.infer<typeof deleteRundownItemSchema>;
