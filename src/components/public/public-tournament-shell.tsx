'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { id as copy } from '@/i18n/id';
import { parseTabParam, type PublicTabKey } from '@/lib/public-helpers';
import { BracketView } from './bracket-view';
import { EventHeader } from './event-header';
import { PoolsView } from './pools-view';
import { RundownView } from './rundown-view';

interface TabDefinition {
  key: PublicTabKey;
  label: string;
}

const PUBLIC_TABS: readonly TabDefinition[] = [
  { key: 'rundown', label: copy.tabs.rundown },
  { key: 'pools', label: copy.tabs.pools },
  { key: 'bracket', label: copy.tabs.knockout },
];

interface PublicTournamentShellProps {
  initialTab: PublicTabKey;
}

export function PublicTournamentShell({ initialTab }: PublicTournamentShellProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<PublicTabKey>(initialTab);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab !== null) {
      setActiveTab(parseTabParam(paramTab));
    }
  }, [searchParams]);

  const handleSelectTab = useCallback(
    (nextTab: PublicTabKey, index: number) => {
      setActiveTab(nextTab);
      tabRefs.current[index]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set('tab', nextTab);
      router.replace(`?${nextParams.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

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
      tabRefs.current[targetIndex]?.focus();
    }
  }, []);

  return (
    <div className="min-h-screen bg-surface text-ink">
      <EventHeader />

      <nav
        aria-label={copy.tabs.navLabel}
        className="sticky top-0 z-20 border-b border-border bg-surface-elevated/95 backdrop-blur-sm"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div
            role="tablist"
            aria-label={copy.tabs.navLabel}
            className="flex gap-6 overflow-x-auto"
          >
            {PUBLIC_TABS.map((tab, index) => {
              const isSelected = activeTab === tab.key;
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
                  className={`public-tab flex-none py-3.5 text-sm font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-court-blue ${
                    isSelected ? 'text-court-navy' : 'text-ink-muted hover:text-court-navy'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div role="tabpanel" aria-labelledby="public-tab-rundown" hidden={activeTab !== 'rundown'}>
          {activeTab === 'rundown' ? <RundownView /> : null}
        </div>

        <div role="tabpanel" aria-labelledby="public-tab-pools" hidden={activeTab !== 'pools'}>
          {activeTab === 'pools' ? <PoolsView /> : null}
        </div>

        <div role="tabpanel" aria-labelledby="public-tab-bracket" hidden={activeTab !== 'bracket'}>
          {activeTab === 'bracket' ? <BracketView /> : null}
        </div>
      </main>
    </div>
  );
}
