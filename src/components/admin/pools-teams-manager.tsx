'use client';

import { Plus, UserPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useState, useTransition, type FormEvent } from 'react';
import { CustomSelect, type CustomSelectOption } from '@/components/ui/custom-select';
import { formatMessage } from '@/i18n/format';
import { id as copy } from '@/i18n/id';
import { deletePoolMatchesAction, generatePoolRoundRobinAction } from '@/lib/actions/matches';
import { deletePoolAction, upsertPoolAction } from '@/lib/actions/pools';
import {
  deleteTeamAction,
  updateTeamManualStandingsAction,
  upsertTeamAction,
} from '@/lib/actions/teams';
import { formatGamePercentage, resolveTeamDisplayLines } from '@/lib/public-helpers';
import type { TournamentSnapshot } from '@/lib/queries/tournament-shared';
import type { MatchRow, PoolRow, TeamRow } from '@/lib/supabase/types';
import { comparePoolsByCode, computeAllPoolStandings } from '@/lib/tournament-engine';
import {
  ADMIN_DANGER_BUTTON_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDialog,
} from './admin-dialog';
import { useAdminToast } from './admin-toast';
import { PoolCard } from './pool-card';
import { InlineFeedback, type FeedbackState } from './scoreboard-controls';

interface PoolsTeamsManagerProps {
  snapshot: TournamentSnapshot;
  onOpenPoolScores?: (poolId: string) => void;
}

interface PoolFormState {
  id?: string;
  code: string;
  name: string;
}

interface TeamFormState {
  id?: string;
  displayName: string;
  player1: string;
  player2: string;
  poolId: string;
  slot: string;
}

interface ManualFormState {
  wins: string;
  losses: string;
  gameDiff: string;
  rank: string;
  note: string;
}

interface DeleteTarget {
  kind: 'pool' | 'team' | 'pool_matches';
  id: string;
  name: string;
  needsForce: boolean;
  warning: string | null;
}

const MAX_SLOT = 8;
const FILTER_ALL = 'all';

const SLOT_OPTIONS: readonly CustomSelectOption[] = [
  { value: '', label: copy.admin.pools.slotAutoOption },
  ...Array.from({ length: MAX_SLOT }, (_, index) => ({
    value: String(index + 1),
    label: formatMessage(copy.admin.pools.slotBadge, { n: index + 1 }),
  })),
];

function nextPoolCode(pools: readonly PoolRow[]): string {
  const used = new Set(pools.map((pool) => pool.code.toUpperCase()));
  for (let charCode = 65; charCode <= 90; charCode += 1) {
    const candidate = String.fromCharCode(charCode);
    if (!used.has(candidate)) {
      return candidate;
    }
  }
  return String(pools.length + 1);
}

function toDraft(value: number | null): string {
  return value === null ? '' : String(value);
}

type ParsedOptionalInt = { ok: true; value: number | null } | { ok: false };

function parseOptionalInt(draft: string, options: { min?: number }): ParsedOptionalInt {
  const trimmed = draft.trim();
  if (trimmed === '') {
    return { ok: true, value: null };
  }
  if (!/^-?\d+$/.test(trimmed)) {
    return { ok: false };
  }
  const parsed = Number(trimmed);
  if (options.min !== undefined && parsed < options.min) {
    return { ok: false };
  }
  return { ok: true, value: parsed };
}

