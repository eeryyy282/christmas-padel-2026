'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarClock,
  ExternalLink,
  LogOut,
  Settings,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PadelRacketEmblem } from '@/components/ui/padel-illustrations';
import { id as copy } from '@/i18n/id';
import { signOutAdminAction } from '@/lib/actions/auth';
import { parseAdminTabParam, type AdminTabKey } from '@/lib/public-helpers';
import type { TournamentSnapshotResult } from '@/lib/queries/tournament-shared';
import type { AdminSessionContext } from '@/lib/supabase/server';
import { EventSettingsForm } from './event-settings-form';
import { RundownManager } from './rundown-manager';

interface AdminTabDefinition {
  key: AdminTabKey;
  label: string;
  icon: LucideIcon;
}

const ADMIN_TABS: readonly AdminTabDefinition[] = [
  { key: 'rundown', label: copy.admin.nav.rundown, icon: CalendarClock },
  { key: 'pools', label: copy.admin.nav.poolsAndTeams, icon: Users },
  { key: 'knockout', label: copy.admin.nav.knockout, icon: Trophy },
  { key: 'settings', label: copy.admin.nav.settings, icon: Settings },
];

interface AdminShellProps {
  session: AdminSessionContext;
  snapshotResult: TournamentSnapshotResult;
  initialTab: AdminTabKey;
}

export function AdminShell({ session, snapshotResult, initialTab }: AdminShellProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<AdminTabKey>(initialTab);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab !== null) {
      setActiveTab(parseAdminTabParam(paramTab));
    }
  }, [searchParams]);

  const handleSelectTab = useCallback(
    (nextTab: AdminTabKey, index: number) => {
      setActiveTab(nextTab);
      tabRefs.current[index]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set('tab', nextTab);
      router.replace(`?${nextParams.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const handleTabKeyDown = useCallback((event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = ADMIN_TABS.length - 1;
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

  const roleLabel = copy.admin.roles[session.profile.role];
  const isSuperAdmin = session.profile.role === 'super_admin';
  const snapshot = snapshotResult.snapshot;

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Compact Premier Court Deep Navy Top Bar */}
      <header className="court-header-pattern border-b border-court-navy-elevated text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <PadelRacketEmblem variant="dark" className="h-7 w-7" />
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                {copy.admin.title}
              </h1>
              {snapshot ? (
                <>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="truncate text-xs font-medium text-slate-300">
                    {snapshot.tournament.title}
                  </span>
                </>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
            <div className="inline-flex h-9 items-center gap-2 rounded border border-white/15 bg-court-navy-elevated px-2.5 text-xs">
              <span className="font-semibold text-white">{session.profile.full_name}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] ${
                  isSuperAdmin
                    ? 'bg-optic-lime font-bold text-court-navy'
                    : 'border border-white/15 bg-court-navy font-medium text-slate-200'
                }`}
              >
                {roleLabel}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex h-9 items-center gap-1.5 rounded border border-white/25 bg-white/5 px-3 text-xs font-semibold text-white transition-colors duration-150 ease-out hover:border-optic-lime hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-optic-lime"
              >
                <span>{copy.admin.nav.publicPortal}</span>
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>

              <form action={signOutAdminAction}>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded border border-white/25 bg-court-navy-elevated px-3 text-xs font-semibold text-slate-200 transition-colors duration-150 ease-out hover:border-red-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-optic-lime"
                >
                  <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{copy.admin.login.logout}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </header>

      {/* Sticky White Admin Tab Navigation */}
      <nav
        aria-label={copy.admin.nav.ariaLabel}
        className="sticky top-0 z-20 border-b border-border bg-surface-elevated/95 backdrop-blur-sm"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div
            role="tablist"
            aria-label={copy.admin.nav.ariaLabel}
            className="flex gap-6 overflow-x-auto"
          >
            {ADMIN_TABS.map((tab, index) => {
              const isSelected = activeTab === tab.key;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  ref={(node) => {
                    tabRefs.current[index] = node;
                  }}
                  id={`admin-tab-${tab.key}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => handleSelectTab(tab.key, index)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={`public-tab inline-flex min-h-[46px] flex-none items-center gap-2 py-3 text-sm font-semibold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-court-blue ${
                    isSelected ? 'text-court-navy' : 'text-ink-muted hover:text-court-navy'
                  }`}
                >
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                  {isSelected ? (
                    <motion.span
                      layoutId="admin-active-tab-indicator"
                      transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                      className="absolute inset-x-0 bottom-0 h-[3px] bg-court-navy"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {!snapshotResult.ok ? (
          <div className="rounded-md border border-border border-l-4 border-l-danger bg-surface-elevated p-6">
            <h2 className="text-base font-bold text-ink">{copy.publicStates.loadErrorTitle}</h2>
            <p className="mt-1 text-sm text-ink-muted">{copy.publicStates.loadErrorDescription}</p>
          </div>
        ) : !snapshot ? (
          <div className="rounded-md border border-border bg-surface-elevated p-6">
            <h2 className="text-base font-bold text-ink">
              {copy.admin.placeholders.noActiveTournamentTitle}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {copy.admin.placeholders.noActiveTournamentDescription}
            </p>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              role="tabpanel"
              aria-labelledby={`admin-tab-${activeTab}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              {activeTab === 'rundown' ? (
                <RundownManager
                  tournamentId={snapshot.tournament.id}
                  initialItems={snapshot.rundownItems}
                />
              ) : null}

              {activeTab === 'pools' ? (
                <section className="overflow-hidden rounded-md border border-border bg-surface-elevated">
                  <div className="bg-court-navy px-4 py-3 text-xs font-bold text-white">
                    {copy.admin.nav.poolsAndTeams}
                  </div>
                  <div className="flex items-start gap-3.5 p-6">
                    <PadelRacketEmblem variant="light" className="h-9 w-9" />
                    <div>
                      <h2 className="text-base font-bold text-ink">
                        {copy.admin.placeholders.poolsTitle}
                      </h2>
                      <p className="mt-1 text-sm text-ink-muted">
                        {copy.admin.placeholders.poolsDescription}
                      </p>
                    </div>
                  </div>
                </section>
              ) : null}

              {activeTab === 'knockout' ? (
                <section className="overflow-hidden rounded-md border border-border bg-surface-elevated">
                  <div className="bg-court-navy px-4 py-3 text-xs font-bold text-white">
                    {copy.admin.nav.knockout}
                  </div>
                  <div className="flex items-start gap-3.5 p-6">
                    <PadelRacketEmblem variant="light" className="h-9 w-9" />
                    <div>
                      <h2 className="text-base font-bold text-ink">
                        {copy.admin.placeholders.knockoutTitle}
                      </h2>
                      <p className="mt-1 text-sm text-ink-muted">
                        {copy.admin.placeholders.knockoutDescription}
                      </p>
                    </div>
                  </div>
                </section>
              ) : null}

              {activeTab === 'settings' ? (
                <EventSettingsForm tournament={snapshot.tournament} />
              ) : null}
            </motion.div>
          </AnimatePresence>
        )}
      </main>
    </div>
  );
}
