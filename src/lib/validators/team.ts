import { z } from 'zod';
import { id as copy } from '@/i18n/id';

export const upsertTeamSchema = z
  .object({
    id: z.string().uuid(copy.validation.invalidUuid).optional(),
    tournament_id: z.string().uuid(copy.validation.invalidUuid),
    pool_id: z.string().uuid(copy.validation.invalidUuid).nullable().optional(),
    display_name: z.string().trim().default(''),
    player_1_name: z.string().trim().default(''),
    player_2_name: z.string().trim().default(''),
    slot_number: z
      .number()
      .int(copy.validation.slotRange)
      .min(1, copy.validation.slotRange)
      .max(8, copy.validation.slotRange)
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    const hasIdentity =
      data.display_name.length > 0 ||
      data.player_1_name.length > 0 ||
      data.player_2_name.length > 0;

    if (!hasIdentity) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['display_name'],
        message: copy.validation.teamNameRequired,
      });
    }
  });

export const updateTeamManualStandingsSchema = z.object({
  id: z.string().uuid(copy.validation.invalidUuid),
  manual_wins: z
    .number()
    .int(copy.validation.nonNegativeInteger)
    .min(0, copy.validation.nonNegativeInteger)
    .nullable(),
  manual_losses: z
    .number()
    .int(copy.validation.nonNegativeInteger)
    .min(0, copy.validation.nonNegativeInteger)
    .nullable(),
  manual_game_diff: z.number().int().nullable(),
  manual_rank: z
    .number()
    .int(copy.validation.positiveInteger)
    .min(1, copy.validation.positiveInteger)
    .nullable(),
  override_note: z.string().trim().nullable().optional(),
});

export const deleteTeamSchema = z.object({
  id: z.string().uuid(copy.validation.invalidUuid),
  confirm_reset: z.boolean().default(false),
});

export const deleteTeamActionSchema = z.object({
  teamId: z.string().uuid(copy.validation.invalidUuid),
  force: z.boolean().optional().default(false),
});

export type UpsertTeamInput = z.infer<typeof upsertTeamSchema>;
export type UpdateTeamManualStandingsInput = z.infer<typeof updateTeamManualStandingsSchema>;
export type DeleteTeamInput = z.infer<typeof deleteTeamSchema>;
export type DeleteTeamActionInput = z.infer<typeof deleteTeamActionSchema>;
