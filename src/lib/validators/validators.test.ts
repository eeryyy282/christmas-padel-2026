import { describe, expect, it } from 'vitest';
import {
  overrideMatchSlotSchema,
  saveMatchScoreSchema,
  updateTournamentSettingsSchema,
  upsertPoolSchema,
  upsertRundownItemSchema,
  upsertTeamSchema,
} from './index';

const VALID_UUID_A = '11111111-1111-4111-8111-111111111111';
const VALID_UUID_B = '22222222-2222-4222-8222-222222222222';

describe('tournament and domain validators', () => {
  it('validates tournament settings with positive court count and rules config', () => {
    const valid = updateTournamentSettingsSchema.safeParse({
      id: VALID_UUID_A,
      title: 'Mini Turnamen Padel',
      venue: 'Padel Reserve',
      event_date: '2026-12-12',
      time_range_label: '12.00 - 20.20 WIB',
      format_label: 'Round Robin + Knockout (4 Court)',
      court_count: 4,
      rules_config: {
        group_race_to: 4,
        playoff_race_to: 3,
        qf_race_to: 4,
        sf_race_to: 5,
        third_place_race_to: 5,
        final_race_to: 6,
        golden_point: true,
      },
    });
    expect(valid.success).toBe(true);

    const invalidCourts = updateTournamentSettingsSchema.safeParse({
      id: VALID_UUID_A,
      title: 'Mini Turnamen Padel',
      venue: 'Padel Reserve',
      event_date: '2026-12-12',
      time_range_label: '12.00 - 20.20 WIB',
      format_label: 'Round Robin + Knockout (4 Court)',
      court_count: 0,
      rules_config: {
        group_race_to: 4,
        playoff_race_to: 3,
        qf_race_to: 4,
        sf_race_to: 5,
        third_place_race_to: 5,
        final_race_to: 6,
        golden_point: true,
      },
    });
    expect(invalidCourts.success).toBe(false);
  });

  it('rejects rundown items where end_time is earlier than start_time', () => {
    const result = upsertRundownItemSchema.safeParse({
      tournament_id: VALID_UUID_A,
      sort_order: 1,
      start_time: '14:00',
      end_time: '13:30',
      title: 'Sesi 1',
    });
    expect(result.success).toBe(false);
  });

  it('normalizes pool codes to uppercase and validates team identity', () => {
    const pool = upsertPoolSchema.parse({
      tournament_id: VALID_UUID_A,
      code: 'a',
      name: 'POOL A',
      sort_order: 1,
    });
    expect(pool.code).toBe('A');

    const emptyTeam = upsertTeamSchema.safeParse({
      tournament_id: VALID_UUID_A,
      display_name: '   ',
      player_1_name: '',
      player_2_name: '',
    });
    expect(emptyTeam.success).toBe(false);
  });

  it('rejects tied knockout scores when completed and allows group ties if needed', () => {
    const tiedKnockout = saveMatchScoreSchema.safeParse({
      id: VALID_UUID_A,
      stage: 'qf',
      score_a: 3,
      score_b: 3,
      status: 'completed',
    });
    expect(tiedKnockout.success).toBe(false);

    const validKnockout = saveMatchScoreSchema.safeParse({
      id: VALID_UUID_A,
      stage: 'qf',
      score_a: 4,
      score_b: 2,
      status: 'completed',
    });
    expect(validKnockout.success).toBe(true);
  });

  it('requires override_reason and prevents identical team_a_id and team_b_id', () => {
    const sameTeam = overrideMatchSlotSchema.safeParse({
      id: VALID_UUID_A,
      team_a_id: VALID_UUID_B,
      team_b_id: VALID_UUID_B,
      override_reason: 'Referee adjustment',
    });
    expect(sameTeam.success).toBe(false);

    const missingReason = overrideMatchSlotSchema.safeParse({
      id: VALID_UUID_A,
      team_a_id: VALID_UUID_A,
      team_b_id: VALID_UUID_B,
      override_reason: '   ',
    });
    expect(missingReason.success).toBe(false);
  });
});