function FieldLabel({
  htmlFor,
  children,
  hint,
}: {
  htmlFor: string;
  children: string;
  hint?: string;
}) {
  return (
    <div className="space-y-0.5">
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-ink">
        {children}
      </label>
      {hint ? <p className="text-[11px] text-ink-muted">{hint}</p> : null}
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return <p className="text-[11px] font-medium text-danger">{message}</p>;
}

export function PoolsTeamsManager({ snapshot, onOpenPoolScores }: PoolsTeamsManagerProps) {
  const router = useRouter();
  const baseId = useId();
  const { notify } = useAdminToast();
  const tournamentId = snapshot.tournament.id;

  const [pools, setPools] = useState<PoolRow[]>(snapshot.pools);
  const [teams, setTeams] = useState<TeamRow[]>(snapshot.teams);
  const [matches, setMatches] = useState<MatchRow[]>(snapshot.matches);

  useEffect(() => {
    setPools(snapshot.pools);
    setTeams(snapshot.teams);
    setMatches(snapshot.matches);
  }, [snapshot.pools, snapshot.teams, snapshot.matches]);

  const [filter, setFilter] = useState<string>(FILTER_ALL);
  const [banner, setBanner] = useState<FeedbackState | null>(null);

  const [poolForm, setPoolForm] = useState<PoolFormState | null>(null);
  const [teamForm, setTeamForm] = useState<TeamFormState | null>(null);
  const [manualTeam, setManualTeam] = useState<TeamRow | null>(null);
  const [manualForm, setManualForm] = useState<ManualFormState | null>(null);
  const [confirmClearManual, setConfirmClearManual] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generatingPoolId, setGeneratingPoolId] = useState<string | null>(null);

  const [isSaving, startSave] = useTransition();
  const [isDeleting, startDelete] = useTransition();
  const [isGenerating, startGenerate] = useTransition();

  const sortedPools = useMemo(() => [...pools].sort(comparePoolsByCode), [pools]);
  const standingsByPoolId = useMemo(() => {
    const groupMatches = matches.filter((match) => match.stage === 'group');
    return new Map(
      computeAllPoolStandings(pools, teams, groupMatches).map((entry) => [entry.pool.id, entry]),
    );
  }, [matches, pools, teams]);

  const knownPoolIds = useMemo(() => new Set(pools.map((pool) => pool.id)), [pools]);
  const unassignedTeams = useMemo(
    () => teams.filter((team) => !team.pool_id || !knownPoolIds.has(team.pool_id)),
    [knownPoolIds, teams],
  );

  const activeFilter = filter === FILTER_ALL || knownPoolIds.has(filter) ? filter : FILTER_ALL;
  const visiblePools =
    activeFilter === FILTER_ALL
      ? sortedPools
      : sortedPools.filter((pool) => pool.id === activeFilter);

  const poolOptions = useMemo<CustomSelectOption[]>(
    () => [
      { value: '', label: copy.admin.pools.noPoolOption },
      ...sortedPools.map((pool) => ({ value: pool.id, label: pool.name })),
    ],
    [sortedPools],
  );

  const resetDialogFeedback = () => {
    setDialogError(null);
    setFieldErrors({});
  };

  const openAddPool = () => {
    resetDialogFeedback();
    const code = nextPoolCode(pools);
    setPoolForm({ code, name: `POOL ${code}` });
  };

  const openEditPool = (pool: PoolRow) => {
    resetDialogFeedback();
    setPoolForm({
      id: pool.id,
      code: pool.code,
      name: pool.name,
    });
  };

  const openAddTeam = (pool?: PoolRow) => {
    resetDialogFeedback();
    setTeamForm({
      displayName: '',
      player1: '',
      player2: '',
      poolId: pool?.id ?? (activeFilter !== FILTER_ALL ? activeFilter : ''),
      slot: '',
    });
  };

  const openEditTeam = (team: TeamRow) => {
    resetDialogFeedback();
    const lines = resolveTeamDisplayLines(team);
    const hasPlayerNames =
      team.player_1_name.trim().length > 0 || team.player_2_name.trim().length > 0;
    const initialNickname =
      lines.secondaryPlayers === null && hasPlayerNames ? '' : team.display_name;

    setTeamForm({
      id: team.id,
      displayName: initialNickname,
      player1: team.player_1_name,
      player2: team.player_2_name,
      poolId: team.pool_id ?? '',
      slot: team.slot_number === null ? '' : String(team.slot_number),
    });
  };

  const openManual = (team: TeamRow) => {
    resetDialogFeedback();
    setConfirmClearManual(false);
    setManualTeam(team);
    setManualForm({
      wins: toDraft(team.manual_wins),
      losses: toDraft(team.manual_losses),
      gameDiff: toDraft(team.manual_game_diff),
      rank: toDraft(team.manual_rank),
      note: team.override_note ?? '',
    });
  };

  const openDelete = (kind: DeleteTarget['kind'], id: string, name: string) => {
    setDeleteTarget({ kind, id, name, needsForce: false, warning: null });
  };

  const handleSavePool = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!poolForm) {
      return;
    }
    resetDialogFeedback();

    startSave(async () => {
      const result = await upsertPoolAction({
        id: poolForm.id,
        tournament_id: tournamentId,
        code: poolForm.code,
        name: poolForm.name,
      });

      if (!result.ok) {
        setDialogError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        notify({ tone: 'error', message: result.error });
        return;
      }

      setPools((current) => {
        const exists = current.some((pool) => pool.id === result.data.id);
        const nextPools = exists
          ? current.map((pool) => (pool.id === result.data.id ? result.data : pool))
          : [...current, result.data];
        return [...nextPools]
          .sort(comparePoolsByCode)
          .map((pool, idx) => ({ ...pool, sort_order: idx + 1 }));
      });
      setPoolForm(null);
      setBanner({ type: 'success', message: copy.admin.pools.poolSaved });
      notify({ tone: 'success', message: copy.admin.pools.poolSaved });
      router.refresh();
    });
  };

  const handleSaveTeam = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!teamForm) {
      return;
    }
    resetDialogFeedback();

    startSave(async () => {
      const result = await upsertTeamAction({
        id: teamForm.id,
        tournament_id: tournamentId,
        pool_id: teamForm.poolId || null,
        display_name: teamForm.displayName,
        player_1_name: teamForm.player1,
        player_2_name: teamForm.player2,
        slot_number: teamForm.poolId && teamForm.slot ? Number(teamForm.slot) : null,
      });

      if (!result.ok) {
        setDialogError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        notify({ tone: 'error', message: result.error });
        return;
      }

      const { scheduleSyncedCount, ...savedTeam } = result.data;
      setTeams((current) => {
        const exists = current.some((team) => team.id === savedTeam.id);
        return exists
          ? current.map((team) => (team.id === savedTeam.id ? savedTeam : team))
          : [...current, savedTeam];
      });
      setTeamForm(null);
      const savedMessage =
        scheduleSyncedCount > 0
          ? formatMessage(copy.admin.pools.teamSavedAndSynced, { count: scheduleSyncedCount })
          : copy.admin.pools.teamSaved;
      setBanner({ type: 'success', message: savedMessage });
      notify({ tone: 'success', message: savedMessage });
      router.refresh();
    });
  };

  const submitManualStandings = (clear: boolean) => {
    if (!manualTeam || !manualForm) {
      return;
    }
    resetDialogFeedback();

    let payload: {
      manual_wins: number | null;
      manual_losses: number | null;
      manual_game_diff: number | null;
      manual_rank: number | null;
      override_note: string | null;
    } = {
      manual_wins: null,
      manual_losses: null,
      manual_game_diff: null,
      manual_rank: null,
      override_note: null,
    };

    if (!clear) {
      const wins = parseOptionalInt(manualForm.wins, { min: 0 });
      const losses = parseOptionalInt(manualForm.losses, { min: 0 });
      const gameDiff = parseOptionalInt(manualForm.gameDiff, {});
      const rank = parseOptionalInt(manualForm.rank, { min: 1 });

      const errors: Record<string, string> = {};
      if (!wins.ok) {
        errors.manual_wins = copy.validation.nonNegativeInteger;
      }
      if (!losses.ok) {
        errors.manual_losses = copy.validation.nonNegativeInteger;
      }
      if (!gameDiff.ok) {
        errors.manual_game_diff = copy.validation.invalidScore;
      }
      if (!rank.ok) {
        errors.manual_rank = copy.validation.positiveInteger;
      }
      if (!wins.ok || !losses.ok || !gameDiff.ok || !rank.ok) {
        setFieldErrors(errors);
        return;
      }

      payload = {
        manual_wins: wins.value,
        manual_losses: losses.value,
        manual_game_diff: gameDiff.value,
        manual_rank: rank.value,
        override_note: manualForm.note.trim() ? manualForm.note.trim() : null,
      };
    }

    const targetId = manualTeam.id;
    startSave(async () => {
      const result = await updateTeamManualStandingsAction({ id: targetId, ...payload });

      if (!result.ok) {
        setConfirmClearManual(false);
        setDialogError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        notify({ tone: 'error', message: result.error });
        return;
      }

      setTeams((current) =>
        current.map((team) => (team.id === result.data.id ? result.data : team)),
      );
      setConfirmClearManual(false);
      setManualTeam(null);
      setManualForm(null);
      const message = clear ? copy.admin.pools.manualCleared : copy.admin.pools.manualSaved;
      setBanner({
        type: 'success',
        message,
      });
      notify({ tone: 'success', message });
      router.refresh();
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) {
      return;
    }
    const target = deleteTarget;

    startDelete(async () => {
      if (target.kind === 'pool_matches') {
        const result = await deletePoolMatchesAction({
          tournamentId,
          poolId: target.id,
          force: target.needsForce,
        });

        if (!result.ok) {
          if (result.requiresConfirmation) {
            setDeleteTarget({ ...target, needsForce: true, warning: result.error });
            notify({ tone: 'warning', message: result.error });
            return;
          }
          setDeleteTarget(null);
          setBanner({ type: 'error', message: result.error });
          notify({ tone: 'error', message: result.error });
          return;
        }

        setMatches((current) =>
          current.filter((match) => !(match.stage === 'group' && match.pool_id === target.id)),
        );
        setDeleteTarget(null);
        const message = formatMessage(copy.admin.pools.poolMatchesDeleted, {
          count: result.data.deletedCount,
        });
        setBanner({ type: 'success', message });
        notify({ tone: 'success', message });
        router.refresh();
        return;
      }

      const result =
        target.kind === 'pool'
          ? await deletePoolAction({ poolId: target.id, force: target.needsForce })
          : await deleteTeamAction({ teamId: target.id, force: target.needsForce });

      if (!result.ok) {
        if (result.requiresConfirmation) {
          setDeleteTarget({ ...target, needsForce: true, warning: result.error });
          notify({ tone: 'warning', message: result.error });
          return;
        }
        setDeleteTarget(null);
        setBanner({ type: 'error', message: result.error });
        notify({ tone: 'error', message: result.error });
        return;
      }

      if (target.kind === 'pool') {
        setPools((current) =>
          current
            .filter((pool) => pool.id !== target.id)
            .sort(comparePoolsByCode)
            .map((pool, idx) => ({ ...pool, sort_order: idx + 1 })),
        );
        setMatches((current) => current.filter((match) => match.pool_id !== target.id));
        setTeams((current) =>
          current.map((team) => (team.pool_id === target.id ? { ...team, pool_id: null } : team)),
        );
      } else {
        setTeams((current) => current.filter((team) => team.id !== target.id));
      }

      setDeleteTarget(null);
      const message =
        target.kind === 'pool' ? copy.admin.pools.poolDeleted : copy.admin.pools.teamDeleted;
      setBanner({ type: 'success', message });
      notify({ tone: 'success', message });
      router.refresh();
    });
  };

  const handleGenerateFixtures = (pool: PoolRow) => {
    setBanner(null);
    setGeneratingPoolId(pool.id);

    startGenerate(async () => {
      const result = await generatePoolRoundRobinAction({ tournamentId, poolId: pool.id });
      setGeneratingPoolId(null);

      if (!result.ok) {
        setBanner({ type: 'error', message: result.error });
        notify({ tone: 'error', message: result.error });
        return;
      }

      const { insertedCount, totalCount } = result.data;
      const message =
        insertedCount > 0
          ? formatMessage(copy.admin.pools.fixturesGenerated, {
              inserted: insertedCount,
              total: totalCount,
            })
          : formatMessage(copy.admin.pools.fixturesAlreadyComplete, { total: totalCount });

      setBanner({ type: 'success', message });
      notify({ tone: 'success', message });
      router.refresh();
    });
  };

  const manualStanding = manualTeam
    ? standingsByPoolId
        .get(manualTeam.pool_id ?? '')
        ?.standings.find((entry) => entry.teamId === manualTeam.id)
    : undefined;

  const deleteMessage = deleteTarget
    ? (deleteTarget.warning ??
      (deleteTarget.kind === 'pool'
        ? copy.admin.pools.deletePoolSimpleMessage
        : deleteTarget.kind === 'pool_matches'
          ? copy.admin.pools.deleteMatchesSimpleMessage
          : copy.admin.pools.deleteTeamSimpleMessage))
    : '';

  const deleteTitle =
    deleteTarget?.kind === 'pool'
      ? copy.admin.pools.deletePoolConfirmTitle
      : deleteTarget?.kind === 'pool_matches'
        ? copy.admin.pools.deleteMatchesConfirmTitle
        : copy.admin.pools.deleteTeamConfirmTitle;

  const deleteConfirmLabel = isDeleting
    ? copy.admin.pools.deletingButton
    : deleteTarget?.kind === 'pool_matches'
      ? deleteTarget.needsForce
        ? copy.admin.pools.forceDeleteMatchesButton
        : copy.admin.pools.confirmDeleteMatchesButton
      : deleteTarget?.needsForce
        ? copy.admin.pools.forceDeleteButton
        : copy.admin.pools.confirmDeleteButton;

  return (
    <section aria-labelledby={`${baseId}-heading`} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 id={`${baseId}-heading`} className="text-lg font-bold tracking-tight text-ink">
            {copy.admin.pools.heading}
          </h2>
          <p className="text-xs text-ink-muted">{copy.admin.pools.subheading}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openAddPool} className={ADMIN_PRIMARY_BUTTON_CLASS}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>{copy.admin.pools.addPool}</span>
          </button>
          <button
            type="button"
            onClick={() => openAddTeam()}
            className={ADMIN_SECONDARY_BUTTON_CLASS}
          >
            <UserPlus aria-hidden="true" className="h-4 w-4" />
            <span>{copy.admin.pools.addTeam}</span>
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label={copy.admin.pools.filterAriaLabel}
        className="flex flex-wrap gap-2"
      >
        {[
          { key: FILTER_ALL, label: copy.admin.pools.filterAll },
          ...sortedPools.map((pool) => ({ key: pool.id, label: pool.name })),
        ].map((tab) => {
          const isActive = tab.key === activeFilter;
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => setFilter(tab.key)}
              className={`inline-flex min-h-[44px] items-center rounded border px-4 text-xs font-bold transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-court-blue ${
                isActive
                  ? 'border-court-navy bg-court-navy text-optic-lime'
                  : 'border-border bg-surface-elevated text-ink-muted hover:border-court-navy/40 hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <InlineFeedback feedback={banner} />

      {sortedPools.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-surface-elevated p-6 text-center text-sm text-ink-muted">
          {copy.admin.pools.emptyPools}
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {visiblePools.map((pool) => {
            const entry = standingsByPoolId.get(pool.id);
            return (
              <PoolCard
                key={pool.id}
                pool={pool}
                teams={teams.filter((team) => team.pool_id === pool.id)}
                standings={entry?.standings ?? []}
                matches={matches.filter(
                  (match) => match.stage === 'group' && match.pool_id === pool.id,
                )}
                isGenerating={isGenerating && generatingPoolId === pool.id}
                onEditPool={openEditPool}
                onDeletePool={(target) => openDelete('pool', target.id, target.name)}
                onAddTeam={openAddTeam}
                onEditTeam={openEditTeam}
                onManualTeam={openManual}
                onDeleteTeam={(target) =>
                  openDelete('team', target.id, resolveTeamDisplayLines(target).primaryName)
                }
                onGenerateFixtures={handleGenerateFixtures}
                onDeletePoolMatches={(target) => openDelete('pool_matches', target.id, target.name)}
                onOpenPoolScores={(target) => onOpenPoolScores?.(target.id)}
              />
            );
          })}
        </div>
      )}

      {activeFilter === FILTER_ALL && unassignedTeams.length > 0 ? (
        <section className="space-y-2 rounded-md border border-border bg-surface-elevated p-4">
          <h3 className="text-sm font-bold text-ink">{copy.admin.pools.unassignedHeading}</h3>
          <ul className="space-y-2">
            {unassignedTeams.map((team) => {
              const lines = resolveTeamDisplayLines(team);
              return (
                <li
                  key={team.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-subtle bg-surface-subtle px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-ink">
                      {lines.primaryName}
                    </div>
                    {lines.secondaryPlayers ? (
                      <div className="truncate text-[11px] text-ink-muted">
                        {lines.secondaryPlayers}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditTeam(team)}
                      className={ADMIN_SECONDARY_BUTTON_CLASS}
                    >
                      {copy.common.edit}
                    </button>
                    <button
                      type="button"
                      onClick={() => openDelete('team', team.id, lines.primaryName)}
                      className="inline-flex min-h-[44px] items-center rounded border border-red-200 bg-red-50 px-4 text-xs font-semibold text-danger hover:bg-red-100"
                    >
                      {copy.common.delete}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <AdminDialog
        open={poolForm !== null}
        onClose={() => setPoolForm(null)}
        busy={isSaving}
        title={
          poolForm?.id ? copy.admin.pools.poolModalEditTitle : copy.admin.pools.poolModalAddTitle
        }
        onSubmit={handleSavePool}
        footer={
          <>
            <button
              type="button"
              onClick={() => setPoolForm(null)}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              {copy.common.cancel}
            </button>
            <button type="submit" disabled={isSaving} className={ADMIN_PRIMARY_BUTTON_CLASS}>
              {isSaving ? copy.admin.pools.savingButton : copy.common.save}
            </button>
          </>
        }
      >
        {poolForm ? (
          <>
            {dialogError ? (
              <div
                role="alert"
                className="rounded border border-red-200 border-l-4 border-l-danger bg-red-50 px-3 py-2 text-xs font-medium text-danger"
              >
                {dialogError}
              </div>
            ) : null}
            <div className="space-y-1">
              <FieldLabel htmlFor={`${baseId}-pool-code`} hint={copy.admin.pools.poolCodeHint}>
                {copy.admin.pools.poolCodeLabel}
              </FieldLabel>
              <input
                id={`${baseId}-pool-code`}
                type="text"
                maxLength={4}
                value={poolForm.code}
                onChange={(event) =>
                  setPoolForm({ ...poolForm, code: event.target.value.toUpperCase() })
                }
                aria-invalid={Boolean(fieldErrors.code)}
                className={ADMIN_INPUT_CLASS}
              />
              <FieldError message={fieldErrors.code} />
            </div>
            <div className="space-y-1">
              <FieldLabel htmlFor={`${baseId}-pool-name`}>
                {copy.admin.pools.poolNameLabel}
              </FieldLabel>
              <input
                id={`${baseId}-pool-name`}
                type="text"
                value={poolForm.name}
                onChange={(event) => setPoolForm({ ...poolForm, name: event.target.value })}
                aria-invalid={Boolean(fieldErrors.name)}
                className={ADMIN_INPUT_CLASS}
              />
              <FieldError message={fieldErrors.name} />
            </div>
            <p className="rounded border border-border-subtle bg-surface-subtle px-3 py-2 text-[11px] leading-relaxed text-ink-muted">
              {copy.admin.pools.poolAutoOrderNote}
            </p>
          </>
        ) : null}
      </AdminDialog>

      <AdminDialog
        open={teamForm !== null}
        onClose={() => setTeamForm(null)}
        busy={isSaving}
        title={
          teamForm?.id ? copy.admin.pools.teamModalEditTitle : copy.admin.pools.teamModalAddTitle
        }
        onSubmit={handleSaveTeam}
        footer={
          <>
            <button
              type="button"
              onClick={() => setTeamForm(null)}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              {copy.common.cancel}
            </button>
            <button type="submit" disabled={isSaving} className={ADMIN_PRIMARY_BUTTON_CLASS}>
              {isSaving ? copy.admin.pools.savingButton : copy.common.save}
            </button>
          </>
        }
      >
        {teamForm ? (
          <>
            {dialogError ? (
              <div
                role="alert"
                className="rounded border border-red-200 border-l-4 border-l-danger bg-red-50 px-3 py-2 text-xs font-medium text-danger"
              >
                {dialogError}
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <FieldLabel htmlFor={`${baseId}-team-p1`}>
                  {copy.admin.pools.player1Label}
                </FieldLabel>
                <input
                  id={`${baseId}-team-p1`}
                  type="text"
                  value={teamForm.player1}
                  onChange={(event) => setTeamForm({ ...teamForm, player1: event.target.value })}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <div className="space-y-1">
                <FieldLabel htmlFor={`${baseId}-team-p2`}>
                  {copy.admin.pools.player2Label}
                </FieldLabel>
                <input
                  id={`${baseId}-team-p2`}
                  type="text"
                  value={teamForm.player2}
                  onChange={(event) => setTeamForm({ ...teamForm, player2: event.target.value })}
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            </div>
            <div className="space-y-1">
              <FieldLabel htmlFor={`${baseId}-team-name`} hint={copy.admin.pools.teamNameHint}>
                {copy.admin.pools.teamNameLabel}
              </FieldLabel>
              <input
                id={`${baseId}-team-name`}
                type="text"
                value={teamForm.displayName}
                placeholder={
                  [teamForm.player1.trim(), teamForm.player2.trim()].filter(Boolean).join(' / ') ||
                  copy.admin.pools.teamNamePlaceholderFallback
                }
                onChange={(event) => setTeamForm({ ...teamForm, displayName: event.target.value })}
                aria-invalid={Boolean(fieldErrors.display_name)}
                className={ADMIN_INPUT_CLASS}
              />
              <FieldError message={fieldErrors.display_name} />
            </div>
            <div className="space-y-1">
              <FieldLabel htmlFor={`${baseId}-team-pool`}>
                {copy.admin.pools.poolAssignLabel}
              </FieldLabel>
              <CustomSelect
                id={`${baseId}-team-pool`}
                value={teamForm.poolId}
                options={poolOptions}
                onChange={(next) =>
                  setTeamForm({
                    ...teamForm,
                    poolId: next,
                    slot: next !== teamForm.poolId ? '' : teamForm.slot,
                  })
                }
                ariaInvalid={Boolean(fieldErrors.pool_id)}
              />
              <FieldError message={fieldErrors.pool_id} />
            </div>
            <div className="space-y-1">
              <FieldLabel htmlFor={`${baseId}-team-slot`}>
                {copy.admin.pools.slotFieldLabel}
              </FieldLabel>
              <CustomSelect
                id={`${baseId}-team-slot`}
                value={teamForm.slot}
                options={SLOT_OPTIONS}
                onChange={(next) => setTeamForm({ ...teamForm, slot: next })}
                ariaInvalid={Boolean(fieldErrors.slot_number)}
                disabled={!teamForm.poolId}
              />
              <FieldError message={fieldErrors.slot_number} />
            </div>
          </>
        ) : null}
      </AdminDialog>

      <AdminDialog
        open={manualTeam !== null && manualForm !== null && !confirmClearManual}
        onClose={() => {
          setConfirmClearManual(false);
          setManualTeam(null);
          setManualForm(null);
        }}
        busy={isSaving}
        title={copy.admin.pools.manualOverrideHeading}
        onSubmit={(event) => {
          event.preventDefault();
          submitManualStandings(false);
        }}
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmClearManual(true)}
              disabled={isSaving}
              className={`${ADMIN_SECONDARY_BUTTON_CLASS} mr-auto`}
            >
              {copy.admin.pools.clearManualOverride}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmClearManual(false);
                setManualTeam(null);
                setManualForm(null);
              }}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              {copy.common.cancel}
            </button>
            <button type="submit" disabled={isSaving} className={ADMIN_PRIMARY_BUTTON_CLASS}>
              {isSaving ? copy.admin.pools.savingButton : copy.admin.pools.saveManual}
            </button>
          </>
        }
      >
        {manualTeam && manualForm ? (
          <>
            <div className="rounded border border-border-subtle bg-surface-subtle px-3 py-2">
              <div className="text-sm font-bold text-ink">
                {resolveTeamDisplayLines(manualTeam).primaryName}
              </div>
              {manualStanding ? (
                <p className="font-scoreboard mt-0.5 text-[11px] text-ink-muted">
                  {formatMessage(copy.admin.pools.manualAutoHint, {
                    wins: manualStanding.wins,
                    losses: manualStanding.losses,
                    percentage: formatGamePercentage(manualStanding.gamePercentage),
                  })}
                </p>
              ) : null}
            </div>
            <p className="text-xs text-ink-muted">{copy.admin.pools.manualDescription}</p>

            {dialogError ? (
              <div
                role="alert"
                className="rounded border border-red-200 border-l-4 border-l-danger bg-red-50 px-3 py-2 text-xs font-medium text-danger"
              >
                {dialogError}
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ['wins', 'manual_wins', copy.admin.pools.manualWinsLabel, false],
                  ['losses', 'manual_losses', copy.admin.pools.manualLossesLabel, false],
                  ['gameDiff', 'manual_game_diff', copy.admin.pools.manualGameDiffLabel, true],
                  ['rank', 'manual_rank', copy.admin.pools.manualRankLabel, false],
                ] as const
              ).map(([stateKey, errorKey, label, allowNegative]) => (
                <div key={stateKey} className="space-y-1">
                  <FieldLabel htmlFor={`${baseId}-manual-${stateKey}`}>{label}</FieldLabel>
                  <input
                    id={`${baseId}-manual-${stateKey}`}
                    type="text"
                    inputMode="numeric"
                    pattern={allowNegative ? '-?[0-9]*' : '[0-9]*'}
                    value={manualForm[stateKey]}
                    onChange={(event) =>
                      setManualForm({
                        ...manualForm,
                        [stateKey]: event.target.value.replace(
                          allowNegative ? /[^\d-]/g : /\D/g,
                          '',
                        ),
                      })
                    }
                    aria-invalid={Boolean(fieldErrors[errorKey])}
                    className={`${ADMIN_INPUT_CLASS} font-scoreboard`}
                  />
                  <FieldError message={fieldErrors[errorKey]} />
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <FieldLabel htmlFor={`${baseId}-manual-note`}>
                {copy.admin.pools.manualNoteLabel}
              </FieldLabel>
              <textarea
                id={`${baseId}-manual-note`}
                rows={2}
                value={manualForm.note}
                onChange={(event) => setManualForm({ ...manualForm, note: event.target.value })}
                className="w-full rounded border border-border bg-surface-elevated px-3 py-2 text-sm text-ink transition-colors duration-150 ease-out hover:border-court-navy/45 focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue"
              />
            </div>
          </>
        ) : null}
      </AdminDialog>

      <AdminDialog
        open={confirmClearManual && manualTeam !== null}
        onClose={() => setConfirmClearManual(false)}
        busy={isSaving}
        tone="warning"
        title={copy.admin.pools.resetManualConfirmTitle}
        footer={
          <>
            <button
              type="button"
              data-autofocus
              onClick={() => setConfirmClearManual(false)}
              disabled={isSaving}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              {copy.common.cancel}
            </button>
            <button
              type="button"
              onClick={() => submitManualStandings(true)}
              disabled={isSaving}
              className={ADMIN_DANGER_BUTTON_CLASS}
            >
              {isSaving ? copy.admin.pools.savingButton : copy.admin.pools.resetManualConfirmButton}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-muted">
          {copy.admin.pools.resetManualConfirmMessage}
        </p>
        {manualTeam ? (
          <div className="rounded border border-border-subtle bg-surface-subtle px-3 py-2 text-sm font-bold text-ink">
            {resolveTeamDisplayLines(manualTeam).primaryName}
          </div>
        ) : null}
      </AdminDialog>

      <AdminDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        busy={isDeleting}
        tone="danger"
        title={deleteTitle}
        footer={
          <>
            <button
              type="button"
              data-autofocus
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
              className={ADMIN_SECONDARY_BUTTON_CLASS}
            >
              {copy.common.cancel}
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className={ADMIN_DANGER_BUTTON_CLASS}
            >
              {deleteConfirmLabel}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-muted">{deleteMessage}</p>
        {deleteTarget ? (
          <div className="rounded border border-border-subtle bg-surface-subtle px-3 py-2 text-sm font-bold text-ink">
            {deleteTarget.name}
          </div>
        ) : null}
      </AdminDialog>
    </section>
  );
}
