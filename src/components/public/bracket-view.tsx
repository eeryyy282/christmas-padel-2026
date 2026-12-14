'use client';

import { motion } from 'framer-motion';
import { GitBranch, Info, List } from 'lucide-react';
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
import { BracketMatchCard } from './bracket-match-card';
import { PodiumSection } from './podium-section';
import { useTournament } from './tournament-provider';

const MOBILE_STAGES: readonly { key: BracketMobileStageKey; label: string }[] = [
  { key: 'qf', label: copy.knockout.stages.qf },
  { key: 'sf', label: copy.knockout.stages.sf },
  { key: 'final', label: copy.knockout.stages.final },
];

interface ConnectorOverlayState {
  width: number;
  height: number;
  paths: BracketConnectorPath[];
}

interface ThreeColumnBracketTreeProps {
  stages: GroupedKnockoutStages;
  teamsById: ReadonlyMap<string, TeamRow>;
  hoveredTeamId: string | null;
  onHoverTeam: (teamId: string | null) => void;
  hasQfManualOverride: boolean;
  compactMobileScroll?: boolean;
}

function ThreeColumnBracketTree({
  stages,
  teamsById,
  hoveredTeamId,
  onHoverTeam,
  hasQfManualOverride,
  compactMobileScroll = false,
}: ThreeColumnBracketTreeProps) {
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
  }, [measureConnectors, stages]);

  return (
    <div className="space-y-4">
      <div
        tabIndex={compactMobileScroll ? 0 : undefined}
        role="region"
        aria-label={copy.knockout.fullBracketRegionLabel}
        className={`w-full max-w-full rounded-xl border border-border bg-white p-4 shadow-xs sm:p-5 ${
          compactMobileScroll
            ? 'no-scrollbar overflow-x-auto'
            : 'overflow-x-auto lg:overflow-x-visible'
        }`}
      >
        <div
          ref={canvasRef}
          className={`relative w-full ${compactMobileScroll ? 'min-w-[740px]' : 'min-w-0'}`}
        >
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

          {/* Column Headings */}
          <div className="relative z-10 mb-3 grid grid-cols-3 gap-7 lg:gap-9 xl:gap-11">
            <h3 className="text-xs font-bold tracking-tight text-ink-muted">
              {copy.knockout.stageTitles.qf}
            </h3>
            <h3 className="text-xs font-bold tracking-tight text-ink-muted">
              {copy.knockout.stageTitles.sf}
            </h3>
            <h3 className="text-xs font-bold tracking-tight text-berry">
              {copy.knockout.stageTitles.final}
            </h3>
          </div>

          {/* Pure 3-Column Bracket Tree (QF -> SF -> GRAND FINAL, zero dangling lines) */}
          <div className="relative z-10 grid grid-cols-3 items-stretch gap-7 lg:gap-9 xl:gap-11">
            {/* Column 1: Quarter Finals grouped in two connected pairs */}
            <div className="flex min-w-0 flex-col justify-between gap-7">
              <div className="flex flex-col gap-3">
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

              <div className="flex flex-col gap-3">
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

            {/* Column 2: Semi Finals centered vertically to each QF pair */}
            <div className="flex min-w-0 flex-col justify-around gap-7">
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

            {/* Column 3: Grand Final centered between SF-1 and SF-2 */}
            <div className="flex min-w-0 flex-col justify-center">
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
        </div>

        {/* Single Consolidated Override Footnote (instead of repeating on 4 QF cards) */}
        {hasQfManualOverride ? (
          <p className="mt-4 flex items-center gap-1.5 text-[11px] text-ink-muted">
            <Info aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-pine" />
            <span>{copy.knockout.qfOverrideFootnote}</span>
          </p>
        ) : null}

        {/* Independent 3rd Place Match Section Below the Bracket Tree */}
        <div className="mt-5 flex flex-col gap-3 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <h3 className="font-heading text-xs font-bold tracking-tight text-pine">
              {copy.knockout.stageTitles.thirdPlace}
            </h3>
            <p className="text-xs text-ink-muted">{copy.knockout.pathways.thirdPlaceSubtitle}</p>
          </div>
          <div className="w-full sm:max-w-xs lg:max-w-[300px]">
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

  const hasQfManualOverride = useMemo(
    () => stages.qf.some((match) => match.isManualOverride),
    [stages.qf],
  );

  const stageStatusDot = useMemo<Record<BracketMobileStageKey, 'live' | 'done' | 'idle'>>(() => {
    const classify = (matches: readonly { status: string }[]) => {
      if (matches.some((m) => m.status === 'ongoing')) {
        return 'live' as const;
      }
      if (matches.every((m) => m.status === 'completed' || m.status === 'walkover')) {
        return 'done' as const;
      }
      return 'idle' as const;
    };

    return {
      qf: classify(stages.qf),
      sf: classify(stages.sf),
      final: classify([stages.final, stages.thirdPlace]),
    };
  }, [stages]);

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id={headingId} className="text-lg font-bold tracking-tight text-ink">
            {copy.knockout.title}
          </h2>
          <p className="mt-0.5 hidden items-center gap-1.5 text-xs text-ink-muted lg:inline-flex">
            <GitBranch aria-hidden="true" className="h-3.5 w-3.5 text-court-blue" />
            <span>{copy.knockout.teamHoverHint}</span>
          </p>
        </div>
      </div>

      {/* Top Promoted Podium Banner (Clean above-the-fold summary across mobile & desktop) */}
      <PodiumSection podium={bracketState.podium} teamsById={teamsById} />

      {/* Mobile & Tablet (< lg): Compact View Switcher + Connected Pathway Stage View */}
      <div className="space-y-4 lg:hidden">
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label={copy.knockout.mobileStageSwitcherLabel}
            className="grid min-w-0 flex-1 grid-cols-3 gap-1 rounded-lg border border-border bg-surface-muted/60 p-1"
          >
            {MOBILE_STAGES.map((stage) => {
              const isSelected = !showFullOnMobile && mobileStage === stage.key;
              const dotState = stageStatusDot[stage.key];
              return (
                <button
                  key={stage.key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setShowFullOnMobile(false);
                    setMobileStage(stage.key);
                  }}
                  className={`relative inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-semibold leading-snug transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue ${
                    isSelected ? 'text-white' : 'bg-surface-elevated text-ink-muted hover:text-ink'
                  }`}
                >
                  {isSelected ? (
                    <motion.span
                      layoutId="mobile-bracket-stage-pill"
                      transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      className="absolute inset-0 rounded-md bg-pine"
                    />
                  ) : null}
                  <span className="relative z-10 truncate">{stage.label}</span>
                  {dotState !== 'idle' ? (
                    <span
                      aria-hidden="true"
                      className={`relative z-10 h-1.5 w-1.5 shrink-0 rounded-full ${
                        dotState === 'live'
                          ? 'bg-champagne'
                          : isSelected
                            ? 'bg-champagne/80'
                            : 'bg-pine/55'
                      }`}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-pressed={showFullOnMobile}
            onClick={() => setShowFullOnMobile((prev) => !prev)}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue ${
              showFullOnMobile
                ? 'border-pine bg-pine text-champagne'
                : 'border-border bg-white text-pine hover:border-pine/40 hover:bg-surface-subtle'
            }`}
          >
            {showFullOnMobile ? (
              <>
                <List aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{copy.knockout.stageToggleShort}</span>
              </>
            ) : (
              <>
                <GitBranch aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{copy.knockout.treeToggleShort}</span>
              </>
            )}
          </button>
        </div>

        {showFullOnMobile ? (
          <ThreeColumnBracketTree
            stages={stages}
            teamsById={teamsById}
            hoveredTeamId={hoveredTeamId}
            onHoverTeam={setHoveredTeamId}
            hasQfManualOverride={hasQfManualOverride}
            compactMobileScroll
          />
        ) : (
          <>
            {mobileStage === 'qf' ? (
              <div className="space-y-4">
                {/* Pathway Block 1: QF 1 + QF 2 feeding SF 1 */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded bg-pine px-2 py-0.5 text-[11px] font-bold text-champagne">
                      {copy.knockout.pathways.sf1Badge}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {copy.knockout.pathways.sf1Caption}
                    </span>
                  </div>
                  <div className="ml-1 space-y-2.5 border-l-2 border-pine/25 pl-3">
                    <BracketMatchCard
                      match={stages.qf[0]}
                      teamsById={teamsById}
                      hoveredTeamId={hoveredTeamId}
                      onHoverTeam={setHoveredTeamId}
                    />
                    <BracketMatchCard
                      match={stages.qf[1]}
                      teamsById={teamsById}
                      hoveredTeamId={hoveredTeamId}
                      onHoverTeam={setHoveredTeamId}
                    />
                  </div>
                </div>

                {/* Pathway Block 2: QF 3 + QF 4 feeding SF 2 */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded bg-pine px-2 py-0.5 text-[11px] font-bold text-champagne">
                      {copy.knockout.pathways.sf2Badge}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {copy.knockout.pathways.sf2Caption}
                    </span>
                  </div>
                  <div className="ml-1 space-y-2.5 border-l-2 border-pine/25 pl-3">
                    <BracketMatchCard
                      match={stages.qf[2]}
                      teamsById={teamsById}
                      hoveredTeamId={hoveredTeamId}
                      onHoverTeam={setHoveredTeamId}
                    />
                    <BracketMatchCard
                      match={stages.qf[3]}
                      teamsById={teamsById}
                      hoveredTeamId={hoveredTeamId}
                      onHoverTeam={setHoveredTeamId}
                    />
                  </div>
                </div>

                {hasQfManualOverride ? (
                  <p className="flex items-start gap-1.5 rounded-lg border border-border-subtle bg-white px-3 py-2 text-[11px] text-ink-muted">
                    <Info aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine" />
                    <span>{copy.knockout.qfOverrideFootnote}</span>
                  </p>
                ) : null}
              </div>
            ) : null}

            {mobileStage === 'sf' ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded bg-pine px-2 py-0.5 text-[11px] font-bold text-champagne">
                    {copy.knockout.pathways.finalBadge}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {copy.knockout.pathways.finalCaption}
                  </span>
                </div>
                <div className="ml-1 space-y-2.5 border-l-2 border-pine/25 pl-3">
                  <BracketMatchCard
                    match={stages.sf[0]}
                    teamsById={teamsById}
                    hoveredTeamId={hoveredTeamId}
                    onHoverTeam={setHoveredTeamId}
                  />
                  <BracketMatchCard
                    match={stages.sf[1]}
                    teamsById={teamsById}
                    hoveredTeamId={hoveredTeamId}
                    onHoverTeam={setHoveredTeamId}
                  />
                </div>
              </div>
            ) : null}

            {mobileStage === 'final' ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded bg-pine px-2 py-0.5 text-[11px] font-bold text-champagne">
                      {copy.knockout.stageTitles.final}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {copy.knockout.pathways.grandFinalSubtitle}
                    </span>
                  </div>
                  <BracketMatchCard
                    match={stages.final}
                    teamsById={teamsById}
                    highlight
                    hoveredTeamId={hoveredTeamId}
                    onHoverTeam={setHoveredTeamId}
                  />
                </div>

                <div className="space-y-2 border-t border-border-subtle pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-bold text-pine">
                      {copy.knockout.stageTitles.thirdPlace}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {copy.knockout.pathways.thirdPlaceSubtitle}
                    </span>
                  </div>
                  <BracketMatchCard
                    match={stages.thirdPlace}
                    teamsById={teamsById}
                    hoveredTeamId={hoveredTeamId}
                    onHoverTeam={setHoveredTeamId}
                  />
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Desktop (>= lg): Pure 3-Column Connected Bracket Tree + Independent 3rd Place */}
      <div className="hidden lg:block">
        <ThreeColumnBracketTree
          stages={stages}
          teamsById={teamsById}
          hoveredTeamId={hoveredTeamId}
          onHoverTeam={setHoveredTeamId}
          hasQfManualOverride={hasQfManualOverride}
        />
      </div>
    </section>
  );
}
