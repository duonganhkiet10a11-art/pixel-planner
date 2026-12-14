import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ChevronDown, Clock, GripVertical, MoonStar, Play, Sprout, Sun, Utensils } from 'lucide-react';
import { useTimelineDragDrop } from '../../hooks/useTimelineDragDrop';
import { useTranslation } from '../../i18n/I18nContext';
import type { BreakPreference, EnergyPeak, Task, TaskCategory } from '../../types/models';
import {
  buildTimelineHourSlots,
  detectTimeConflicts,
  formatMinutes,
  getCadenceMinutes,
  getGoldenHourRange,
  isCrossMidnightShift,
  parseMinutes,
  parseRestWindows,
  parseTaskDurationMinutes,
  toShiftRelativeMinutes,
} from '../../utils/timeScheduleUtils';
import { AnimatedCheckbox } from '../ui';

interface TimeBlockTimelineProps {
  tasks: Task[];
  energyPeak: EnergyPeak;
  breakPreference: BreakPreference;
  dailyBriefingNote?: string;
  workStartHour?: string;
  workEndHour?: string;
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onFocusTask: (task: Task) => void;
  onRescheduleTask?: (task: Task, nextDueTime: string, nextDurationMin: number) => void;
}

const CATEGORY_STYLES: Record<TaskCategory, { card: string; badge: string; label: string }> = {
  WORK: {
    card: 'border-sky-300/60 bg-sky-500/10',
    badge: 'bg-[var(--bg-surface)]/90 text-sky-700',
    label: 'Dự án',
  },
  STUDY: {
    card: 'border-[#D96B38]/35 bg-[#D96B38]/10',
    badge: 'bg-[var(--bg-surface)]/90 text-[#D96B38]',
    label: 'Học tập',
  },
  HEALTH: {
    card: 'border-emerald-300/60 bg-emerald-500/10',
    badge: 'bg-[var(--bg-surface)]/90 text-emerald-700',
    label: 'Sức khỏe',
  },
  PERSONAL: {
    card: 'border-rose-300/60 bg-rose-500/10',
    badge: 'bg-[var(--bg-surface)]/90 text-rose-700',
    label: 'Cá nhân',
  },
};

const fmtRange = (start: string, durMin: number) => {
  const m = parseMinutes(start);
  if (m === null) return start;
  return `${start} – ${formatMinutes(m + durMin)}`;
};

const fmtDurShort = (durMin: number) => {
  const h = Math.round((durMin / 60) * 10) / 10;
  return `${h}h`;
};

