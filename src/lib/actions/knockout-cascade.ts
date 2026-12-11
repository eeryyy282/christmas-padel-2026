import type { MatchRow, MatchStage } from '@/lib/supabase/types';
import type { KnockoutMatchCode } from '@/lib/tournament-engine';

export type MatchPatch = Partial<
  Pick<
    MatchRow,
    | 'team_a_id'
    | 'team_b_id'
    | 'score_a'
    | 'score_b'
    | 'winner_team_id'
    | 'status'
    | 'court_name'
    | 'is_manual_override'
    | 'override_reason'
  >
>;

export interface KnockoutOutcome {
  winnerId: string | null;
  loserId: string | null;
}

interface PropagationEdge {
  target: KnockoutMatchCode;
  slot: 'team_a_id' | 'team_b_id';
  from: 'winner' | 'loser';
}

export const KNOCKOUT_PROPAGATION: Record<KnockoutMatchCode, readonly PropagationEdge[]> = {
  'QF-1': [{ target: 'SF-1', slot: 'team_a_id', from: 'winner' }],
  'QF-2': [{ target: 'SF-1', slot: 'team_b_id', from: 'winner' }],
  'QF-3': [{ target: 'SF-2', slot: 'team_a_id', from: 'winner' }],
  'QF-4': [{ target: 'SF-2', slot: 'team_b_id', from: 'winner' }],
  'SF-1': [
    { target: 'FINAL', slot: 'team_a_id', from: 'winner' },
    { target: '3RD', slot: 'team_a_id', from: 'loser' },
  ],
  'SF-2': [
    { target: 'FINAL', slot: 'team_b_id', from: 'winner' },
    { target: '3RD', slot: 'team_b_id', from: 'loser' },
  ],
  '3RD': [],
  FINAL: [],
};

const TOPOLOGICAL_ORDER: readonly KnockoutMatchCode[] = [
  'QF-1',
  'QF-2',
  'QF-3',
  'QF-4',
  'SF-1',
  'SF-2',
  '3RD',
  'FINAL',
];

const DISPLAY_ORDER: readonly KnockoutMatchCode[] = [
  'QF-1',
  'QF-2',
  'QF-3',
  'QF-4',
  'SF-1',
  'SF-2',
  'FINAL',
  '3RD',
];

export const KNOCKOUT_STAGES: readonly MatchStage[] = ['qf', 'sf', 'third_place', 'final'];

export function isKnockoutStage(stage: MatchStage): boolean {
  return KNOCKOUT_STAGES.includes(stage);
}

export function isKnockoutCode(code: string): code is KnockoutMatchCode {
  return (TOPOLOGICAL_ORDER as readonly string[]).includes(code);
}

export function isMatchPlayed(
  row: Pick<MatchRow, 'status' | 'score_a' | 'score_b' | 'winner_team_id'>,
): boolean {
  return (
    row.status !== 'scheduled' ||
    row.score_a !== null ||
    row.score_b !== null ||
    row.winner_team_id !== null
  );
}

export function getMatchOutcome(
  row: Pick<MatchRow, 'team_a_id' | 'team_b_id' | 'winner_team_id'>,
): KnockoutOutcome {
  const winnerId = row.winner_team_id;
  if (!winnerId) {
    return { winnerId: null, loserId: null };
  }
  if (winnerId === row.team_a_id) {
    return { winnerId, loserId: row.team_b_id };
  }
  if (winnerId === row.team_b_id) {
    return { winnerId, loserId: row.team_a_id };
  }
  return { winnerId, loserId: null };
}

export function isSameOutcome(a: KnockoutOutcome, b: KnockoutOutcome): boolean {
  return a.winnerId === b.winnerId && a.loserId === b.loserId;
}

export function collectLockedDownstreamCodes(
  startCode: KnockoutMatchCode,
  matches: readonly MatchRow[],
): KnockoutMatchCode[] {
  const matchByCode = new Map<KnockoutMatchCode, MatchRow>();
  for (const match of matches) {
    if (isKnockoutStage(match.stage) && isKnockoutCode(match.match_code)) {
      matchByCode.set(match.match_code, match);
    }
  }

  const visited = new Set<KnockoutMatchCode>();
  const queue: KnockoutMatchCode[] = KNOCKOUT_PROPAGATION[startCode].map((edge) => edge.target);

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || visited.has(current)) {
      continue;
    }
    visited.add(current);
    for (const edge of KNOCKOUT_PROPAGATION[current]) {
      if (!visited.has(edge.target)) {
        queue.push(edge.target);
      }
    }
  }

  return DISPLAY_ORDER.filter(
    (code) => visited.has(code) && matchByCode.get(code)?.is_manual_override === true,
  );
}

export function mergeConflictCodes(
  playedOrAffected: readonly KnockoutMatchCode[],
  locked: readonly KnockoutMatchCode[],
): KnockoutMatchCode[] {
  const combined = new Set<KnockoutMatchCode>([...playedOrAffected, ...locked]);
  return DISPLAY_ORDER.filter((code) => combined.has(code));
}

export interface KnockoutCascadePlan {
  patches: Map<KnockoutMatchCode, MatchPatch>;
  resetCodes: KnockoutMatchCode[];
}

export function planKnockoutCascade(
  editedCode: KnockoutMatchCode,
  rowsByCode: ReadonlyMap<KnockoutMatchCode, MatchRow>,
  previousOutcome: KnockoutOutcome,
): KnockoutCascadePlan {
  const working = new Map<KnockoutMatchCode, MatchRow>(rowsByCode);
  const patches = new Map<KnockoutMatchCode, MatchPatch>();
  const resetCodes = new Set<KnockoutMatchCode>();
  const dirty = new Set<KnockoutMatchCode>();

  const edited = working.get(editedCode);
  if (!edited) {
    return { patches, resetCodes: [] };
  }

  if (!isSameOutcome(previousOutcome, getMatchOutcome(edited))) {
    dirty.add(editedCode);
  }

  for (const code of TOPOLOGICAL_ORDER) {
    if (!dirty.has(code)) {
      continue;
    }

    const source = working.get(code);
    if (!source) {
      continue;
    }
    const outcome = getMatchOutcome(source);

    for (const edge of KNOCKOUT_PROPAGATION[code]) {
      const target = working.get(edge.target);
      if (!target || target.is_manual_override) {
        continue;
      }

      const nextTeamId = edge.from === 'winner' ? outcome.winnerId : outcome.loserId;
      if (target[edge.slot] === nextTeamId) {
        continue;
      }

      const patch: MatchPatch = { ...patches.get(edge.target), [edge.slot]: nextTeamId };
      let nextTarget: MatchRow = { ...target, [edge.slot]: nextTeamId };

      if (isMatchPlayed(target)) {
        patch.score_a = null;
        patch.score_b = null;
        patch.winner_team_id = null;
        patch.status = 'scheduled';
        nextTarget = {
          ...nextTarget,
          score_a: null,
          score_b: null,
          winner_team_id: null,
          status: 'scheduled',
        };
        resetCodes.add(edge.target);
        dirty.add(edge.target);
      }

      patches.set(edge.target, patch);
      working.set(edge.target, nextTarget);
    }
  }

  return {
    patches,
    resetCodes: TOPOLOGICAL_ORDER.filter((code) => resetCodes.has(code)),
  };
}
