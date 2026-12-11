'use client';

import { motion } from 'framer-motion';
import { CalendarClock, ScrollText, Trophy, Users, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { id as copy } from '@/i18n/id';
import { buildTabUrl, parseTabParam, type PublicTabKey } from '@/lib/public-helpers';
import { BracketView } from './bracket-view';
import { EventHeader } from './event-header';
import { PoolsView } from './pools-view';
import { RulesView } from './rules-view';
import { RundownView } from './rundown-view';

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

export function PublicTournamentShell({ initialTab }: PublicTournamentShellProps) {
  const [activeTab, setActiveTab] = useState<PublicTabKey>(initialTab);
  const activeTabRef = useRef<PublicTabKey>(initialTab);
  const tablistRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  activeTabRef.current = activeTab;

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
            role="tablist"
            aria-label={copy.tabs.navLabel}
            className="no-scrollbar flex gap-6 overflow-x-auto overflow-y-hidden"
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
    </div>
  );
}
