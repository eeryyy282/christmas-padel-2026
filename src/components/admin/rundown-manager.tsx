'use client';

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Radio,
  Tag,
  Trash2,
  User,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { PadelRacketEmblem } from '@/components/ui/padel-illustrations';
import { RundownPhaseBadge } from '@/components/ui/rundown-phase-badge';
import { TimePicker } from '@/components/ui/time-picker';
import { id as copy } from '@/i18n/id';
import {
  deleteRundownItemAction,
  updateRundownStatusAction,
  upsertRundownItemAction,
} from '@/lib/actions/rundown';
import { useAdminToast } from './admin-toast';
import { computeDurationMinutes, stepMinuteInTimeHm } from '@/lib/date-time-helpers';
import {
  classifyRundownPhase,
  compareRundownItemsChronologically,
  formatTimeWib,
  formatTimeWindowWib,
  resolveEffectiveRundownItems,
} from '@/lib/public-helpers';
import type { RundownItemRow, RundownStatus } from '@/lib/supabase/types';

interface StatusChoiceMeta {
  value: RundownStatus;
  label: string;
  description: string;
  icon: LucideIcon;
  dotClass: string;
  activeCardClass: string;
  activeIconClass: string;
}

const STATUS_CHOICES: readonly StatusChoiceMeta[] = [
  {
    value: 'pending',
    label: copy.rundown.status.pending,
    description: copy.admin.rundown.statusDescriptions.pending,
    icon: Clock,
    dotClass: 'bg-slate-400',
    activeCardClass: 'border-court-navy bg-slate-100 text-ink ring-1 ring-inset ring-court-navy',
    activeIconClass: 'text-court-navy',
  },
  {
    value: 'ongoing',
    label: copy.rundown.status.ongoing,
    description: copy.admin.rundown.statusDescriptions.ongoing,
    icon: Radio,
    dotClass: 'bg-optic-lime',
    activeCardClass: 'border-court-navy bg-court-navy text-white ring-1 ring-inset ring-optic-lime',
    activeIconClass: 'text-optic-lime',
  },
  {
    value: 'completed',
    label: copy.rundown.status.completed,
    description: copy.admin.rundown.statusDescriptions.completed,
    icon: CheckCircle2,
    dotClass: 'bg-emerald-600',
    activeCardClass:
      'border-emerald-600 bg-emerald-50/90 text-ink ring-1 ring-inset ring-emerald-600',
    activeIconClass: 'text-success',
  },
  {
    value: 'delayed',
    label: copy.rundown.status.delayed,
    description: copy.admin.rundown.statusDescriptions.delayed,
    icon: AlertTriangle,
    dotClass: 'bg-amber-500',
    activeCardClass: 'border-amber-600 bg-amber-50/90 text-ink ring-1 ring-inset ring-amber-600',
    activeIconClass: 'text-warning',
  },
];

const UNIFORM_MODAL_INPUT_CLASS =
  'h-11 w-full rounded border border-border bg-surface-elevated px-3 text-sm text-ink transition-colors duration-150 ease-out hover:border-court-navy/45 focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue';

const WIB_ADMIN_TICK_MS = 15_000;

interface SessionFormState {
  id?: string;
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
  eventDate: string;
  initialItems: RundownItemRow[];
}