export function TimeBlockTimeline({
  tasks,
  energyPeak,
  breakPreference,
  dailyBriefingNote,
  workStartHour = '09:00',
  workEndHour = '18:00',
  onToggle,
  onEdit,
  onFocusTask,
  onRescheduleTask,
}: TimeBlockTimelineProps) {
  const { t, fmt } = useTranslation();
  const [unscheduledOpen, setUnscheduledOpen] = useState(false);
  const crossMidnight = isCrossMidnightShift(workStartHour, workEndHour);
  const hourSlots = buildTimelineHourSlots(workStartHour, workEndHour);
  const golden = getGoldenHourRange(energyPeak, workStartHour, workEndHour);
  const restWindows = parseRestWindows(dailyBriefingNote, workStartHour, workEndHour);
  const { focus } = getCadenceMinutes(breakPreference);
  const conflicts = detectTimeConflicts(tasks, Math.min(focus, 30), workStartHour, workEndHour);
  const unscheduled = tasks.filter((tk) => parseMinutes(tk.dueTime) === null);
  const firstGoldenOffset = Math.floor(golden.start / 60) * 60;
  const { dragState, startTaskPointerDown, shouldSuppressClick } = useTimelineDragDrop({
    workStartHour,
    workEndHour,
    defaultDurationMin: focus,
    onCommitReschedule: (task, nextDueTime, nextDurationMin) => {
      onRescheduleTask?.(task, nextDueTime, nextDurationMin);
    },
  });

  return (
    <div className="space-y-3" data-testid="timeblock-timeline">
      {unscheduled.length > 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2">
          <button
            type="button"
            onClick={() => setUnscheduledOpen((v) => !v)}
            data-attr="unscheduled-toggle"
            className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-[11px] font-semibold text-[var(--text-muted)]"
          >
            <span className="truncate">{fmt(t.workspace.schedule.unscheduledHeader, { count: unscheduled.length })}</span>
            <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${unscheduledOpen ? 'rotate-180' : ''}`} />
          </button>
          {unscheduledOpen && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {unscheduled.map((tk) => (
                <button
                  key={tk.id}
                  type="button"
                  onClick={() => onEdit(tk)}
                  className="min-h-[34px] cursor-pointer rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  {tk.title}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        {hourSlots.map((slot) => {
          const slotStart = slot.offsetMinutes;
          const slotEnd = slotStart + 60;
          const isGolden = slotStart >= golden.start && slotStart < golden.end;
          const restHit = restWindows.find((rw) => slotStart < rw.end && slotEnd > rw.start);
          const hourTasks = tasks
            .filter((t) => {
              const m = toShiftRelativeMinutes(t.dueTime, workStartHour, workEndHour);
              return m !== null && m >= slotStart && m < slotEnd;
            })
            .sort((a, b) => {
              const ma = toShiftRelativeMinutes(a.dueTime, workStartHour, workEndHour) ?? 0;
              const mb = toShiftRelativeMinutes(b.dueTime, workStartHour, workEndHour) ?? 0;
              return ma - mb;
            });

          return (
            <div key={`${slot.isNextDay ? 'next' : 'cur'}-${slot.hour}`}>
              {slot.isMidnightBoundary && (
                <div
                  data-testid="midnight-divider"
                  className="flex items-center gap-2 border-y border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-1.5 text-[11px] font-bold text-[var(--accent-primary)]"
                >
                  <MoonStar className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-mono-num">{t.workspace.schedule.midnightDivider}</span>
                  <span className="h-px flex-1 bg-[var(--accent-border)]" />
                  <span className="text-[10px] font-medium opacity-80">{t.workspace.schedule.nightShiftBridge}</span>
                </div>
              )}

              {!crossMidnight && slot.hour === 18 && (
                <div className="flex items-center gap-2 border-y border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <MoonStar className="h-3 w-3 text-[#C85A28]" strokeWidth={1.75} />
                  <span>Ca Tối (18:00 – 23:00)</span>
                </div>
              )}

              <div
                data-slot-offset={slotStart}
                data-testid={`timeline-slot-${slot.label}`}
                className={`flex min-h-[54px] items-stretch gap-3 px-3.5 py-2 transition-colors ${
                  dragState?.mode === 'move' && dragState.targetHourSlotOffset === slotStart
                    ? 'bg-[#C85A28]/[0.08] ring-1 ring-inset ring-[#C85A28]/40'
                    : restHit
                      ? 'rest-hatched-bg'
                      : isGolden
                        ? 'border-l-2 border-l-amber-400 bg-amber-500/10'
                        : ''
                }`}
              >
                <div className="w-12 shrink-0 pt-1">
                  <span className="font-mono-num text-xs font-medium text-[var(--text-muted)]">
                    {slot.label}
                  </span>
                  {slot.isNextDay && (
                    <span className="block text-[9px] font-semibold text-[var(--accent-primary)]">+1d</span>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  {slot.hour === hourSlots[0]?.hour && !slot.isNextDay && hourTasks.length === 0 && (
                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                      <span>{crossMidnight ? t.workspace.schedule.nightWarmup : t.workspace.schedule.dayWarmup}</span>
                      {crossMidnight ? (
                        <MoonStar className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      ) : (
                        <Sprout className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      )}
                    </div>
                  )}

                  {isGolden && slotStart === firstGoldenOffset && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/12 px-3 py-2 text-xs text-[var(--text-primary)]">
                      <div className="space-y-0.5">
                        <div className="inline-flex items-center gap-1.5 font-semibold text-amber-600">
                          <Sun className="h-3.5 w-3.5" />
                          <span>{golden.label}</span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {t.workspace.schedule.goldenSubtitle}
                        </div>
                      </div>
                    </div>
                  )}

                  {dragState?.mode === 'move' && dragState.targetHourSlotOffset === slotStart && (
                    <div
                      data-testid="timeline-ghost-preview"
                      className="flex items-center justify-between gap-2 rounded-2xl border-2 border-dashed border-[#C85A28] bg-[#C85A28]/10 px-3.5 py-2 text-xs font-semibold text-[#C85A28]"
                    >
                      <span className="truncate">{dragState.task.title}</span>
                      <span className="font-mono-num shrink-0">
                        {fmtRange(formatMinutes(dragState.targetOffsetMin), dragState.durationMin)}
                      </span>
                    </div>
                  )}

                  {hourTasks.length === 0 ? (
                    restHit && slotStart === Math.floor(restHit.start / 60) * 60 ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 py-1 text-xs text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                          <Utensils className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                          {restHit.label}
                        </span>
                        <span className="text-[11px]">
                          {crossMidnight ? t.workspace.schedule.nightBreakDesc : t.workspace.schedule.dayBreakDesc}
                        </span>
                      </div>
                    ) : null
                  ) : (
                    hourTasks.map((task) => {
                      const hasConflict = conflicts.has(task.id);
                      const isDraggingThis = dragState?.task.id === task.id;
                      const durMin =
                        isDraggingThis && dragState?.mode === 'resize'
                          ? dragState.durationMin
                          : parseTaskDurationMinutes(task, focus);
                      const style = CATEGORY_STYLES[task.category] ?? CATEGORY_STYLES.WORK;
                      return (
                        <div
                          key={task.id}
                          data-task-id={task.id}
                          data-testid={`timeline-task-${task.id}`}
                          onPointerDown={(e) => {
                            if (onRescheduleTask) startTaskPointerDown(e, task, 'move', false);
                          }}
                          className={`group relative flex flex-col justify-between gap-2 rounded-2xl border px-3.5 py-2.5 shadow-2xs transition-opacity sm:flex-row sm:items-center ${
                            isDraggingThis && dragState?.mode === 'move' ? 'opacity-40' : ''
                          } ${
                            hasConflict
                              ? 'border-amber-400 bg-amber-500/15'
                              : task.priority === 'HIGH'
                                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                                : style.card
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            {onRescheduleTask && (
                              <span
                                data-drag-handle="true"
                                title="Kéo để đổi khung giờ"
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  startTaskPointerDown(e, task, 'move', true);
                                }}
                                className="flex h-7 w-5 shrink-0 touch-none cursor-grab items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[#C85A28] active:cursor-grabbing"
                              >
                                <GripVertical className="h-4 w-4" strokeWidth={1.75} />
                              </span>
                            )}
                            <AnimatedCheckbox
                              checked={task.isCompleted}
                              label={`Hoàn thành ${task.title}`}
                              onChange={() => onToggle(task)}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (shouldSuppressClick()) return;
                                onEdit(task);
                              }}
                              className="min-w-0 flex-1 cursor-pointer text-left"
                            >
                              <div className="font-mono-num text-[11px] font-medium text-[var(--text-muted)]">
                                {fmtRange(task.dueTime ?? '09:00', durMin)}
                              </div>
                              <div className={`min-w-0 flex-1 break-words line-clamp-2 pr-2 text-xs font-bold sm:text-sm ${task.isCompleted ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                                {task.title}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5" data-testid="task-meta">
                                {[
                                  hasConflict && (
                                    <span key="conflict" className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                                      <AlertTriangle className="h-2.5 w-2.5" /> {t.workspace.schedule.conflictBadge}
                                    </span>
                                  ),
                                  task.priority === 'HIGH' && (
                                    <span key="high" className="rounded-full bg-[var(--bg-surface)]/90 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                                      {t.workspace.schedule.importantBadge}
                                    </span>
                                  ),
                                  <span key="cat" className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${style.badge}`}>
                                    {t.common.categories[task.category]}
                                  </span>,
                                ]
                                  .filter(Boolean)
                                  .slice(0, 2)}
                              </div>
                            </button>
                          </div>

                          {!task.isCompleted && (
                            <div className="flex w-full shrink-0 items-center justify-between gap-2 border-t border-[var(--border-hairline)]/60 pt-2 sm:w-auto sm:flex-col sm:items-end sm:gap-1 sm:border-t-0 sm:pt-0">
                              <span className="font-mono-num inline-flex items-center gap-1 text-[10px] font-medium text-[var(--text-muted)]">
                                <Clock className="h-2.5 w-2.5" />
                                {fmtDurShort(durMin)}
                              </span>
                              <button
                                type="button"
                                data-no-drag="true"
                                data-attr="timeline-focus-start"
                                onClick={() => onFocusTask(task)}
                                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-contrast)] shadow-2xs transition-colors hover:bg-[var(--accent-hover)]"
                              >
                                <Play className="h-3 w-3 fill-current" />
                                <span>{t.workspace.schedule.focusBtn}</span>
                              </button>
                            </div>
                          )}

                          {onRescheduleTask && !task.isCompleted && (
                            <div
                              data-resize-handle="true"
                              title="Kéo mép dưới để đổi thời lượng (bước 15 phút)"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                startTaskPointerDown(e, task, 'resize', true);
                              }}
                              className="absolute inset-x-3 bottom-0 z-10 flex h-3 touch-none cursor-ns-resize items-center justify-center opacity-0 transition-opacity group-hover:opacity-100"
                            >
                              <span className="h-1 w-10 rounded-full bg-[#C85A28]/80" />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {dragState && typeof document !== 'undefined' && createPortal(
        <div
          data-testid="timeline-floating-time-badge"
          style={{
            left: Math.min(window.innerWidth - 175, Math.max(8, dragState.pointerX + 14)),
            top: Math.max(8, dragState.pointerY - 34),
          }}
          className="font-mono-num pointer-events-none fixed z-[140] inline-flex items-center gap-1.5 rounded-full border border-[#C85A28] bg-[#1C1917] px-3 py-1 text-[11px] font-bold text-white shadow-xl"
        >
          <span>{fmtRange(formatMinutes(dragState.targetOffsetMin), dragState.durationMin)}</span>
          <span className="text-[#F08A5D]">({dragState.durationMin}p)</span>
        </div>,
        document.body
      )}
    </div>
  );
}
