'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  parseRulesConfig,
  resolveEffectiveRundownItems,
  selectActiveRundownItem,
  type ActiveRundownSelection,
  type EffectiveRundownItem,
} from '@/lib/public-helpers';
import {
  fetchTournamentSnapshotClient,
  type TournamentSnapshot,
} from '@/lib/queries/tournament-shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import type { RulesConfig } from '@/lib/supabase/types';
import {
  computeAllPoolStandings,
  computePlayoffBestTwo,
  resolveBracketState,
  type BracketState,
  type PlayoffBestTwoResult,
  type PoolWithStandings,
} from '@/lib/tournament-engine';

export type RealtimeConnectionStatus = 'live' | 'syncing' | 'offline';

export interface TournamentContextValue {
  snapshot: TournamentSnapshot;
  effectiveRundownItems: EffectiveRundownItem[];
  connectionStatus: RealtimeConnectionStatus;
  rulesConfig: RulesConfig;
  activeRundown: ActiveRundownSelection | null;
  poolStandings: PoolWithStandings[];
  playoffResult: PlayoffBestTwoResult;
  bracketState: BracketState;
  refreshNow: () => Promise<void>;
}

const REALTIME_DEBOUNCE_MS = 250;
const WIB_CLOCK_TICK_MS = 15_000;

const TournamentContext = createContext<TournamentContextValue | null>(null);

interface TournamentProviderProps {
  initialSnapshot: TournamentSnapshot;
  children: ReactNode;
}

export function TournamentProvider({ initialSnapshot, children }: TournamentProviderProps) {
  const [snapshot, setSnapshot] = useState<TournamentSnapshot>(initialSnapshot);
  const [connectionStatus, setConnectionStatus] = useState<RealtimeConnectionStatus>('syncing');
  const [clockNow, setClockNow] = useState<Date | null>(null);

  useEffect(() => {
    setClockNow(new Date());
    const intervalId = window.setInterval(() => {
      setClockNow(new Date());
    }, WIB_CLOCK_TICK_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  const tournamentId = snapshot.tournament.id;
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const isFetchingRef = useRef(false);
  const queuedRefreshRef = useRef(false);

  const performRefresh = useCallback(async () => {
    if (isFetchingRef.current) {
      queuedRefreshRef.current = true;
      return;
    }

    isFetchingRef.current = true;
    if (isMountedRef.current) {
      setConnectionStatus('syncing');
    }

    try {
      const result = await fetchTournamentSnapshotClient(tournamentId);
      if (!isMountedRef.current) {
        return;
      }

      if (result.ok && result.snapshot) {
        setSnapshot(result.snapshot);
        setConnectionStatus('live');
      } else {
        setConnectionStatus('offline');
      }
    } catch (error: unknown) {
      console.error('[REALTIME_REFRESH_ERROR]', {
        tournamentId,
        detail: error instanceof Error ? error.message : String(error),
      });
      if (isMountedRef.current) {
        setConnectionStatus('offline');
      }
    } finally {
      isFetchingRef.current = false;
      if (queuedRefreshRef.current && isMountedRef.current) {
        queuedRefreshRef.current = false;
        void performRefresh();
      }
    }
  }, [tournamentId]);

  const scheduleDebouncedRefresh = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
    }

    if (isMountedRef.current) {
      setConnectionStatus('syncing');
    }

    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void performRefresh();
    }, REALTIME_DEBOUNCE_MS);
  }, [performRefresh]);

  useEffect(() => {
    isMountedRef.current = true;

    let supabase: ReturnType<typeof createBrowserSupabaseClient>;
    try {
      supabase = createBrowserSupabaseClient();
    } catch (error: unknown) {
      console.error('[REALTIME_INIT_ERROR]', {
        tournamentId,
        detail: error instanceof Error ? error.message : String(error),
      });
      setConnectionStatus('offline');
      return () => {
        isMountedRef.current = false;
      };
    }

    const channel = supabase
      .channel(`tournament-live-${tournamentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tournaments',
          filter: `id=eq.${tournamentId}`,
        },
        scheduleDebouncedRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'rundown_items',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        scheduleDebouncedRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'pools',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        scheduleDebouncedRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'teams',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        scheduleDebouncedRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        scheduleDebouncedRefresh,
      )
      .subscribe((status) => {
        if (!isMountedRef.current) {
          return;
        }
        if (status === 'SUBSCRIBED') {
          setConnectionStatus('live');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setConnectionStatus('offline');
        }
      });

    return () => {
      isMountedRef.current = false;
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      void supabase.removeChannel(channel);
    };
  }, [scheduleDebouncedRefresh, tournamentId]);

  const rulesConfig = useMemo(
    () => parseRulesConfig(snapshot.tournament.rules_config),
    [snapshot.tournament.rules_config],
  );

  const effectiveRundownItems = useMemo(
    () =>
      resolveEffectiveRundownItems(snapshot.rundownItems, snapshot.tournament.event_date, clockNow),
    [clockNow, snapshot.rundownItems, snapshot.tournament.event_date],
  );

  const activeRundown = useMemo(
    () => selectActiveRundownItem(effectiveRundownItems),
    [effectiveRundownItems],
  );

  const poolStandings = useMemo(() => {
    const groupMatches = snapshot.matches.filter((match) => match.stage === 'group');
    return computeAllPoolStandings(snapshot.pools, snapshot.teams, groupMatches);
  }, [snapshot.matches, snapshot.pools, snapshot.teams]);

  const playoffResult = useMemo(() => {
    const playoffMatches = snapshot.matches.filter((match) => match.stage === 'playoff');
    const qfMatches = snapshot.matches.filter((match) => match.stage === 'qf');
    const allStandingEntries = poolStandings.flatMap((pool) => pool.standings);
    return computePlayoffBestTwo(playoffMatches, allStandingEntries, qfMatches);
  }, [poolStandings, snapshot.matches]);

  const bracketState = useMemo(() => {
    const knockoutMatches = snapshot.matches.filter((match) => match.stage !== 'group');
    return resolveBracketState(knockoutMatches, poolStandings, { mode: 'performance' });
  }, [poolStandings, snapshot.matches]);

  const value = useMemo<TournamentContextValue>(
    () => ({
      snapshot,
      effectiveRundownItems,
      connectionStatus,
      rulesConfig,
      activeRundown,
      poolStandings,
      playoffResult,
      bracketState,
      refreshNow: performRefresh,
    }),
    [
      activeRundown,
      bracketState,
      connectionStatus,
      effectiveRundownItems,
      performRefresh,
      playoffResult,
      poolStandings,
      rulesConfig,
      snapshot,
    ],
  );

  return <TournamentContext.Provider value={value}>{children}</TournamentContext.Provider>;
}

export function useTournament(): TournamentContextValue {
  const context = useContext(TournamentContext);
  if (!context) {
    throw new Error(
      '[TOURNAMENT_CONTEXT_ERROR] useTournament must be used inside TournamentProvider.',
    );
  }
  return context;
}
