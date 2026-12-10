'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState, useTransition, type FormEvent } from 'react';
import { id as copy } from '@/i18n/id';
import {
  deleteRundownItemAction,
  reorderRundownItemAction,
  updateRundownStatusAction,
  upsertRundownItemAction,
} from '@/lib/actions/rundown';
import { formatTimeWib, formatTimeWindowWib } from '@/lib/public-helpers';
import type { RundownItemRow, RundownStatus } from '@/lib/supabase/types';

const STATUS_CHOICES: readonly { value: RundownStatus; label: string }[] = [
  { value: 'pending', label: copy.rundown.status.pending },
  { value: 'ongoing', label: copy.rundown.status.ongoing },
  { value: 'completed', label: copy.rundown.status.completed },
  { value: 'delayed', label: copy.rundown.status.delayed },
];

interface SessionFormState {
  id?: string;
  sortOrder?: number;
  startTime: string;
  endTime: string;
  title: string;
  details: string;
  areaCourt: string;
  pic: string;
  status: RundownStatus;
  notes: string;
}

const EMPTY_FORM_STATE: SessionFormState = {
  startTime: '12:00',
  endTime: '12:30',
  title: '',
  details: '',
  areaCourt: '',
  pic: '',
  status: 'pending',
  notes: '',
};

interface RundownManagerProps {
  tournamentId: string;
  initialItems: RundownItemRow[];
}

