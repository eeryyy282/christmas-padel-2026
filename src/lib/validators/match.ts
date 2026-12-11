import { z } from 'zod';
import { id as copy } from '@/i18n/id';

export const matchStageSchema = z.enum(['group', 'playoff', 'qf', 'sf', 'third_place', 'final']);

export const matchStatusSchema = z.enum(['scheduled', 'ongoing', 'completed', 'walkover']);

const nonNegativeScoreSchema = z
  .number()
  .int(copy.validation.nonNegativeInteger)
  .min(0, copy.validation.nonNegativeInteger);

export const saveMatchScoreSchema = z
  .object({
    id: z.string().uuid(copy.validation.invalidUuid),
    stage: matchStageSchema,
    score_a: nonNegativeScoreSchema.nullable(),
    score_b: nonNegativeScoreSchema.nullable(),
    status: matchStatusSchema,
    winner_team_id: z.string().uuid(copy.validation.invalidUuid).nullable().optional(),
    court_name: z.string().trim().nullable().optional(),
    confirm_downstream_reset: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'completed') {
      if (data.score_a === null || data.score_b === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['score_a'],
          message: copy.validation.completedRequiresScores,
        });
        return;
      }

      if (data.stage !== 'group' && data.score_a === data.score_b) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['score_b'],
          message: copy.validation.knockoutTieNotAllowed,
        });
      }
    }
  });

export const syncQualifiersSchema = z.object({
  tournament_id: z.string().uuid(copy.validation.invalidUuid),
  mode: z.enum(['direct_cross_pool', 'performance', 'pool_order']).default('direct_cross_pool'),
});

export const overrideMatchSlotSchema = z
  .object({
    id: z.string().uuid(copy.validation.invalidUuid),
    team_a_id: z.string().uuid(copy.validation.invalidUuid).nullable().optional(),
    team_b_id: z.string().uuid(copy.validation.invalidUuid).nullable().optional(),
    winner_team_id: z.string().uuid(copy.validation.invalidUuid).nullable().optional(),
    override_reason: z.string().trim().min(1, copy.validation.overrideReasonRequired),
  })
  .superRefine((data, ctx) => {
    if (data.team_a_id && data.team_b_id && data.team_a_id === data.team_b_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['team_b_id'],
        message: copy.validation.sameTeamNotAllowed,
      });
    }

    if (
      data.winner_team_id &&
      (data.team_a_id !== undefined || data.team_b_id !== undefined) &&
      data.winner_team_id !== data.team_a_id &&
      data.winner_team_id !== data.team_b_id
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['winner_team_id'],
        message: copy.validation.winnerMustBeParticipant,
      });
    }
  });

export type MatchStageInput = z.infer<typeof matchStageSchema>;
export type MatchStatusInput = z.infer<typeof matchStatusSchema>;
export type SaveMatchScoreInput = z.infer<typeof saveMatchScoreSchema>;
export type SyncQualifiersInput = z.infer<typeof syncQualifiersSchema>;
export type OverrideMatchSlotInput = z.infer<typeof overrideMatchSlotSchema>;
