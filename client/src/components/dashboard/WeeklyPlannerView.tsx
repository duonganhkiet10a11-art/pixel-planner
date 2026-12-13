import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, MoonStar, Plus } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getPanelsCopy } from '../../i18n/panelsCopy';
import type { Task, TaskCategory } from '../../types/models';
import {
  addDaysToDate,
  buildTimelineHourSlots,
  getShiftBadgeLabel,
  isCrossMidnightShift,
  toShiftRelativeMinutes,
} from '../../utils/timeScheduleUtils';

interface WeeklyPlannerViewProps {
  todayDate: string;
  tasks: Task[];
  workStartHour?: string;
  workEndHour?: string;
  onEdit: (task: Task) => void;
  onFocusTask: (task: Task) => void;
  onQuickCreateDate?: (date: string) => void;
}

const TONE_CARD: Record<TaskCategory, string> = {
  WORK: 'border-[#F2CFC0] bg-[#FFF0EB] text-[#1F1B18]',
  STUDY: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1F1B18]',
  HEALTH: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#1F1B18]',
  PERSONAL: 'border-[#F2D59B] bg-[#FEF7EC] text-[#1F1B18]',
};

function getMondayOfDate(dateStr: string): string {
  const dt = new Date(`${dateStr}T12:00:00+07:00`);
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  return addDaysToDate(dateStr, diff);
}

function fmtShortDay(dateStr: string): string {
  return new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' }).format(
    new Date(`${dateStr}T12:00:00+07:00`)
  );
}

export function WeeklyPlannerView({
  todayDate,
  tasks,
  workStartHour = '09:00',
  workEndHour = '18:00',
  onEdit,
  onFocusTask,
  onQuickCreateDate,
}: WeeklyPlannerViewProps) {
  const { lang, t } = useTranslation();
  const w = getPanelsCopy(lang).week;
  const [weekOffset, setWeekOffset] = useState(0);
  const hourSlots = useMemo(() => buildTimelineHourSlots(workStartHour, workEndHour), [workStartHour, workEndHour]);
  const crossMidnight = isCrossMidnightShift(workStartHour, workEndHour);
  const shiftLabel = getShiftBadgeLabel(workStartHour, workEndHour);

  const mondayDate = useMemo(() => {
    const baseMon = getMondayOfDate(todayDate);
    return addDaysToDate(baseMon, weekOffset * 7);
  }, [todayDate, weekOffset]);

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const date = addDaysToDate(mondayDate, i);
        const weekdayLabel = w.weekdays[i] ?? '';
        return { date, weekdayLabel, shortDay: fmtShortDay(date), isToday: date === todayDate };
      }),
    [mondayDate, todayDate, w.weekdays]
  );

  const rangeTitle = `${days[0].shortDay.split('/')[0]} – ${days[6].shortDay} (${days[0].date.slice(0, 4)})`;

  return (
    <section
      aria-label={w.ariaLabel}
      data-attr="weekly-planner-view"
      className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[0_12px_32px_-12px_rgba(31,27,24,0.06)] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setWeekOffset((prev) => prev - 1)}
            aria-label={w.prevWeek}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="font-editorial text-xl font-semibold text-[var(--text-primary)] sm:text-2xl">{rangeTitle}</h2>
          <span className="hidden rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)] sm:inline-flex">
            {shiftLabel}
          </span>
          <button
            type="button"
            onClick={() => setWeekOffset((prev) => prev + 1)}
            aria-label={w.nextWeek}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            className="min-h-[36px] cursor-pointer rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
          >
            {w.todayBtn}
          </button>
          {onQuickCreateDate && (
            <button
              type="button"
              onClick={() => onQuickCreateDate(todayDate)}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{w.addBtn}</span>
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60">
        <div className="min-w-[920px]">
          <div
            className="grid border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]"
            style={{ gridTemplateColumns: '68px repeat(7, minmax(0, 1fr))' }}
          >
            <div className="flex items-center justify-center py-3 text-[11px] font-semibold text-[var(--text-muted)]">
              {w.hourCol}
            </div>
            {days.map((d) => (
              <div
                key={d.date}
                className={`border-l border-[var(--border-hairline)] px-2 py-2.5 text-center ${
                  d.isToday ? 'bg-[var(--accent-soft)]' : ''
                }`}
              >
                <div className={`text-xs font-bold ${d.isToday ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'}`}>
                  {d.weekdayLabel}
                </div>
                <div className="font-mono-num text-[11px] text-[var(--text-muted)]">{d.shortDay}</div>
              </div>
            ))}
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {hourSlots.map((slot) => {
              const slotStart = slot.offsetMinutes;
              const slotEnd = slotStart + 60;
              return (
                <div key={`${slot.hour}-${slot.isNextDay ? 'next' : 'cur'}`}>
                  {slot.isMidnightBoundary && (
                    <div className="flex items-center gap-2 border-y border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-1.5 text-[11px] font-bold text-[var(--accent-primary)]">
                      <MoonStar className="h-3.5 w-3.5 shrink-0" />
                      <span className="font-mono-num">{t.workspace.schedule.midnightDivider}</span>
                    </div>
                  )}
                  <div
                    className="grid min-h-[56px]"
                    style={{ gridTemplateColumns: '68px repeat(7, minmax(0, 1fr))' }}
                  >
                    <div className="font-mono-num flex flex-col items-center justify-start pt-2 text-[11px] font-medium text-[var(--text-muted)]">
                      <span>{slot.label}</span>
                      {crossMidnight && slot.isNextDay && (
                        <span className="text-[9px] text-[var(--accent-primary)]">+1d</span>
                      )}
                    </div>
                    {days.map((d) => {
                      const cellTasks = tasks.filter((t) => {
                        if (t.dueDate !== d.date) return false;
                        const m = toShiftRelativeMinutes(t.dueTime, workStartHour, workEndHour);
                        return m !== null && m >= slotStart && m < slotEnd;
                      });
                      return (
                        <div
                          key={d.date}
                          className={`space-y-1 border-l border-[var(--border-hairline)] p-1 ${
                            d.isToday ? 'bg-[var(--accent-soft)]/50' : 'bg-[var(--bg-surface)]/75'
                          }`}
                        >
                          {!crossMidnight && slot.hour === 12 && cellTasks.length === 0 ? (
                            <div className="rounded-lg bg-[var(--surface-subtle)] px-2 py-1 text-[10px] font-medium text-[var(--text-muted)]">
                              {w.lunchSlot}
                            </div>
                          ) : (
                            cellTasks.map((task) => (
                              <div
                                key={task.id}
                                onClick={() => onEdit(task)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => { if (e.key === 'Enter') onEdit(task); }}
                                className={`cursor-pointer rounded-xl border px-2 py-1.5 text-left transition-shadow hover:shadow-xs ${
                                  TONE_CARD[task.category] ?? TONE_CARD.WORK
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono-num text-[10px] font-semibold text-[var(--text-muted)]">
                                    {task.dueTime}
                                  </span>
                                  {!task.isCompleted && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onFocusTask(task);
                                      }}
                                      className="rounded px-1 text-[9px] font-bold text-[var(--accent-primary)] hover:bg-[var(--bg-surface)]"
                                    >
                                      ▶
                                    </button>
                                  )}
                                </div>
                                <div className={`line-clamp-2 text-[11px] font-semibold leading-snug ${task.isCompleted ? 'line-through opacity-60' : ''}`}>
                                  {task.title}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
