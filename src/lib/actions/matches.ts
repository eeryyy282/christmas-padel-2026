'use server';

import { revalidatePath } from 'next/cache';
import { id as copy } from '@/i18n/id';
import { resolveSubmittedMatchStatus } from '@/lib/public-helpers';
import {
  MATCH_COLUMNS,
  POOL_COLUMNS,
  TEAM_COLUMNS,
  type AppSupabaseClient,
} from '@/lib/queries/tournament-shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { MatchRow, MatchStatus } from '@/lib/supabase/types';
import {
  computeAllPoolStandings,
  detectDownstreamConflicts,
  resolveBracketState,
  validateKnockoutMatch,
  type BracketValidationErrorCode,
  type KnockoutMatchCode,
} from '@/lib/tournament-engine';
import {
  deletePoolMatchesSchema,
  generatePoolRoundRobinSchema,
  overrideMatchSlotActionSchema,
  saveMatchScoreActionSchema,
  syncQualifiersToBracketSchema,
} from '@/lib/validators';
import { runAutoSyncQualifiersToBracket, type SyncQualifiersResult } from './bracket-sync';
import { syncPoolGroupFixtures } from './group-fixture-sync';
import { logAdminActionError, verifyAdminOrFailure, zodErrorToActionFailure } from './helpers';
import {
  collectLockedDownstreamCodes,
  getMatchOutcome,
  isKnockoutCode,
  isKnockoutStage,
  isMatchPlayed,
  isSameOutcome,
  mergeConflictCodes,
  planKnockoutCascade,
  type MatchPatch,
} from './knockout-cascade';
import type { ActionResult } from './types';

export type { SyncQualifiersResult } from './bracket-sync';

export interface SaveMatchScoreResult {
  match: MatchRow;
  updatedCodes: string[];
  resetCodes: string[];
}

function revalidateTournamentViews(): void {
  revalidatePath('/');
  revalidatePath('/admin');
}

function bracketErrorMessage(code: BracketValidationErrorCode): string {
  switch (code) {
    case 'KNOCKOUT_TIE_NOT_ALLOWED':
      return copy.validation.knockoutTieNotAllowed;
    case 'INVALID_NEGATIVE_OR_NAN_SCORE':
      return copy.validation.invalidScore;
    case 'MISSING_COMPLETED_SCORES':
      return copy.validation.completedRequiresScores;
    case 'SAME_TEAM_MATCHUP':
      return copy.validation.sameTeamNotAllowed;
    case 'WINNER_NOT_PARTICIPANT':
      return copy.validation.winnerMustBeParticipant;
    default:
      return copy.validation.invalidScore;
  }
}

async function loadTournamentMatches(
  supabase: AppSupabaseClient,
  tournamentId: string,
): Promise<{ ok: true; matches: MatchRow[] } | { ok: false; error: unknown }> {
  const { data, error } = await supabase
    .from('matches')
    .select(MATCH_COLUMNS)
    .eq('tournament_id', tournamentId);

  if (error) {
    return { ok: false, error };
  }
  return { ok: true, matches: data ?? [] };
}

function buildKnockoutRowMap(matches: readonly MatchRow[]): Map<KnockoutMatchCode, MatchRow> {
  const rows = new Map<KnockoutMatchCode, MatchRow>();
  for (const match of matches) {
    if (isKnockoutStage(match.stage) && isKnockoutCode(match.match_code)) {
      rows.set(match.match_code, match);
    }
  }
  return rows;
}

async function persistMatchPatch(
  supabase: AppSupabaseClient,
  matchId: string,
  patch: MatchPatch,
): Promise<{ error: { code?: string; message?: string } | null }> {
  const { error } = await supabase
    .from('matches')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', matchId);
  return { error };
}

