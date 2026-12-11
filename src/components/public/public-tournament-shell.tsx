'use client';

import { motion } from 'framer-motion';
import {
  CalendarClock,
  Camera,
  ExternalLink,
  ScrollText,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { id as copy } from '@/i18n/id';
import {
  buildTabUrl,
  parseTabParam,
  resolveDocumentationUrl,
  type PublicTabKey,
} from '@/lib/public-helpers';
import { BracketView } from './bracket-view';
import { EventHeader } from './event-header';
import { PoolsView } from './pools-view';
import { RulesView } from './rules-view';
import { RundownView } from './rundown-view';
import { SponsorsSection } from './sponsors-section';
import { useTournament } from './tournament-provider';

interface TabDefinition {
  key: PublicTabKey;
  label: string;
  icon: LucideIcon;
}

const PUBLIC_TABS: readonly TabDefinition[] = [
  { key: 'rundown', label: copy.tabs.rundown, icon: CalendarClock },
  { key: 'pools', label: copy.tabs.pools, icon: Users },
  { key: 'bracket', label: copy.tabs.knockout, icon: Trophy },
  { key: 'rules', label: copy.tabs.rules, icon: ScrollText },
];

interface PublicTournamentShellProps {
  initialTab: PublicTabKey;
}

function isPointOutsideElement(element: HTMLElement, clientX: number, clientY: number) {
  const rect = element.getBoundingClientRect();
  return clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom;
}

export function PublicTournamentShell({ initialTab }: PublicTournamentShellProps) {
  const { rulesConfig } = useTournament();
  const docsDialogTitleId = useId();
  const docsDialogDescId = useId();
  const [activeTab, setActiveTab] = useState<PublicTabKey>(initialTab);
  const activeTabRef = useRef<PublicTabKey>(initialTab);
  const tablistRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const docsDialogRef = useRef<HTMLDialogElement | null>(null);
  const docsShellRef = useRef<HTMLDivElement | null>(null);
  const docsCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const backdropPointerDownRef = useRef(false);

  activeTabRef.current = activeTab;
  const documentationUrl = resolveDocumentationUrl(rulesConfig);

  const openDocsModal = useCallback(() => {
    backdropPointerDownRef.current = false;
    docsDialogRef.current?.showModal();
    docsCloseButtonRef.current?.focus({ preventScroll: true });
  }, []);

  const closeDocsModal = useCallback(() => {
    backdropPointerDownRef.current = false;
    docsDialogRef.current?.close();
  }, []);

  const handleDocsPointerDown = useCallback((event: ReactPointerEvent<HTMLDialogElement>) => {
    const boundsTarget = docsShellRef.current ?? event.currentTarget;
    backdropPointerDownRef.current =
      event.target === event.currentTarget &&
      isPointOutsideElement(boundsTarget, event.clientX, event.clientY);
  }, []);

  const handleDocsPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDialogElement>) => {
      const boundsTarget = docsShellRef.current ?? event.currentTarget;
      const shouldDismiss =
        backdropPointerDownRef.current &&
        event.target === event.currentTarget &&
        isPointOutsideElement(boundsTarget, event.clientX, event.clientY);
      backdropPointerDownRef.current = false;
      if (shouldDismiss) {
        closeDocsModal();
      }
    },
    [closeDocsModal],
  );

  const scrollTabIntoView = useCallback((index: number) => {
    // Horizontal-only tablist scrolling so vertical window scroll is never touched
    const tablist = tablistRef.current;
    const tabEl = tabRefs.current[index];
    if (tablist && tabEl) {
      const tabLeft = tabEl.offsetLeft;
      const tabRight = tabLeft + tabEl.offsetWidth;
      if (tabLeft < tablist.scrollLeft) {
        tablist.scrollTo({ left: tabLeft, behavior: 'smooth' });
      } else if (tabRight > tablist.scrollLeft + tablist.clientWidth) {
        tablist.scrollTo({ left: tabRight - tablist.clientWidth, behavior: 'smooth' });
      }
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const nextTab = parseTabParam(params.get('tab'));
      activeTabRef.current = nextTab;
      setActiveTab(nextTab);
      const tabIdx = PUBLIC_TABS.findIndex((tab) => tab.key === nextTab);
      if (tabIdx >= 0) {
        scrollTabIntoView(tabIdx);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [scrollTabIntoView]);

  const handleSelectTab = useCallback(
    (nextTab: PublicTabKey, index: number) => {
      const previousTab = activeTabRef.current;
      activeTabRef.current = nextTab;
      setActiveTab(nextTab);
      scrollTabIntoView(index);

      if (typeof window !== 'undefined') {
        const nextUrl = buildTabUrl(
          window.location.pathname,
          window.location.search,
          nextTab,
          window.location.hash,
        );
        const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        if (nextTab !== previousTab && currentUrl !== nextUrl) {
          window.history.pushState(null, '', nextUrl);
        }
      }
    },
    [scrollTabIntoView],
  );

  const handleOpenFullRules = useCallback(() => {
    const rulesTabIndex = PUBLIC_TABS.findIndex((tab) => tab.key === 'rules');
    handleSelectTab('rules', rulesTabIndex >= 0 ? rulesTabIndex : 3);
  }, [handleSelectTab]);

  const handleTabKeyDown = useCallback((event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = PUBLIC_TABS.length - 1;
    let targetIndex: number | null = null;

    if (event.key === 'ArrowRight') {
      targetIndex = index === lastIndex ? 0 : index + 1;
    } else if (event.key === 'ArrowLeft') {
      targetIndex = index === 0 ? lastIndex : index - 1;
    } else if (event.key === 'Home') {
      targetIndex = 0;
    } else if (event.key === 'End') {
      targetIndex = lastIndex;
    }

    if (targetIndex !== null) {
      event.preventDefault();
      tabRefs.current[targetIndex]?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <div className="min-h-screen bg-surface text-ink">
      <EventHeader onOpenFullRules={handleOpenFullRules} />

      <nav
        aria-label={copy.tabs.navLabel}
        className="sticky top-0 z-20 border-b border-border bg-surface-elevated/95 backdrop-blur-sm"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div
            ref={tablistRef}
            className="no-scrollbar flex items-center gap-6 overflow-x-auto overflow-y-hidden"
          >
            <div
              role="tablist"
              aria-label={copy.tabs.navLabel}
              className="flex flex-none items-center gap-6"
            >
              {PUBLIC_TABS.map((tab, index) => {
                const isSelected = activeTab === tab.key;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    ref={(node) => {
                      tabRefs.current[index] = node;
                    }}
                    id={`public-tab-${tab.key}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => handleSelectTab(tab.key, index)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                    className={`public-tab inline-flex min-h-[46px] flex-none items-center gap-2 py-3 text-sm font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-court-blue ${
                      isSelected ? 'text-pine' : 'text-ink-muted hover:text-pine'
                    }`}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span>{tab.label}</span>
                    {isSelected ? (
                      <motion.span
                        layoutId="public-active-tab-indicator"
                        transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                        className="absolute inset-x-0 bottom-0 h-[3px] bg-pine"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <span aria-hidden="true" className="h-4 w-px shrink-0 bg-border" />

            {documentationUrl ? (
              <a
                href={documentationUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={copy.documentation.externalLinkAria}
                className="inline-flex min-h-[46px] flex-none items-center gap-1.5 py-3 text-sm font-semibold text-pine transition-colors duration-150 ease-out hover:text-court-blue focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-court-blue"
              >
                <Camera aria-hidden="true" className="h-4 w-4 shrink-0 text-court-blue" />
                <span>{copy.tabs.documentation}</span>
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
              </a>
            ) : (
              <button
                type="button"
                onClick={openDocsModal}
                className="inline-flex min-h-[46px] flex-none items-center gap-1.5 py-3 text-sm font-semibold text-ink-muted transition-colors duration-150 ease-out hover:text-pine focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-court-blue"
              >
                <Camera aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>{copy.tabs.documentation}</span>
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-70" />
              </button>
            )}
          </div>
        </div>
      </nav>

      <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-6 sm:px-6">
        <motion.div
          key={activeTab}
          role="tabpanel"
          aria-labelledby={`public-tab-${activeTab}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
        >
          {activeTab === 'rundown' ? <RundownView /> : null}
          {activeTab === 'pools' ? <PoolsView /> : null}
          {activeTab === 'bracket' ? <BracketView /> : null}
          {activeTab === 'rules' ? <RulesView /> : null}
        </motion.div>
      </main>

      <SponsorsSection />

      {/* Lightweight Native <dialog> Notice When Documentation URL Is Not Published Yet */}
      <dialog
        ref={docsDialogRef}
        aria-labelledby={docsDialogTitleId}
        aria-describedby={docsDialogDescId}
        onPointerDown={handleDocsPointerDown}
        onPointerUp={handleDocsPointerUp}
        className="m-auto max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-md overflow-visible bg-transparent p-0 text-ink"
      >
        <div
          ref={docsShellRef}
          className="flex max-h-[90dvh] flex-col overflow-hidden rounded-lg border border-border bg-surface-elevated shadow-xl"
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-t-4 border-t-champagne bg-pine px-5 py-3.5 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <Camera aria-hidden="true" className="h-4 w-4 shrink-0 text-champagne" />
              <h2 id={docsDialogTitleId} className="truncate text-base font-bold text-white">
                {copy.documentation.unavailableTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={closeDocsModal}
              aria-label={copy.common.close}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-white/15 bg-pine-elevated text-stone-200 transition-colors hover:border-champagne hover:text-champagne focus-visible:outline-2 focus-visible:outline-champagne"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <p id={docsDialogDescId} className="text-sm leading-relaxed text-ink-muted">
              {copy.documentation.unavailableMessage}
            </p>
          </div>

          <div className="flex shrink-0 justify-end border-t border-border bg-white px-5 py-3.5">
            <button
              ref={docsCloseButtonRef}
              type="button"
              onClick={closeDocsModal}
              className="inline-flex min-h-[44px] items-center justify-center rounded bg-pine px-5 text-xs font-bold text-white transition-colors hover:bg-pine-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
            >
              {copy.common.close}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
