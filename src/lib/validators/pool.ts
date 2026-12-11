import { z } from 'zod';
import { id as copy } from '@/i18n/id';

const POOL_CODE_REGEX = /^[A-Z0-9]{1,4}$/;

export const upsertPoolSchema = z.object({
  id: z.string().uuid(copy.validation.invalidUuid).optional(),
  tournament_id: z.string().uuid(copy.validation.invalidUuid),
  code: z.string().trim().toUpperCase().regex(POOL_CODE_REGEX, copy.validation.poolCodeFormat),
  name: z.string().trim().min(1, copy.validation.requiredText),
  sort_order: z
    .number()
    .int(copy.validation.nonNegativeInteger)
    .min(0, copy.validation.nonNegativeInteger)
    .optional(),
});

export const deletePoolSchema = z.object({
  id: z.string().uuid(copy.validation.invalidUuid),
  force: z.boolean().default(false),
});

export const deletePoolActionSchema = z.object({
  poolId: z.string().uuid(copy.validation.invalidUuid),
  force: z.boolean().optional().default(false),
});

export type UpsertPoolInput = z.infer<typeof upsertPoolSchema>;
export type DeletePoolInput = z.infer<typeof deletePoolSchema>;
export type DeletePoolActionInput = z.infer<typeof deletePoolActionSchema>;
