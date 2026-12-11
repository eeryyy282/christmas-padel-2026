'use client';

import { motion } from 'framer-motion';
import { GitBranch } from 'lucide-react';
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { id as copy } from '@/i18n/id';
import {
  buildBracketConnectorPaths,
  type AnchorRect,
  type BracketAnchorKey,
  type BracketConnectorPath,
} from '@/lib/bracket-connectors';
import {
  buildTeamsByIdMap,
  groupKnockoutMatchesByStage,
  type BracketMobileStageKey,
  type GroupedKnockoutStages,
} from '@/lib/public-helpers';
import type { TeamRow } from '@/lib/supabase/types';
import type { PodiumState } from '@/lib/tournament-engine';
import { BracketMatchCard } from './bracket-match-card';
import { PodiumSection } from './podium-section';
import { useTournament } from './tournament-provider';

const MOBILE_STAGES: readonly { key: BracketMobileStageKey; label: string }[] = [
  { key: 'qf', label: copy.knockout.stages.qf },
  { key: 'sf', label: copy.knockout.stages.sf },
  { key: 'final', label: copy.knockout.stages.finalAndPodium },
];

interface ConnectorOverlayState {
  width: number;
  height: number;
  paths: BracketConnectorPath[];
}

interface FullBracketCanvasProps {
  stages: GroupedKnockoutStages;
  podium: PodiumState;
  teamsById: ReadonlyMap<string, TeamRow>;
  hoveredTeamId: string | null;
  onHoverTeam: (teamId: string | null) => void;
}

