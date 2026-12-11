import type {
  Database,
  MatchRow,
  MatchStage,
  MatchStatus,
  PoolRow,
  TeamRow,
} from '@/lib/supabase/types';

export type TieBreakerResolution =
  'wins' | 'head_to_head' | 'game_percentage' | 'manual_rank' | 'unresolved';

export interface PoolStandingEntry {
  teamId: string;
  poolId: string | null;
  displayName: string;
  player1Name: string;
  player2Name: string;
  slotNumber: number | null;
  played: number;
  wins: number;
  losses: number;
  gamesWon: number;
  gamesLost: number;
  gameDiff: number;
  gamePercentage: number;
  rank: number;
  isManualOverride: boolean;
  overrideNote: string | null;
  tieBreakerUsed: TieBreakerResolution;
  needsRefereeDecision: boolean;
}

export interface PoolStandingsResult {
  poolId: string | null;
  entries: PoolStandingEntry[];
  hasActivity: boolean;
  hasUnresolvedTie: boolean;
  invalidMatchIds: string[];
}

export interface PoolWithStandings {
  pool: PoolRow;
  standings: PoolStandingEntry[];
  hasActivity?: boolean;
  hasUnresolvedTie: boolean;
  winner: PoolStandingEntry | null;
  runnerUp: PoolStandingEntry | null;
}

export type QuarterFinalMatchCode = 'QF-1' | 'QF-2' | 'QF-3' | 'QF-4';
export type SemiFinalMatchCode = 'SF-1' | 'SF-2';
export type FinalStageMatchCode = '3RD' | 'FINAL';

export type KnockoutMatchCode = QuarterFinalMatchCode | SemiFinalMatchCode | FinalStageMatchCode;

export type KnockoutSeedingMode = 'direct_cross_pool';

export interface DirectQuarterFinalSeedSlot {
  matchCode: QuarterFinalMatchCode;
  teamAId: string | null;
  teamBId: string | null;
  teamAPlaceholder: string;
  teamBPlaceholder: string;
}

export type BracketValidationErrorCode =
  | 'KNOCKOUT_TIE_NOT_ALLOWED'
  | 'INVALID_NEGATIVE_OR_NAN_SCORE'
  | 'MISSING_COMPLETED_SCORES'
  | 'SAME_TEAM_MATCHUP'
  | 'WINNER_NOT_PARTICIPANT';

export interface BracketValidationError {
  code: BracketValidationErrorCode;
  matchCode: string;
  detail: string;
}

export interface ResolvedKnockoutMatch {
  matchCode: KnockoutMatchCode;
  stage: Exclude<MatchStage, 'group'>;
  sourceMatchId: string | null;
  label: string;
  courtName: string | null;
  raceTo: number;
  teamAId: string | null;
  teamBId: string | null;
  teamAPlaceholder: string;
  teamBPlaceholder: string;
  scoreA: number | null;
  scoreB: number | null;
  winnerTeamId: string | null;
  loserTeamId: string | null;
  status: MatchStatus;
  isManualOverride: boolean;
  overrideReason: string | null;
}

export interface PodiumState {
  championTeamId: string | null;
  runnerUpTeamId: string | null;
  thirdPlaceTeamId: string | null;
}

export interface BracketState {
  mode: KnockoutSeedingMode;
  matchesByCode: Record<KnockoutMatchCode, ResolvedKnockoutMatch>;
  orderedMatches: ResolvedKnockoutMatch[];
  podium: PodiumState;
  validationErrors: BracketValidationError[];
}

export interface DownstreamConflictResult {
  hasConflict: boolean;
  affectedMatchCodes: KnockoutMatchCode[];
  playedMatchCodes: KnockoutMatchCode[];
  manuallyLockedMatchCodes: KnockoutMatchCode[];
}

export interface GenerateRoundRobinInput {
  tournamentId: string;
  pool: PoolRow;
  teams: readonly TeamRow[];
  existingMatches?: readonly MatchRow[];
  raceTo?: number;
}

export type GroupFixtureInsert = Database['public']['Tables']['matches']['Insert'];

export interface GenerateRoundRobinResult {
  toInsert: GroupFixtureInsert[];
  skippedExistingCodes: string[];
  allFixtureCodes: string[];
}