export function RundownManager({ tournamentId, eventDate, initialItems }: RundownManagerProps) {
  const router = useRouter();
  const baseId = useId();
  const { notify } = useAdminToast();
  const [isMutating, startMutation] = useTransition();
  const [isModalSaving, startModalSave] = useTransition();
  const [isDeleting, startDelete] = useTransition();

  const [items, setItems] = useState<RundownItemRow[]>(initialItems);
  const [autoCompleteOngoing, setAutoCompleteOngoing] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [clockNow, setClockNow] = useState<Date | null>(null);

  const sessionDialogRef = useRef<HTMLDialogElement | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);
  const statusRadioRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [formState, setFormState] = useState<SessionFormState>(EMPTY_FORM_STATE);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalFieldErrors, setModalFieldErrors] = useState<Record<string, string>>({});
  const [itemToDelete, setItemToDelete] = useState<RundownItemRow | null>(null);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  useEffect(() => {
    setClockNow(new Date());
    const timerId = window.setInterval(() => {
      setClockNow(new Date());
    }, WIB_ADMIN_TICK_MS);

    return () => {
      window.clearInterval(timerId);
    };
  }, []);

  const orderedItems = useMemo(() => [...items].sort(compareRundownItemsChronologically), [items]);

  const effectiveById = useMemo(() => {
    const resolved = resolveEffectiveRundownItems(orderedItems, eventDate, clockNow);
    return new Map(resolved.map((entry) => [entry.id, entry]));
  }, [clockNow, eventDate, orderedItems]);

  const previewDurationMinutes = useMemo(
    () => computeDurationMinutes(formState.startTime, formState.endTime),
    [formState.endTime, formState.startTime],
  );

  const detectedPhase = useMemo(() => classifyRundownPhase(formState.title), [formState.title]);

  const openAddModal = () => {
    const lastItem = orderedItems[orderedItems.length - 1];
    const nextStart = lastItem ? formatTimeWib(lastItem.end_time) : '12:00';
    const nextEnd = lastItem ? stepMinuteInTimeHm(nextStart, 30) : '12:30';
    setFormState({
      ...EMPTY_FORM_STATE,
      startTime: nextStart,
      endTime: nextEnd,
    });
    setModalError(null);
    setModalFieldErrors({});
    sessionDialogRef.current?.showModal();
  };

  const openEditModal = (item: RundownItemRow) => {
    setFormState({
      id: item.id,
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
        const message = result.error || copy.errors.networkRollback;
        setBanner({ type: 'error', message });
        notify({ tone: 'error', message });
        return;
      }

      setBanner({ type: 'success', message: copy.admin.rundown.statusUpdatedSuccess });
      notify({ tone: 'success', message: copy.admin.rundown.statusUpdatedSuccess });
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
        notify({ tone: 'error', message: result.error });
        return;
      }

      setItems((current) => {
        const exists = current.some((item) => item.id === result.data.id);
        const nextList = exists
          ? current.map((item) => (item.id === result.data.id ? result.data : item))
          : [...current, result.data];

        return [...nextList]
          .sort(compareRundownItemsChronologically)
          .map((item, idx) => ({ ...item, sort_order: idx + 1 }));
      });

      closeSessionModal();
      setBanner({ type: 'success', message: copy.admin.rundown.sessionSavedSuccess });
      notify({ tone: 'success', message: copy.admin.rundown.sessionSavedSuccess });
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
        notify({ tone: 'error', message: result.error });
        return;
      }

      setItems((current) =>
        current
          .filter((item) => item.id !== targetId)
          .sort(compareRundownItemsChronologically)
          .map((item, idx) => ({ ...item, sort_order: idx + 1 })),
      );
      closeDeleteModal();
      setBanner({ type: 'success', message: copy.admin.rundown.deleteSuccess });
      notify({ tone: 'success', message: copy.admin.rundown.deleteSuccess });
      router.refresh();
    });
  };

  const handleStatusRadioKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const count = STATUS_CHOICES.length;
    let nextIdx: number | null = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIdx = (index + 1) % count;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIdx = (index - 1 + count) % count;
    }

    if (nextIdx !== null) {
      event.preventDefault();
      const nextChoice = STATUS_CHOICES[nextIdx];
      if (nextChoice) {
        setFormState((prev) => ({ ...prev, status: nextChoice.value }));
        statusRadioRefs.current[nextIdx]?.focus();
      }
    }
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
        <div className="space-y-1">
          <h2 id={`${baseId}-heading`} className="text-lg font-bold tracking-tight text-ink">
            {copy.admin.rundown.heading}
          </h2>
          <p className="text-xs text-ink-muted">{copy.admin.rundown.subheading}</p>
          <p className="inline-flex items-center gap-1.5 pt-0.5 text-xs font-medium text-court-blue">
            <Clock aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span>{copy.admin.rundown.autoSortHelperNote}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded bg-court-navy px-4 text-xs font-bold text-white transition-colors duration-150 ease-out hover:bg-court-navy-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          <span>{copy.admin.rundown.addButton}</span>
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
        <div className="flex items-center gap-3 rounded-md border border-border bg-surface-elevated p-6 text-sm text-ink-muted">
          <PadelRacketEmblem variant="light" className="h-9 w-9" />
          <span>{copy.rundown.empty}</span>
        </div>
      ) : (
        <>
          {/* Mobile (< md): Court-side cards with min-h-[44px] touch controls */}
          <ol className="space-y-3 md:hidden">
            {orderedItems.map((item) => {
              const effective = effectiveById.get(item.id);
              const isAutoTimedLive = Boolean(
                item.status === 'pending' &&
                effective?.isAutoTimed &&
                effective.status === 'ongoing',
              );
              const isOngoing = item.status === 'ongoing' || isAutoTimedLive;

              return (
                <li
                  key={item.id}
                  className={`rounded-md border border-border p-4 ${
                    isOngoing
                      ? 'border-l-4 border-l-court-navy bg-slate-100/80'
                      : 'bg-surface-elevated'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-scoreboard text-sm font-semibold text-ink">
                      {formatTimeWindowWib(item.start_time, item.end_time, copy.common.wib)}
                    </span>
                    <span className="text-xs text-ink-muted">
                      <span className="font-scoreboard-inline font-medium">
                        {item.duration_minutes}
                      </span>{' '}
                      {copy.common.minutesShort}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <RundownPhaseBadge phase={classifyRundownPhase(item)} />
                    {isAutoTimedLive ? (
                      <span className="inline-flex h-6 items-center gap-1.5 rounded bg-court-navy px-2.5 text-[11px] font-semibold leading-none text-white">
                        <span
                          aria-hidden="true"
                          className="inline-block h-2 w-2 rounded-full bg-optic-lime"
                        />
                        <span>{copy.admin.rundown.autoTimedLiveBadge}</span>
                      </span>
                    ) : null}
                  </div>

                  <h3 className="mt-1.5 font-heading text-[15px] font-semibold leading-snug text-ink">
                    {item.title}
                  </h3>
                  {item.details ? (
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.details}</p>
                  ) : null}

                  {item.area_court || item.pic ? (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                      {item.area_court ? (
                        <span className="inline-flex items-center gap-1 font-medium text-ink">
                          <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                          <span>{item.area_court}</span>
                        </span>
                      ) : null}
                      {item.pic ? (
                        <span className="inline-flex items-center gap-1">
                          <User aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                          <span>{item.pic}</span>
                        </span>
                      ) : null}
                    </div>
                  ) : null}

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

                  {/* Edit + Delete bar */}
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-court-blue hover:bg-surface-subtle"
                    >
                      <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{copy.admin.rundown.editButton}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeleteModal(item)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-danger hover:bg-red-100"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{copy.admin.rundown.deleteButton}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Desktop (>= md): Structured Premier Court scoreboard management table (chronological) */}
          <div className="hidden overflow-x-auto rounded-md border border-border bg-surface-elevated md:block">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">{copy.admin.rundown.heading}</caption>
              <thead>
                <tr className="bg-court-navy text-xs font-semibold text-slate-100">
                  <th scope="col" className="w-52 px-4 py-3">
                    {copy.rundown.columns.time}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {copy.rundown.columns.session}
                  </th>
                  <th scope="col" className="w-64 px-4 py-3">
                    {copy.admin.rundown.quickStatusLabel}
                  </th>
                  <th scope="col" className="w-40 px-4 py-3 text-right">
                    {copy.admin.rundown.actionsColumn}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {orderedItems.map((item) => {
                  const effective = effectiveById.get(item.id);
                  const isAutoTimedLive = Boolean(
                    item.status === 'pending' &&
                    effective?.isAutoTimed &&
                    effective.status === 'ongoing',
                  );
                  const isOngoing = item.status === 'ongoing' || isAutoTimedLive;

                  return (
                    <tr
                      key={item.id}
                      className={`align-top transition-colors duration-150 ${
                        isOngoing
                          ? 'bg-slate-100/80'
                          : 'bg-surface-elevated hover:bg-surface-subtle'
                      }`}
                    >
                      <th
                        scope="row"
                        className={`px-4 py-3.5 font-normal ${
                          isOngoing ? 'border-l-4 border-l-court-navy pl-3' : ''
                        }`}
                      >
                        <div className="font-scoreboard text-sm font-semibold text-ink">
                          {formatTimeWindowWib(item.start_time, item.end_time, copy.common.wib)}
                        </div>
                        <div className="mt-0.5 text-xs text-ink-muted">
                          <span className="font-scoreboard-inline font-medium">
                            {item.duration_minutes}
                          </span>{' '}
                          {copy.common.minutesShort}
                        </div>
                        {isAutoTimedLive ? (
                          <div className="mt-1.5">
                            <span className="inline-flex h-6 items-center gap-1.5 rounded bg-court-navy px-2.5 text-[11px] font-semibold leading-none text-white">
                              <span
                                aria-hidden="true"
                                className="inline-block h-2 w-2 rounded-full bg-optic-lime"
                              />
                              <span>{copy.admin.rundown.autoTimedLiveBadge}</span>
                            </span>
                          </div>
                        ) : null}
                      </th>

                      <td className="px-4 py-3.5">
                        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                          <RundownPhaseBadge phase={classifyRundownPhase(item)} />
                        </div>
                        <div className="font-heading text-[15px] font-semibold leading-snug text-ink">
                          {item.title}
                        </div>
                        {item.details ? (
                          <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                            {item.details}
                          </p>
                        ) : null}
                        {item.area_court || item.pic ? (
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                            {item.area_court ? (
                              <span className="inline-flex items-center gap-1 font-medium text-ink">
                                <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                                <span>{item.area_court}</span>
                              </span>
                            ) : null}
                            {item.pic ? (
                              <span className="inline-flex items-center gap-1">
                                <User aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                                <span>{item.pic}</span>
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </td>

                      <td className="px-4 py-3.5">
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

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded border border-border bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-court-blue hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-court-blue"
                          >
                            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>{copy.admin.rundown.editButton}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteModal(item)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-danger hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-danger"
                          >
                            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>{copy.admin.rundown.deleteButton}</span>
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

      {/* Mobile-Safe Native <dialog> Add / Edit Session Modal (Pinned Header + Scrollable Body + Pinned Footer) */}
      <dialog
        ref={sessionDialogRef}
        aria-labelledby={`${baseId}-session-modal-title`}
        className="m-auto max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-lg overflow-visible bg-transparent p-0 text-ink"
      >
        <form
          onSubmit={handleSaveSession}
          noValidate
          className="flex max-h-[90dvh] flex-col overflow-hidden rounded-lg border border-border bg-surface-elevated shadow-xl"
        >
          {/* Pinned Dark Navy Header */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-t-4 border-t-optic-lime bg-court-navy px-5 py-3.5 text-white">
            <h1 id={`${baseId}-session-modal-title`} className="text-base font-bold text-white">
              {formState.id ? copy.admin.rundown.modalEditTitle : copy.admin.rundown.modalAddTitle}
            </h1>
            <button
              type="button"
              onClick={closeSessionModal}
              aria-label={copy.common.close}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-white/15 bg-court-navy-elevated text-slate-200 transition-colors hover:border-optic-lime hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-optic-lime"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          {/* Independently Scrollable Form Body */}
          <div
            data-dialog-scroll-body="true"
            className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4"
          >
            {modalError ? (
              <div
                role="alert"
                className="rounded border border-red-200 border-l-4 border-l-danger bg-red-50 px-3 py-2 text-xs font-medium text-danger"
              >
                {modalError}
              </div>
            ) : null}

            <div className="space-y-2">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor={`${baseId}-start-time`}
                    className="block text-xs font-semibold text-ink"
                  >
                    {copy.admin.rundown.startTimeLabel}
                  </label>
                  <TimePicker
                    id={`${baseId}-start-time`}
                    name="start_time"
                    value={formState.startTime}
                    onChange={(nextStart) =>
                      setFormState((prev) => ({ ...prev, startTime: nextStart }))
                    }
                    ariaInvalid={Boolean(modalFieldErrors.start_time)}
                    align="left"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor={`${baseId}-end-time`}
                    className="block text-xs font-semibold text-ink"
                  >
                    {copy.admin.rundown.endTimeLabel}
                  </label>
                  <TimePicker
                    id={`${baseId}-end-time`}
                    name="end_time"
                    value={formState.endTime}
                    onChange={(nextEnd) => setFormState((prev) => ({ ...prev, endTime: nextEnd }))}
                    ariaInvalid={Boolean(modalFieldErrors.end_time)}
                    align="responsive-right"
                  />
                </div>
              </div>

              {/* Live Auto-Calculated Duration Preview */}
              <div
                className={`flex items-center justify-between rounded border px-3 py-2 text-xs ${
                  previewDurationMinutes !== null
                    ? 'border-border-subtle bg-surface-subtle text-ink-muted'
                    : 'border-red-200 bg-red-50 text-danger'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>
                    {previewDurationMinutes !== null
                      ? copy.pickers.durationPreview
                      : copy.pickers.invalidDuration}
                  </span>
                </span>
                {previewDurationMinutes !== null ? (
                  <span className="font-semibold text-ink">
                    <span className="font-scoreboard-inline font-bold">
                      {previewDurationMinutes}
                    </span>{' '}
                    {copy.common.minutesShort}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Session Title + Live Automatic Phase Classification Preview */}
            <div className="space-y-2">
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
                  className={UNIFORM_MODAL_INPUT_CLASS}
                />
              </div>

              <div className="rounded-md border border-border-subtle bg-surface-subtle px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Tag aria-hidden="true" className="h-3.5 w-3.5 text-court-blue" />
                    <span>{copy.admin.rundown.autoCategoryLabel}</span>
                  </span>
                  <RundownPhaseBadge phase={detectedPhase} />
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                  {copy.admin.rundown.autoCategoryHint}
                </p>
              </div>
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
                  className={UNIFORM_MODAL_INPUT_CLASS}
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
                  className={UNIFORM_MODAL_INPUT_CLASS}
                />
              </div>
            </div>

            {/* Interactive 2x2 Tactile Status Selector (Zero native <select>) */}
            <div className="space-y-1.5">
              <span id={`${baseId}-status-label`} className="block text-xs font-semibold text-ink">
                {copy.admin.rundown.statusLabel}
              </span>
              <input type="hidden" name="status" value={formState.status} />

              <div
                role="radiogroup"
                aria-labelledby={`${baseId}-status-label`}
                className="grid grid-cols-2 gap-2"
              >
                {STATUS_CHOICES.map((choice, idx) => {
                  const isSelected = formState.status === choice.value;
                  const Icon = choice.icon;
                  const isOngoingActive = isSelected && choice.value === 'ongoing';

                  return (
                    <button
                      key={choice.value}
                      ref={(node) => {
                        statusRadioRefs.current[idx] = node;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      tabIndex={isSelected ? 0 : -1}
                      onClick={() => setFormState((prev) => ({ ...prev, status: choice.value }))}
                      onKeyDown={(event) => handleStatusRadioKeyDown(event, idx)}
                      className={`flex min-h-[54px] items-start justify-between gap-2 rounded-md border px-3 py-2 text-left transition-all duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue ${
                        isSelected
                          ? choice.activeCardClass
                          : 'border-border bg-surface-elevated text-ink hover:border-court-navy/45 hover:bg-surface-subtle'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Icon
                            aria-hidden="true"
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isSelected ? choice.activeIconClass : 'text-ink-muted'
                            }`}
                          />
                          <span className="truncate text-xs font-bold">{choice.label}</span>
                        </div>
                        <p
                          className={`mt-0.5 truncate text-[11px] ${
                            isOngoingActive ? 'text-slate-300' : 'text-ink-muted'
                          }`}
                        >
                          {choice.description}
                        </p>
                      </div>

                      {isSelected ? (
                        <Check
                          aria-hidden="true"
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            isOngoingActive ? 'text-optic-lime' : 'text-current'
                          }`}
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`mt-1 inline-block h-2 w-2 shrink-0 rounded-full ${choice.dotClass}`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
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
                className="w-full rounded border border-border bg-surface-elevated px-3 py-2 text-sm text-ink transition-colors duration-150 ease-out hover:border-court-navy/45 focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue"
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
                className="w-full rounded border border-border bg-surface-elevated px-3 py-2 text-sm text-ink transition-colors duration-150 ease-out hover:border-court-navy/45 focus-visible:border-court-blue focus-visible:outline-2 focus-visible:outline-court-blue"
              />
            </div>
          </div>

          {/* Pinned Action Footer (Always visible on mobile viewports) */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200 bg-white px-5 py-3.5">
            <button
              type="button"
              onClick={closeSessionModal}
              className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface-elevated px-4 text-xs font-semibold text-ink hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-court-blue"
            >
              {copy.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isModalSaving}
              className="inline-flex min-h-[44px] items-center rounded bg-court-navy px-4 text-xs font-bold text-white hover:bg-court-navy-elevated focus-visible:outline-2 focus-visible:outline-court-blue disabled:opacity-60"
            >
              {isModalSaving
                ? copy.admin.rundown.savingSessionButton
                : copy.admin.rundown.saveSessionButton}
            </button>
          </div>
        </form>
      </dialog>

      {/* Mobile-Safe Native <dialog> Explicit Delete Confirmation Modal */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby={`${baseId}-delete-modal-title`}
        className="m-auto max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-md overflow-visible bg-transparent p-0 text-ink"
      >
        <div className="flex max-h-[90dvh] flex-col overflow-hidden rounded-lg border border-border bg-surface-elevated shadow-xl">
          <div className="flex shrink-0 items-center justify-between gap-3 border-t-4 border-t-danger bg-court-navy px-5 py-3.5 text-white">
            <h1 id={`${baseId}-delete-modal-title`} className="text-base font-bold text-white">
              {copy.admin.rundown.deleteConfirmTitle}
            </h1>
            <button
              type="button"
              onClick={closeDeleteModal}
              aria-label={copy.common.close}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-white/15 bg-court-navy-elevated text-slate-200 transition-colors hover:border-optic-lime hover:text-optic-lime focus-visible:outline-2 focus-visible:outline-optic-lime"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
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
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200 bg-white px-5 py-3.5">
            <button
              type="button"
              autoFocus
              onClick={closeDeleteModal}
              className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface-elevated px-4 text-xs font-semibold text-ink hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-court-blue"
            >
              {copy.common.cancel}
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="inline-flex min-h-[44px] items-center rounded bg-danger px-4 text-xs font-bold text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-danger disabled:opacity-60"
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