export async function generatePoolRoundRobinAction(
  input: unknown,
): Promise<ActionResult<{ insertedCount: number; totalCount: number }>> {
  const authCheck = await verifyAdminOrFailure('generatePoolRoundRobinAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = generatePoolRoundRobinSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const { tournamentId, poolId } = parsed.data;
  const userId = authCheck.admin.userId;

  try {
    const supabase = await createServerSupabaseClient();
    const outcome = await syncPoolGroupFixtures({
      supabase,
      tournamentId,
      poolId,
      mode: 'generate',
    });

    if (!outcome.ok) {
      if (outcome.reason === 'not_found') {
        return { ok: false, error: copy.errors.notFound };
      }
      if (outcome.reason === 'need_two_teams') {
        return { ok: false, error: copy.admin.actionErrors.needTwoTeams };
      }
      logAdminActionError('generatePoolRoundRobinAction', outcome.stage, userId, outcome.error, {
        poolId,
      });
      return { ok: false, error: copy.errors.generic };
    }

    revalidateTournamentViews();
    return {
      ok: true,
      data: { insertedCount: outcome.addedCount, totalCount: outcome.totalCount },
    };
  } catch (error: unknown) {
    logAdminActionError('generatePoolRoundRobinAction', 'unexpected', userId, error, { poolId });
    return { ok: false, error: copy.errors.generic };
  }
}

export async function deletePoolMatchesAction(
  input: unknown,
): Promise<ActionResult<{ deletedCount: number }>> {
  const authCheck = await verifyAdminOrFailure('deletePoolMatchesAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = deletePoolMatchesSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const { tournamentId, poolId, force } = parsed.data;
  const userId = authCheck.admin.userId;

  try {
    const supabase = await createServerSupabaseClient();

    const { data: poolMatches, error: fetchError } = await supabase
      .from('matches')
      .select('id, status, score_a, score_b')
      .eq('tournament_id', tournamentId)
      .eq('pool_id', poolId)
      .eq('stage', 'group');

    if (fetchError) {
      logAdminActionError('deletePoolMatchesAction', 'fetch_matches', userId, fetchError, {
        tournamentId,
        poolId,
      });
      return { ok: false, error: copy.errors.generic };
    }

    const groupMatches = poolMatches ?? [];
    const hasPlayedOrScored = groupMatches.some(
      (match) =>
        match.status === 'completed' ||
        match.status === 'walkover' ||
        match.score_a !== null ||
        match.score_b !== null,
    );

    if (hasPlayedOrScored && !force) {
      return {
        ok: false,
        requiresConfirmation: true,
        error: copy.admin.actionErrors.poolMatchesHaveScores,
      };
    }

    if (groupMatches.length > 0) {
      const { error: deleteError } = await supabase
        .from('matches')
        .delete()
        .eq('tournament_id', tournamentId)
        .eq('pool_id', poolId)
        .eq('stage', 'group');

      if (deleteError) {
        logAdminActionError('deletePoolMatchesAction', 'delete_matches', userId, deleteError, {
          tournamentId,
          poolId,
        });
        return { ok: false, error: copy.errors.generic };
      }

      const syncOutcome = await runAutoSyncQualifiersToBracket({
        supabase,
        tournamentId,
        overwriteLocked: false,
      });
      if (!syncOutcome.ok) {
        logAdminActionError(
          'deletePoolMatchesAction',
          `auto_sync_${syncOutcome.stage}`,
          userId,
          syncOutcome.error,
          { tournamentId, poolId, matchId: syncOutcome.matchId },
        );
      }
    }

    revalidateTournamentViews();
    return { ok: true, data: { deletedCount: groupMatches.length } };
  } catch (error: unknown) {
    logAdminActionError('deletePoolMatchesAction', 'unexpected', userId, error, {
      tournamentId,
      poolId,
    });
    return { ok: false, error: copy.errors.generic };
  }
}

export async function saveMatchScoreAction(
  input: unknown,
): Promise<ActionResult<SaveMatchScoreResult>> {
  const authCheck = await verifyAdminOrFailure('saveMatchScoreAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = saveMatchScoreActionSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const data = parsed.data;
  const userId = authCheck.admin.userId;

  try {
    const supabase = await createServerSupabaseClient();

    const { data: match, error: matchError } = await supabase
      .from('matches')
      .select(MATCH_COLUMNS)
      .eq('id', data.matchId)
      .maybeSingle();

    if (matchError) {
      logAdminActionError('saveMatchScoreAction', 'fetch_match', userId, matchError, {
        matchId: data.matchId,
      });
      return { ok: false, error: copy.errors.generic };
    }
    if (!match) {
      return { ok: false, error: copy.errors.notFound };
    }

    const isKnockout = isKnockoutStage(match.stage);
    const status: MatchStatus = resolveSubmittedMatchStatus({
      currentDbStatus: match.status,
      requestedStatus: data.status,
      scoreA: data.scoreA,
      scoreB: data.scoreB,
      raceTo: match.race_to,
      isKnockout,
    });
    const courtName =
      data.courtName === undefined ? match.court_name : data.courtName?.trim() || null;

    let preloadedMatches: MatchRow[] | null = null;
    let effectiveTeamAId = match.team_a_id;
    let effectiveTeamBId = match.team_b_id;

    if (
      isKnockout &&
      isKnockoutCode(match.match_code) &&
      (!effectiveTeamAId || !effectiveTeamBId) &&
      status !== 'scheduled'
    ) {
      const [poolsRes, teamsRes, matchesRes] = await Promise.all([
        supabase.from('pools').select(POOL_COLUMNS).eq('tournament_id', match.tournament_id),
        supabase.from('teams').select(TEAM_COLUMNS).eq('tournament_id', match.tournament_id),
        supabase.from('matches').select(MATCH_COLUMNS).eq('tournament_id', match.tournament_id),
      ]);

      if (poolsRes.error || teamsRes.error || matchesRes.error) {
        logAdminActionError(
          'saveMatchScoreAction',
          'hydrate_knockout_teams',
          userId,
          poolsRes.error ?? teamsRes.error ?? matchesRes.error,
          { matchId: match.id },
        );
        return { ok: false, error: copy.errors.generic };
      }

      preloadedMatches = matchesRes.data ?? [];
      const standings = computeAllPoolStandings(
        poolsRes.data ?? [],
        teamsRes.data ?? [],
        preloadedMatches.filter((row) => row.stage === 'group'),
      );
      const derived = resolveBracketState(preloadedMatches, standings).matchesByCode[
        match.match_code
      ];
      effectiveTeamAId = effectiveTeamAId ?? derived.teamAId;
      effectiveTeamBId = effectiveTeamBId ?? derived.teamBId;
    }

    let scoreA = data.scoreA;
    let scoreB = data.scoreB;
    let winnerTeamId: string | null = null;

    if (status === 'scheduled') {
      scoreA = null;
      scoreB = null;
    } else if (status === 'completed' || status === 'walkover') {
      if (!effectiveTeamAId || !effectiveTeamBId) {
        return { ok: false, error: copy.admin.actionErrors.teamsNotReady };
      }
    }

    if (status === 'completed') {
      if (scoreA === null || scoreB === null) {
        return { ok: false, error: copy.validation.completedRequiresScores };
      }
      if (scoreA > scoreB) {
        winnerTeamId = effectiveTeamAId;
      } else if (scoreB > scoreA) {
        winnerTeamId = effectiveTeamBId;
      } else if (
        data.winnerTeamId &&
        (data.winnerTeamId === effectiveTeamAId || data.winnerTeamId === effectiveTeamBId)
      ) {
        winnerTeamId = data.winnerTeamId;
      }
    } else if (status === 'walkover') {
      if (!data.winnerTeamId) {
        return {
          ok: false,
          error: copy.admin.actionErrors.walkoverWinnerRequired,
          fieldErrors: { winnerTeamId: copy.admin.actionErrors.walkoverWinnerRequired },
        };
      }
      if (data.winnerTeamId !== effectiveTeamAId && data.winnerTeamId !== effectiveTeamBId) {
        return {
          ok: false,
          error: copy.validation.winnerMustBeParticipant,
          fieldErrors: { winnerTeamId: copy.validation.winnerMustBeParticipant },
        };
      }
      winnerTeamId = data.winnerTeamId;
    }

    if (isKnockout) {
      const validationErrors = validateKnockoutMatch(
        match.match_code,
        effectiveTeamAId,
        effectiveTeamBId,
        scoreA,
        scoreB,
        status,
        winnerTeamId,
        false,
      );
      const firstError = validationErrors[0];
      if (firstError) {
        return { ok: false, error: bracketErrorMessage(firstError.code) };
      }
    }

    const editedPatch: MatchPatch = {
      score_a: scoreA,
      score_b: scoreB,
      status,
      winner_team_id: winnerTeamId,
      court_name: courtName,
      ...(effectiveTeamAId !== match.team_a_id ? { team_a_id: effectiveTeamAId } : {}),
      ...(effectiveTeamBId !== match.team_b_id ? { team_b_id: effectiveTeamBId } : {}),
    };

    const updatedCodes: string[] = [match.match_code];
    const resetCodes: string[] = [];
    const downstreamPatches: Array<{ matchId: string; patch: MatchPatch; code: string }> = [];

    if (isKnockout && isKnockoutCode(match.match_code)) {
      const all =
        preloadedMatches !== null
          ? { ok: true as const, matches: preloadedMatches }
          : await loadTournamentMatches(supabase, match.tournament_id);
      if (!all.ok) {
        logAdminActionError('saveMatchScoreAction', 'fetch_knockout', userId, all.error, {
          matchId: match.id,
        });
        return { ok: false, error: copy.errors.generic };
      }

      const previousOutcome = getMatchOutcome(match);
      const editedRow: MatchRow = { ...match, ...editedPatch };
      const outcomeChanged = !isSameOutcome(previousOutcome, getMatchOutcome(editedRow));

      if (outcomeChanged) {
        const conflicts = detectDownstreamConflicts(match.match_code, all.matches);
        const lockedDescendants = collectLockedDownstreamCodes(match.match_code, all.matches);
        const hasAnyConflict = conflicts.hasConflict || lockedDescendants.length > 0;

        if (hasAnyConflict && !data.confirmResetDownstream) {
          return {
            ok: false,
            requiresConfirmation: true,
            error: copy.admin.actionErrors.downstreamConflict,
            affectedMatchCodes: mergeConflictCodes(conflicts.affectedMatchCodes, lockedDescendants),
            lockedMatchCodes: mergeConflictCodes(
              conflicts.manuallyLockedMatchCodes,
              lockedDescendants,
            ),
          };
        }
      }

      const rows = buildKnockoutRowMap(all.matches);
      rows.set(match.match_code, editedRow);
      const plan = planKnockoutCascade(match.match_code, rows, previousOutcome);

      for (const [code, patch] of plan.patches) {
        const target = rows.get(code);
        if (target) {
          downstreamPatches.push({ matchId: target.id, patch, code });
          updatedCodes.push(code);
        }
      }
      resetCodes.push(...plan.resetCodes);
    }

    const { data: savedMatch, error: saveError } = await supabase
      .from('matches')
      .update({ ...editedPatch, updated_at: new Date().toISOString() })
      .eq('id', match.id)
      .select(MATCH_COLUMNS)
      .single();

    if (saveError || !savedMatch) {
      logAdminActionError('saveMatchScoreAction', 'update_match', userId, saveError, {
        matchId: match.id,
      });
      return { ok: false, error: copy.errors.generic };
    }

    for (const entry of downstreamPatches) {
      const { error: propagateError } = await persistMatchPatch(
        supabase,
        entry.matchId,
        entry.patch,
      );
      if (propagateError) {
        logAdminActionError(
          'saveMatchScoreAction',
          'propagate_downstream',
          userId,
          propagateError,
          {
            matchId: match.id,
            targetCode: entry.code,
          },
        );
        return { ok: false, error: copy.errors.generic };
      }
    }

    if (match.stage === 'group') {
      const syncOutcome = await runAutoSyncQualifiersToBracket({
        supabase,
        tournamentId: match.tournament_id,
        overwriteLocked: false,
      });
      if (!syncOutcome.ok) {
        logAdminActionError(
          'saveMatchScoreAction',
          `auto_sync_${syncOutcome.stage}`,
          userId,
          syncOutcome.error,
          { tournamentId: match.tournament_id, matchId: syncOutcome.matchId },
        );
      }
    }

    revalidateTournamentViews();
    return { ok: true, data: { match: savedMatch, updatedCodes, resetCodes } };
  } catch (error: unknown) {
    logAdminActionError('saveMatchScoreAction', 'unexpected', userId, error, {
      matchId: data.matchId,
    });
    return { ok: false, error: copy.errors.generic };
  }
}

export async function syncQualifiersToBracketAction(
  input: unknown,
): Promise<ActionResult<SyncQualifiersResult>> {
  const authCheck = await verifyAdminOrFailure('syncQualifiersToBracketAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = syncQualifiersToBracketSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const { tournamentId, overwriteLocked } = parsed.data;
  const userId = authCheck.admin.userId;

  try {
    const supabase = await createServerSupabaseClient();
    const outcome = await runAutoSyncQualifiersToBracket({
      supabase,
      tournamentId,
      overwriteLocked,
    });

    if (!outcome.ok) {
      logAdminActionError('syncQualifiersToBracketAction', outcome.stage, userId, outcome.error, {
        tournamentId,
        matchId: outcome.matchId,
      });
      return { ok: false, error: copy.errors.generic };
    }

    revalidateTournamentViews();
    return { ok: true, data: outcome.data };
  } catch (error: unknown) {
    logAdminActionError('syncQualifiersToBracketAction', 'unexpected', userId, error, {
      tournamentId,
    });
    return { ok: false, error: copy.errors.generic };
  }
}

export async function overrideMatchSlotAction(
  input: unknown,
): Promise<ActionResult<SaveMatchScoreResult>> {
  const authCheck = await verifyAdminOrFailure('overrideMatchSlotAction');
  if (!authCheck.ok) {
    return authCheck;
  }

  const parsed = overrideMatchSlotActionSchema.safeParse(input);
  if (!parsed.success) {
    return zodErrorToActionFailure(parsed.error);
  }

  const data = parsed.data;
  const userId = authCheck.admin.userId;

  try {
    const supabase = await createServerSupabaseClient();

    const { data: match, error: matchError } = await supabase
      .from('matches')
      .select(MATCH_COLUMNS)
      .eq('id', data.matchId)
      .maybeSingle();

    if (matchError) {
      logAdminActionError('overrideMatchSlotAction', 'fetch_match', userId, matchError, {
        matchId: data.matchId,
      });
      return { ok: false, error: copy.errors.generic };
    }
    if (!match) {
      return { ok: false, error: copy.errors.notFound };
    }
    if (!isKnockoutStage(match.stage) || !isKnockoutCode(match.match_code)) {
      return { ok: false, error: copy.admin.actionErrors.notKnockoutMatch };
    }

    const nextTeamA = data.teamAId === undefined ? match.team_a_id : data.teamAId;
    const nextTeamB = data.teamBId === undefined ? match.team_b_id : data.teamBId;
    const slotsChanged = nextTeamA !== match.team_a_id || nextTeamB !== match.team_b_id;

    const referencedTeamIds = [nextTeamA, nextTeamB, data.winnerTeamId].filter(
      (teamId): teamId is string => typeof teamId === 'string' && teamId.length > 0,
    );
    if (referencedTeamIds.length > 0) {
      const { data: knownTeams, error: teamsError } = await supabase
        .from('teams')
        .select('id')
        .eq('tournament_id', match.tournament_id);

      if (teamsError) {
        logAdminActionError('overrideMatchSlotAction', 'fetch_teams', userId, teamsError, {
          matchId: match.id,
        });
        return { ok: false, error: copy.errors.generic };
      }

      const knownIds = new Set((knownTeams ?? []).map((team) => team.id));
      if (referencedTeamIds.some((teamId) => !knownIds.has(teamId))) {
        return { ok: false, error: copy.admin.actionErrors.teamNotInTournament };
      }
    }

    const participants = [nextTeamA, nextTeamB];
    const nextWinner =
      data.winnerTeamId !== undefined
        ? data.winnerTeamId
        : match.winner_team_id && participants.includes(match.winner_team_id)
          ? match.winner_team_id
          : null;

    if (nextWinner && !participants.includes(nextWinner)) {
      return {
        ok: false,
        error: copy.validation.winnerMustBeParticipant,
        fieldErrors: { winnerTeamId: copy.validation.winnerMustBeParticipant },
      };
    }

    const editedPatch: MatchPatch = {
      team_a_id: nextTeamA,
      team_b_id: nextTeamB,
      winner_team_id: nextWinner,
      is_manual_override: data.isManualOverride,
      override_reason: data.isManualOverride ? (data.overrideReason ?? null) : null,
    };

    if (nextWinner && (match.status === 'scheduled' || match.status === 'ongoing')) {
      editedPatch.status = 'completed';
    } else if (!nextWinner && slotsChanged && isMatchPlayed(match)) {
      editedPatch.status = 'scheduled';
      editedPatch.score_a = null;
      editedPatch.score_b = null;
    }

    const editedRow: MatchRow = { ...match, ...editedPatch };

    const validationErrors = validateKnockoutMatch(
      match.match_code,
      editedRow.team_a_id,
      editedRow.team_b_id,
      editedRow.score_a,
      editedRow.score_b,
      editedRow.status,
      editedRow.winner_team_id,
      editedRow.is_manual_override,
    );
    const firstError = validationErrors[0];
    if (firstError) {
      return { ok: false, error: bracketErrorMessage(firstError.code) };
    }

    const all = await loadTournamentMatches(supabase, match.tournament_id);
    if (!all.ok) {
      logAdminActionError('overrideMatchSlotAction', 'fetch_knockout', userId, all.error, {
        matchId: match.id,
      });
      return { ok: false, error: copy.errors.generic };
    }

    const previousOutcome = getMatchOutcome(match);
    const outcomeChanged = !isSameOutcome(previousOutcome, getMatchOutcome(editedRow));

    if (outcomeChanged) {
      const conflicts = detectDownstreamConflicts(match.match_code, all.matches);
      const lockedDescendants = collectLockedDownstreamCodes(match.match_code, all.matches);
      const hasAnyConflict = conflicts.hasConflict || lockedDescendants.length > 0;

      if (hasAnyConflict && !data.confirmResetDownstream) {
        return {
          ok: false,
          requiresConfirmation: true,
          error: copy.admin.actionErrors.downstreamConflict,
          affectedMatchCodes: mergeConflictCodes(conflicts.affectedMatchCodes, lockedDescendants),
          lockedMatchCodes: mergeConflictCodes(
            conflicts.manuallyLockedMatchCodes,
            lockedDescendants,
          ),
        };
      }
    }

    const rows = buildKnockoutRowMap(all.matches);
    rows.set(match.match_code, editedRow);
    const plan = planKnockoutCascade(match.match_code, rows, previousOutcome);

    const { data: savedMatch, error: saveError } = await supabase
      .from('matches')
      .update({ ...editedPatch, updated_at: new Date().toISOString() })
      .eq('id', match.id)
      .select(MATCH_COLUMNS)
      .single();

    if (saveError || !savedMatch) {
      logAdminActionError('overrideMatchSlotAction', 'update_match', userId, saveError, {
        matchId: match.id,
      });
      return { ok: false, error: copy.errors.generic };
    }

    const updatedCodes: string[] = [match.match_code];
    for (const [code, patch] of plan.patches) {
      const target = rows.get(code);
      if (!target) {
        continue;
      }
      const { error: propagateError } = await persistMatchPatch(supabase, target.id, patch);
      if (propagateError) {
        logAdminActionError(
          'overrideMatchSlotAction',
          'propagate_downstream',
          userId,
          propagateError,
          {
            matchId: match.id,
            targetCode: code,
          },
        );
        return { ok: false, error: copy.errors.generic };
      }
      updatedCodes.push(code);
    }

    revalidateTournamentViews();
    return { ok: true, data: { match: savedMatch, updatedCodes, resetCodes: plan.resetCodes } };
  } catch (error: unknown) {
    logAdminActionError('overrideMatchSlotAction', 'unexpected', userId, error, {
      matchId: data.matchId,
    });
    return { ok: false, error: copy.errors.generic };
  }
}