export function RundownManager({ tournamentId, initialItems }: RundownManagerProps) {
  const router = useRouter();
  const baseId = useId();
  const [isMutating, startMutation] = useTransition();
  const [isModalSaving, startModalSave] = useTransition();
  const [isDeleting, startDelete] = useTransition();

  const [items, setItems] = useState<RundownItemRow[]>(initialItems);
  const [autoCompleteOngoing, setAutoCompleteOngoing] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const sessionDialogRef = useRef<HTMLDialogElement | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);

  const [formState, setFormState] = useState<SessionFormState>(EMPTY_FORM_STATE);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalFieldErrors, setModalFieldErrors] = useState<Record<string, string>>({});
  const [itemToDelete, setItemToDelete] = useState<RundownItemRow | null>(null);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  const orderedItems = useMemo(
    () => [...items].sort((a, b) => a.sort_order - b.sort_order),
    [items],
  );

  const openAddModal = () => {
    const lastItem = orderedItems[orderedItems.length - 1];
    setFormState({
      ...EMPTY_FORM_STATE,
      startTime: lastItem ? formatTimeWib(lastItem.end_time) : '12:00',
      endTime: lastItem ? formatTimeWib(lastItem.end_time) : '12:30',
    });
    setModalError(null);
    setModalFieldErrors({});
    sessionDialogRef.current?.showModal();
  };

  const openEditModal = (item: RundownItemRow) => {
    setFormState({
      id: item.id,
      sortOrder: item.sort_order,
      startTime: formatTimeWib(item.start_time),
      endTime: formatTimeWib(item.end_time),
      title: item.title,
      details: item.details,
      areaCourt: item.area_court,
      pic: item.pic,
      status: item.status,
      notes: item.notes ?? '',
    });
    setModalError(null);
    setModalFieldErrors({});
    sessionDialogRef.current?.showModal();
  };

  const closeSessionModal = () => {
    sessionDialogRef.current?.close();
  };

  const openDeleteModal = (item: RundownItemRow) => {
    setItemToDelete(item);
    deleteDialogRef.current?.showModal();
  };

  const closeDeleteModal = () => {
    deleteDialogRef.current?.close();
    setItemToDelete(null);
  };

  const handleQuickStatus = (target: RundownItemRow, nextStatus: RundownStatus) => {
    if (target.status === nextStatus) {
      return;
    }

    const previousSnapshot = items;
    setBanner(null);

    setItems((current) =>
      current.map((item) => {
        if (item.id === target.id) {
          return { ...item, status: nextStatus };
        }
        if (nextStatus === 'ongoing' && autoCompleteOngoing && item.status === 'ongoing') {
          return { ...item, status: 'completed' };
        }
        return item;
      }),
    );

    startMutation(async () => {
      const result = await updateRundownStatusAction({
        id: target.id,
        status: nextStatus,
        markOtherOngoingCompleted: autoCompleteOngoing,
      });

      if (!result.ok) {
        setItems(previousSnapshot);
        setBanner({ type: 'error', message: result.error || copy.errors.networkRollback });
        return;
      }

      setBanner({ type: 'success', message: copy.admin.rundown.statusUpdatedSuccess });
      router.refresh();
    });
  };

  const handleReorder = (target: RundownItemRow, direction: 'up' | 'down') => {
    const index = orderedItems.findIndex((item) => item.id === target.id);
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    const neighbor = orderedItems[swapIndex];

    if (index === -1 || !neighbor) {
      return;
    }

    const previousSnapshot = items;
    setBanner(null);

    const nextTargetOrder =
      target.sort_order !== neighbor.sort_order ? neighbor.sort_order : swapIndex + 1;
    const nextNeighborOrder =
      target.sort_order !== neighbor.sort_order ? target.sort_order : index + 1;

    setItems((current) =>
      current.map((item) => {
        if (item.id === target.id) {
          return { ...item, sort_order: nextTargetOrder };
        }
        if (item.id === neighbor.id) {
          return { ...item, sort_order: nextNeighborOrder };
        }
        return item;
      }),
    );

    startMutation(async () => {
      const result = await reorderRundownItemAction({
        id: target.id,
        direction,
      });

      if (!result.ok) {
        setItems(previousSnapshot);
        setBanner({ type: 'error', message: result.error || copy.errors.networkRollback });
        return;
      }

      setBanner({ type: 'success', message: copy.admin.rundown.reorderSuccess });
      router.refresh();
    });
  };

  const handleSaveSession = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setModalError(null);
    setModalFieldErrors({});

    startModalSave(async () => {
      const result = await upsertRundownItemAction({
        id: formState.id,
        tournament_id: tournamentId,
        sort_order: formState.sortOrder,
        start_time: formState.startTime,
        end_time: formState.endTime,
        title: formState.title,
        details: formState.details,
        area_court: formState.areaCourt,
        pic: formState.pic,
        status: formState.status,
        notes: formState.notes.trim() ? formState.notes : null,
      });

      if (!result.ok) {
        setModalError(result.error);
        setModalFieldErrors(result.fieldErrors ?? {});
        return;
      }

      setItems((current) => {
        const exists = current.some((item) => item.id === result.data.id);
        if (exists) {
          return current.map((item) => (item.id === result.data.id ? result.data : item));
        }
        return [...current, result.data];
      });

      closeSessionModal();
      setBanner({ type: 'success', message: copy.admin.rundown.sessionSavedSuccess });
      router.refresh();
    });
  };

  const handleConfirmDelete = () => {
    if (!itemToDelete) {
      return;
    }

    const targetId = itemToDelete.id;
    const previousSnapshot = items;

    startDelete(async () => {
      const result = await deleteRundownItemAction({ id: targetId });
      if (!result.ok) {
        setItems(previousSnapshot);
        closeDeleteModal();
        setBanner({ type: 'error', message: result.error });
        return;
      }

      setItems((current) => current.filter((item) => item.id !== targetId));
      closeDeleteModal();
      setBanner({ type: 'success', message: copy.admin.rundown.deleteSuccess });
      router.refresh();
    });
  };

  const getQuickStatusButtonClass = (currentStatus: RundownStatus, buttonStatus: RundownStatus) => {
    const isActive = currentStatus === buttonStatus;
    if (!isActive) {
      return 'border border-border bg-surface-elevated text-ink-muted hover:border-court-navy/40 hover:text-ink';
    }

    switch (buttonStatus) {
      case 'ongoing':
        return 'border border-court-navy bg-optic-lime font-bold text-court-navy';
      case 'completed':
        return 'border border-emerald-300 bg-emerald-50 font-bold text-success';
      case 'delayed':
        return 'border border-amber-300 bg-amber-50 font-bold text-warning';
      case 'pending':
      default:
        return 'border border-court-navy bg-court-navy font-bold text-white';
    }
  };

  return (
    <section aria-labelledby={`${baseId}-heading`} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id={`${baseId}-heading`} className="text-lg font-bold tracking-tight text-ink">
            {copy.admin.rundown.heading}
          </h2>
          <p className="mt-1 text-xs text-ink-muted">{copy.admin.rundown.subheading}</p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded bg-court-navy px-4 py-2 text-xs font-bold text-white transition-colors duration-150 ease-out hover:bg-court-navy-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
        >
          {copy.admin.rundown.addButton}
        </button>
      </div>

      <div className="flex min-h-[44px] items-center gap-3 rounded-md border border-border bg-surface-elevated px-4 py-2.5">
        <input
          id={`${baseId}-auto-complete`}
          type="checkbox"
          checked={autoCompleteOngoing}
          onChange={(e) => setAutoCompleteOngoing(e.target.checked)}
          className="h-4 w-4 rounded border-border accent-court-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
        />
        <label
          htmlFor={`${baseId}-auto-complete`}
          className="cursor-pointer text-xs font-medium text-ink"
        >
          {copy.admin.rundown.autoCompleteOngoingLabel}
        </label>
      </div>

      {banner ? (
        <div
          role={banner.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-md border border-l-4 px-4 py-3 text-xs font-semibold ${
            banner.type === 'success'
              ? 'border-emerald-200 border-l-success bg-emerald-50 text-success'
              : 'border-red-200 border-l-danger bg-red-50 text-danger'
          }`}
        >
          {banner.message}
        </div>
      ) : null}

      {orderedItems.length === 0 ? (
        <div className="rounded-md border border-border bg-surface-elevated p-6 text-sm text-ink-muted">
          {copy.rundown.empty}
        </div>
      ) : (
        <>
          {/* Mobile (< md): Court-side cards with min-h-[44px] touch controls */}
          <ol className="space-y-3 md:hidden">
            {orderedItems.map((item, idx) => {
              const isOngoing = item.status === 'ongoing';
              const isFirst = idx === 0;
              const isLast = idx === orderedItems.length - 1;

              return (
                <li
                  key={item.id}
                  className={`rounded-md border border-border p-4 ${
                    isOngoing
                      ? 'border-l-4 border-l-court-navy bg-slate-100/80'
                      : 'bg-surface-elevated'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-scoreboard text-sm font-bold text-ink">
                      #{idx + 1} ·{' '}
                      {formatTimeWindowWib(item.start_time, item.end_time, copy.common.wib)}
                    </span>
                    <span className="font-scoreboard text-xs text-ink-muted">
                      {item.duration_minutes} {copy.common.minutesShort}
                    </span>
                  </div>

                  <h3 className="mt-1.5 text-base font-bold text-ink">{item.title}</h3>
                  {item.details ? (
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.details}</p>
                  ) : null}

                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                    {item.area_court ? (
                      <span>
                        <strong className="text-ink">{copy.rundown.columns.area}:</strong>{' '}
                        {item.area_court}
                      </span>
                    ) : null}
                    {item.pic ? (
                      <span>
                        <strong className="text-ink">{copy.rundown.columns.pic}:</strong> {item.pic}
                      </span>
                    ) : null}
                  </div>

                  {/* 1-click quick status buttons */}
                  <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-border-subtle pt-3">
                    {STATUS_CHOICES.map((choice) => (
                      <button
                        key={choice.value}
                        type="button"
                        disabled={isMutating}
                        aria-pressed={item.status === choice.value}
                        onClick={() => handleQuickStatus(item, choice.value)}
                        className={`min-h-[44px] rounded px-2.5 py-2 text-xs transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-court-blue disabled:opacity-60 ${getQuickStatusButtonClass(
                          item.status,
                          choice.value,
                        )}`}
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>

                  {/* Reorder + Edit + Delete bar */}
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      disabled={isFirst || isMutating}
                      aria-label={copy.admin.rundown.moveUpAria}
                      onClick={() => handleReorder(item, 'up')}
                      className="min-h-[44px] rounded border border-border bg-surface-subtle px-2 py-2 text-xs font-semibold text-ink hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ↑ {copy.admin.rundown.moveUp}
                    </button>
                    <button
                      type="button"
                      disabled={isLast || isMutating}
                      aria-label={copy.admin.rundown.moveDownAria}
                      onClick={() => handleReorder(item, 'down')}
                      className="min-h-[44px] rounded border border-border bg-surface-subtle px-2 py-2 text-xs font-semibold text-ink hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ↓ {copy.admin.rundown.moveDown}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="min-h-[44px] rounded border border-border bg-surface-elevated px-2 py-2 text-xs font-semibold text-court-blue hover:bg-surface-subtle"
                    >
                      {copy.admin.rundown.editButton}
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeleteModal(item)}
                      className="min-h-[44px] rounded border border-red-200 bg-red-50 px-2 py-2 text-xs font-semibold text-danger hover:bg-red-100"
                    >
                      {copy.admin.rundown.deleteButton}
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Desktop (>= md): Structured Premier Court scoreboard management table */}
          <div className="hidden overflow-x-auto rounded-md border border-border bg-surface-elevated md:block">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">{copy.admin.rundown.heading}</caption>
              <thead>
                <tr className="bg-court-navy text-xs font-semibold text-slate-100">
                  <th scope="col" className="w-24 px-3 py-3">
                    {copy.admin.rundown.orderColumn}
                  </th>
                  <th scope="col" className="w-44 px-3 py-3">
                    {copy.rundown.columns.time}
                  </th>
                  <th scope="col" className="px-3 py-3">
                    {copy.rundown.columns.session}
                  </th>
                  <th scope="col" className="w-64 px-3 py-3">
                    {copy.admin.rundown.quickStatusLabel}
                  </th>
                  <th scope="col" className="w-36 px-3 py-3 text-right">
                    {copy.admin.rundown.actionsColumn}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {orderedItems.map((item, idx) => {
                  const isOngoing = item.status === 'ongoing';
                  const isFirst = idx === 0;
                  const isLast = idx === orderedItems.length - 1;

                  return (
                    <tr
                      key={item.id}
                      className={`align-top ${
                        isOngoing
                          ? 'bg-slate-100/80'
                          : 'bg-surface-elevated hover:bg-surface-subtle'
                      }`}
                    >
                      <th
                        scope="row"
                        className={`px-3 py-3 font-normal ${
                          isOngoing ? 'border-l-4 border-l-court-navy pl-2' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          <span className="font-scoreboard w-6 text-xs font-bold text-ink">
                            #{idx + 1}
                          </span>
                          <button
                            type="button"
                            disabled={isFirst || isMutating}
                            aria-label={copy.admin.rundown.moveUpAria}
                            onClick={() => handleReorder(item, 'up')}
                            className="inline-flex min-h-[36px] min-w-[32px] items-center justify-center rounded border border-border bg-surface-subtle text-xs font-bold text-ink hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={isLast || isMutating}
                            aria-label={copy.admin.rundown.moveDownAria}
                            onClick={() => handleReorder(item, 'down')}
                            className="inline-flex min-h-[36px] min-w-[32px] items-center justify-center rounded border border-border bg-surface-subtle text-xs font-bold text-ink hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            ↓
                          </button>
                        </div>
                      </th>

                      <td className="px-3 py-3">
                        <div className="font-scoreboard text-xs font-bold text-ink">
                          {formatTimeWindowWib(item.start_time, item.end_time, copy.common.wib)}
                        </div>
                        <div className="font-scoreboard mt-0.5 text-xs text-ink-muted">
                          {item.duration_minutes} {copy.common.minutesShort}
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <div className="font-semibold text-ink">{item.title}</div>
                        {item.details ? (
                          <p className="mt-0.5 text-xs text-ink-muted">{item.details}</p>
                        ) : null}
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-ink-muted">
                          {item.area_court ? <span>{item.area_court}</span> : null}
                          {item.area_court && item.pic ? <span aria-hidden="true">·</span> : null}
                          {item.pic ? <span>{item.pic}</span> : null}
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <div className="grid grid-cols-2 gap-1.5">
                          {STATUS_CHOICES.map((choice) => (
                            <button
                              key={choice.value}
                              type="button"
                              disabled={isMutating}
                              aria-pressed={item.status === choice.value}
                              onClick={() => handleQuickStatus(item, choice.value)}
                              className={`min-h-[36px] rounded px-2 py-1 text-[11px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-court-blue disabled:opacity-60 ${getQuickStatusButtonClass(
                                item.status,
                                choice.value,
                              )}`}
                            >
                              {choice.label}
                            </button>
                          ))}
                        </div>
                      </td>

                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex min-h-[36px] items-center rounded border border-border bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-court-blue hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-court-blue"
                          >
                            {copy.admin.rundown.editButton}
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteModal(item)}
                            className="inline-flex min-h-[36px] items-center rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-danger hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-danger"
                          >
                            {copy.admin.rundown.deleteButton}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Native <dialog> Add / Edit Session Modal */}
      <dialog
        ref={sessionDialogRef}
        aria-labelledby={`${baseId}-session-modal-title`}
        className="m-auto w-full max-w-lg rounded-md border border-border bg-surface-elevated p-0 text-ink shadow-xl"
      >
        <div className="border-t-4 border-t-optic-lime bg-court-navy px-5 py-4 text-white">
          <h1 id={`${baseId}-session-modal-title`} className="text-base font-bold text-white">
            {formState.id ? copy.admin.rundown.modalEditTitle : copy.admin.rundown.modalAddTitle}
          </h1>
        </div>

        <form onSubmit={handleSaveSession} noValidate className="space-y-4 p-5">
          {modalError ? (
            <div
              role="alert"
              className="rounded border border-red-200 border-l-4 border-l-danger bg-red-50 px-3 py-2 text-xs font-medium text-danger"
            >
              {modalError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor={`${baseId}-start-time`}
                className="block text-xs font-semibold text-ink"
              >
                {copy.admin.rundown.startTimeLabel}
              </label>
              <input
                id={`${baseId}-start-time`}
                name="start_time"
                type="time"
                required
                value={formState.startTime}
                onChange={(e) => setFormState((prev) => ({ ...prev, startTime: e.target.value }))}
                aria-invalid={Boolean(modalFieldErrors.start_time)}
                className="font-scoreboard min-h-[44px] w-full rounded border border-border bg-surface-elevated px-3 py-2 text-base text-ink focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue sm:text-sm"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`${baseId}-end-time`}
                className="block text-xs font-semibold text-ink"
              >
                {copy.admin.rundown.endTimeLabel}
              </label>
              <input
                id={`${baseId}-end-time`}
                name="end_time"
                type="time"
                required
                value={formState.endTime}
                onChange={(e) => setFormState((prev) => ({ ...prev, endTime: e.target.value }))}
                aria-invalid={Boolean(modalFieldErrors.end_time)}
                className="font-scoreboard min-h-[44px] w-full rounded border border-border bg-surface-elevated px-3 py-2 text-base text-ink focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue sm:text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor={`${baseId}-session-title`}
              className="block text-xs font-semibold text-ink"
            >
              {copy.admin.rundown.titleLabel}
            </label>
            <input
              id={`${baseId}-session-title`}
              name="title"
              type="text"
              required
              value={formState.title}
              onChange={(e) => setFormState((prev) => ({ ...prev, title: e.target.value }))}
              aria-invalid={Boolean(modalFieldErrors.title)}
              className="min-h-[44px] w-full rounded border border-border bg-surface-elevated px-3 py-2 text-base text-ink focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue sm:text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor={`${baseId}-area`} className="block text-xs font-semibold text-ink">
                {copy.admin.rundown.areaLabel}
              </label>
              <input
                id={`${baseId}-area`}
                name="area_court"
                type="text"
                value={formState.areaCourt}
                onChange={(e) => setFormState((prev) => ({ ...prev, areaCourt: e.target.value }))}
                className="min-h-[44px] w-full rounded border border-border bg-surface-elevated px-3 py-2 text-base text-ink focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue sm:text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor={`${baseId}-pic`} className="block text-xs font-semibold text-ink">
                {copy.admin.rundown.picLabel}
              </label>
              <input
                id={`${baseId}-pic`}
                name="pic"
                type="text"
                value={formState.pic}
                onChange={(e) => setFormState((prev) => ({ ...prev, pic: e.target.value }))}
                className="min-h-[44px] w-full rounded border border-border bg-surface-elevated px-3 py-2 text-base text-ink focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue sm:text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor={`${baseId}-status`} className="block text-xs font-semibold text-ink">
              {copy.admin.rundown.statusLabel}
            </label>
            <select
              id={`${baseId}-status`}
              name="status"
              value={formState.status}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, status: e.target.value as RundownStatus }))
              }
              className="min-h-[44px] w-full rounded border border-border bg-surface-elevated px-3 py-2 text-base text-ink focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue sm:text-sm"
            >
              {STATUS_CHOICES.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor={`${baseId}-details`} className="block text-xs font-semibold text-ink">
              {copy.admin.rundown.detailsLabel}
            </label>
            <textarea
              id={`${baseId}-details`}
              name="details"
              rows={2}
              value={formState.details}
              onChange={(e) => setFormState((prev) => ({ ...prev, details: e.target.value }))}
              className="w-full rounded border border-border bg-surface-elevated px-3 py-2 text-base text-ink focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue sm:text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor={`${baseId}-notes`} className="block text-xs font-semibold text-ink">
              {copy.admin.rundown.notesLabel}
            </label>
            <textarea
              id={`${baseId}-notes`}
              name="notes"
              rows={2}
              value={formState.notes}
              onChange={(e) => setFormState((prev) => ({ ...prev, notes: e.target.value }))}
              className="w-full rounded border border-border bg-surface-elevated px-3 py-2 text-base text-ink focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue sm:text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border-subtle pt-4">
            <button
              type="button"
              onClick={closeSessionModal}
              className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface-elevated px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-court-blue"
            >
              {copy.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isModalSaving}
              className="inline-flex min-h-[44px] items-center rounded bg-court-navy px-4 py-2 text-xs font-bold text-white hover:bg-court-navy-elevated focus-visible:outline-2 focus-visible:outline-court-blue disabled:opacity-60"
            >
              {isModalSaving
                ? copy.admin.rundown.savingSessionButton
                : copy.admin.rundown.saveSessionButton}
            </button>
          </div>
        </form>
      </dialog>

      {/* Native <dialog> Explicit Delete Confirmation Modal */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby={`${baseId}-delete-modal-title`}
        className="m-auto w-full max-w-md rounded-md border border-border bg-surface-elevated p-0 text-ink shadow-xl"
      >
        <div className="border-t-4 border-t-danger bg-court-navy px-5 py-4 text-white">
          <h1 id={`${baseId}-delete-modal-title`} className="text-base font-bold text-white">
            {copy.admin.rundown.deleteConfirmTitle}
          </h1>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-sm leading-relaxed text-ink-muted">
            {copy.admin.rundown.deleteConfirmMessage}
          </p>

          {itemToDelete ? (
            <div className="rounded border border-border-subtle bg-surface-subtle px-3 py-2 text-xs">
              <div className="font-scoreboard font-semibold text-ink">
                {formatTimeWindowWib(
                  itemToDelete.start_time,
                  itemToDelete.end_time,
                  copy.common.wib,
                )}
              </div>
              <div className="mt-0.5 font-bold text-ink">{itemToDelete.title}</div>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 border-t border-border-subtle pt-4">
            <button
              type="button"
              autoFocus
              onClick={closeDeleteModal}
              className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface-elevated px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-court-blue"
            >
              {copy.common.cancel}
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="inline-flex min-h-[44px] items-center rounded bg-danger px-4 py-2 text-xs font-bold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-danger disabled:opacity-60"
            >
              {isDeleting
                ? copy.admin.rundown.deletingButton
                : copy.admin.rundown.confirmDeleteButton}
            </button>
          </div>
        </div>
      </dialog>
    </section>
  );
}