function FullBracketCanvas({
  stages,
  podium,
  teamsById,
  hoveredTeamId,
  onHoverTeam,
}: FullBracketCanvasProps) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const anchorsRef = useRef<Map<BracketAnchorKey, HTMLElement>>(new Map());
  const [overlay, setOverlay] = useState<ConnectorOverlayState>({
    width: 0,
    height: 0,
    paths: [],
  });

  const registerAnchor = useCallback(
    (key: BracketAnchorKey) => (node: HTMLDivElement | null) => {
      if (node) {
        anchorsRef.current.set(key, node);
      } else {
        anchorsRef.current.delete(key);
      }
    },
    [],
  );

  const measureConnectors = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const canvasRect = canvas.getBoundingClientRect();
    if (canvasRect.width === 0 || canvasRect.height === 0) {
      return;
    }

    const measuredAnchors: Partial<Record<BracketAnchorKey, AnchorRect>> = {};
    for (const [key, element] of anchorsRef.current.entries()) {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        continue;
      }

      measuredAnchors[key] = {
        left: rect.left - canvasRect.left,
        right: rect.right - canvasRect.left,
        top: rect.top - canvasRect.top,
        bottom: rect.bottom - canvasRect.top,
        width: rect.width,
        height: rect.height,
      };
    }

    const nextPaths = buildBracketConnectorPaths(measuredAnchors);
    const nextWidth = Math.ceil(canvasRect.width);
    const nextHeight = Math.ceil(canvasRect.height);

    setOverlay((prev) => {
      if (
        prev.width === nextWidth &&
        prev.height === nextHeight &&
        prev.paths.length === nextPaths.length &&
        prev.paths.every((item, idx) => item.d === nextPaths[idx]?.d)
      ) {
        return prev;
      }
      return { width: nextWidth, height: nextHeight, paths: nextPaths };
    });
  }, []);

  useLayoutEffect(() => {
    measureConnectors();

    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        measureConnectors();
      });
      resizeObserver.observe(canvas);
      for (const element of anchorsRef.current.values()) {
        resizeObserver.observe(element);
      }
    }

    window.addEventListener('resize', measureConnectors);

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) {
          measureConnectors();
        }
      });
    }

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measureConnectors);
    };
  }, [measureConnectors, stages, podium]);

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={copy.knockout.fullBracketRegionLabel}
      className="w-full max-w-full overflow-x-auto rounded-md border border-border bg-surface-elevated p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue sm:p-6"
    >
      <div ref={canvasRef} className="relative inline-flex min-w-max items-stretch">
        {overlay.width > 0 && overlay.height > 0 && overlay.paths.length > 0 ? (
          <svg
            aria-hidden="true"
            width={overlay.width}
            height={overlay.height}
            viewBox={`0 0 ${overlay.width} ${overlay.height}`}
            className="pointer-events-none absolute inset-0 z-0"
          >
            {overlay.paths.map((connector) => (
              <path
                key={connector.id}
                d={connector.d}
                fill="none"
                stroke="var(--color-connector)"
                strokeWidth={1.5}
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
            ))}
          </svg>
        ) : null}

        {/* Columns 1, 2, 3: Symmetrical 8-Team QF -> SF -> GRAND FINAL flow + separated 3rd Place below */}
        <div className="relative z-10 flex shrink-0 flex-col">
          <div className="mb-3 flex items-center gap-12">
            <h3 className="w-60 text-xs font-bold tracking-tight text-ink-muted">
              {copy.knockout.stageTitles.qf}
            </h3>
            <h3 className="w-60 text-xs font-bold tracking-tight text-ink-muted">
              {copy.knockout.stageTitles.sf}
            </h3>
            <h3 className="w-60 text-xs font-bold tracking-tight text-berry">
              {copy.knockout.stageTitles.final}
            </h3>
          </div>

          {/* Main symmetrical 8-team tree: QF -> SF -> GRAND FINAL */}
          <div className="flex flex-1 items-stretch gap-12">
            {/* Column 1: Quarter Finals (8 Besar) */}
            <div className="flex w-60 flex-col justify-between gap-8">
              <div className="flex flex-col gap-4">
                <div ref={registerAnchor('QF-1')} data-match-code="QF-1">
                  <BracketMatchCard
                    match={stages.qf[0]}
                    teamsById={teamsById}
                    hoveredTeamId={hoveredTeamId}
                    onHoverTeam={onHoverTeam}
                  />
                </div>
                <div ref={registerAnchor('QF-2')} data-match-code="QF-2">
                  <BracketMatchCard
                    match={stages.qf[1]}
                    teamsById={teamsById}
                    hoveredTeamId={hoveredTeamId}
                    onHoverTeam={onHoverTeam}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <div ref={registerAnchor('QF-3')} data-match-code="QF-3">
                  <BracketMatchCard
                    match={stages.qf[2]}
                    teamsById={teamsById}
                    hoveredTeamId={hoveredTeamId}
                    onHoverTeam={onHoverTeam}
                  />
                </div>
                <div ref={registerAnchor('QF-4')} data-match-code="QF-4">
                  <BracketMatchCard
                    match={stages.qf[3]}
                    teamsById={teamsById}
                    hoveredTeamId={hoveredTeamId}
                    onHoverTeam={onHoverTeam}
                  />
                </div>
              </div>
            </div>

            {/* Column 2: Semi Finals */}
            <div className="flex w-60 flex-col justify-around gap-8">
              <div ref={registerAnchor('SF-1')} data-match-code="SF-1">
                <BracketMatchCard
                  match={stages.sf[0]}
                  teamsById={teamsById}
                  hoveredTeamId={hoveredTeamId}
                  onHoverTeam={onHoverTeam}
                />
              </div>
              <div ref={registerAnchor('SF-2')} data-match-code="SF-2">
                <BracketMatchCard
                  match={stages.sf[1]}
                  teamsById={teamsById}
                  hoveredTeamId={hoveredTeamId}
                  onHoverTeam={onHoverTeam}
                />
              </div>
            </div>

            {/* Column 3: Grand Final centered along true SF-1/SF-2 midpoint axis */}
            <div className="flex w-60 flex-col justify-center">
              <div ref={registerAnchor('FINAL')} data-match-code="FINAL">
                <BracketMatchCard
                  match={stages.final}
                  teamsById={teamsById}
                  highlight
                  hoveredTeamId={hoveredTeamId}
                  onHoverTeam={onHoverTeam}
                />
              </div>
            </div>
          </div>

          {/* Separated 3rd Place Match cleanly below the SF -> FINAL flow */}
          <div className="mt-6 flex justify-end border-t border-border pt-5">
            <div className="w-60 space-y-2">
              <h3 className="text-xs font-bold tracking-tight text-ink-muted">
                {copy.knockout.stageTitles.thirdPlace}
              </h3>
              <div ref={registerAnchor('3RD')} data-match-code="3RD">
                <BracketMatchCard
                  match={stages.thirdPlace}
                  teamsById={teamsById}
                  hoveredTeamId={hoveredTeamId}
                  onHoverTeam={onHoverTeam}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Column 4: Podium Juara */}
        <div className="relative z-10 ml-12 flex w-60 shrink-0 flex-col justify-center gap-3">
          <h3 className="text-xs font-bold tracking-tight text-ink-muted">
            {copy.knockout.stageTitles.podium}
          </h3>
          <div ref={registerAnchor('PODIUM')} data-match-code="PODIUM">
            <PodiumSection podium={podium} teamsById={teamsById} layout="stack" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function BracketView() {
  const { bracketState, snapshot } = useTournament();
  const [mobileStage, setMobileStage] = useState<BracketMobileStageKey>('qf');
  const [showFullOnMobile, setShowFullOnMobile] = useState(false);
  const [hoveredTeamId, setHoveredTeamId] = useState<string | null>(null);
  const headingId = useId();

  const teamsById = useMemo(() => buildTeamsByIdMap(snapshot.teams), [snapshot.teams]);
  const stages = useMemo(() => groupKnockoutMatchesByStage(bracketState), [bracketState]);

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id={headingId} className="text-lg font-bold tracking-tight text-ink">
            {copy.knockout.title}
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted lg:hidden">{copy.knockout.crossPoolNote}</p>
          <p className="mt-0.5 hidden items-center gap-1.5 text-xs text-ink-muted lg:inline-flex">
            <GitBranch aria-hidden="true" className="h-3.5 w-3.5 text-court-blue" />
            <span>{copy.knockout.teamHoverHint}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowFullOnMobile((prev) => !prev)}
          className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-pine transition-colors duration-150 ease-out hover:border-pine/40 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue lg:hidden"
        >
          {showFullOnMobile ? copy.knockout.viewByStage : copy.knockout.viewFullBracket}
        </button>
      </div>

      {/* Mobile (< lg): 3-stage segmented control (8 Besar | Semi Final | Final & Juara) */}
      <div className="lg:hidden">
        {showFullOnMobile ? (
          <FullBracketCanvas
            stages={stages}
            podium={bracketState.podium}
            teamsById={teamsById}
            hoveredTeamId={hoveredTeamId}
            onHoverTeam={setHoveredTeamId}
          />
        ) : (
          <div className="space-y-4">
            <div
              role="group"
              aria-label={copy.knockout.mobileStageSwitcherLabel}
              className="grid grid-cols-3 gap-1.5 rounded-md border border-border bg-surface-muted/60 p-1"
            >
              {MOBILE_STAGES.map((stage) => {
                const isSelected = mobileStage === stage.key;
                return (
                  <button
                    key={stage.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setMobileStage(stage.key)}
                    className={`relative min-h-[44px] rounded px-2 py-2 text-xs font-semibold leading-snug transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue sm:px-3 ${
                      isSelected
                        ? 'text-white'
                        : 'bg-surface-elevated text-ink-muted hover:text-ink'
                    }`}
                  >
                    {isSelected ? (
                      <motion.span
                        layoutId="mobile-bracket-stage-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                        className="absolute inset-0 rounded bg-pine"
                      />
                    ) : null}
                    <span className="relative z-10">{stage.label}</span>
                  </button>
                );
              })}
            </div>

            {mobileStage === 'qf' ? (
              <div className="space-y-3">
                <h3 className="text-xs font-bold tracking-tight text-ink-muted">
                  {copy.knockout.stageTitles.qf}
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {stages.qf.map((match) => (
                    <BracketMatchCard
                      key={match.matchCode}
                      match={match}
                      teamsById={teamsById}
                      hoveredTeamId={hoveredTeamId}
                      onHoverTeam={setHoveredTeamId}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {mobileStage === 'sf' ? (
              <div className="space-y-3">
                <h3 className="text-xs font-bold tracking-tight text-ink-muted">
                  {copy.knockout.stageTitles.sf}
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {stages.sf.map((match) => (
                    <BracketMatchCard
                      key={match.matchCode}
                      match={match}
                      teamsById={teamsById}
                      hoveredTeamId={hoveredTeamId}
                      onHoverTeam={setHoveredTeamId}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {mobileStage === 'final' ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold tracking-tight text-berry">
                      {copy.knockout.stageTitles.final}
                    </h3>
                    <BracketMatchCard
                      match={stages.final}
                      teamsById={teamsById}
                      highlight
                      hoveredTeamId={hoveredTeamId}
                      onHoverTeam={setHoveredTeamId}
                    />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold tracking-tight text-ink-muted">
                      {copy.knockout.stageTitles.thirdPlace}
                    </h3>
                    <BracketMatchCard
                      match={stages.thirdPlace}
                      teamsById={teamsById}
                      hoveredTeamId={hoveredTeamId}
                      onHoverTeam={setHoveredTeamId}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-bold tracking-tight text-ink-muted">
                    {copy.knockout.stageTitles.podium}
                  </h3>
                  <PodiumSection podium={bracketState.podium} teamsById={teamsById} layout="grid" />
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Desktop (>= lg): Balanced 4-column direct 8-team connected bracket */}
      <div className="hidden lg:block">
        <FullBracketCanvas
          stages={stages}
          podium={bracketState.podium}
          teamsById={teamsById}
          hoveredTeamId={hoveredTeamId}
          onHoverTeam={setHoveredTeamId}
        />
      </div>
    </section>
  );
}
