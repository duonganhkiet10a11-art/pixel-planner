import { Calendar, MoonStar, Play, Plus, Sun, Trash2, Utensils } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import type { BreakPreference, EnergyPeak, Task } from '../../types/models';
import {
  computeShiftDurationHours,
  formatMinutes,
  getCadenceMinutes,
  getGoldenHourRange,
  isCrossMidnightShift,
  parseMinutes,
  parseRestWindows,
  toShiftRelativeMinutes,
} from '../../utils/timeScheduleUtils';
import { AnimatedCheckbox } from '../ui';
import { SwipeableTaskShell } from './SwipeableTaskShell';

interface MobileWorkspaceViewProps {
  selectedDate: string;
  tasks: Task[];
  energyPeak: EnergyPeak;
  breakPreference: BreakPreference;
  dailyBriefingNote?: string;
  workStartHour?: string;
  workEndHour?: string;
  isSampleMode?: boolean;
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
  onFocusTask: (task: Task) => void;
  onAddTask: () => void;
  onOpenWeekView?: () => void;
  onDismissSamples?: () => void;
}

function parseDurationMin(task: Task, fallback: number): number {
  const m = task.description?.match(/\[(\d{2,3})p\]/);
  return m ? Math.min(360, Math.max(15, Number(m[1]))) : fallback;
}

type TimelineItem =
  | { kind: 'task'; shiftMin: number; task: Task }
  | { kind: 'rest'; shiftMin: number; start: number; end: number };

export function MobileWorkspaceView({
  selectedDate,
  tasks,
  energyPeak,
  breakPreference,
  dailyBriefingNote,
  workStartHour = '09:00',
  workEndHour = '18:00',
  isSampleMode = false,
  onToggle,
  onEdit,
  onDelete,
  onFocusTask,
  onAddTask,
  onOpenWeekView,
  onDismissSamples,
}: MobileWorkspaceViewProps) {
  const { t, intlLocale, fmt } = useTranslation();
  const crossMidnight = isCrossMidnightShift(workStartHour, workEndHour);
  const { focus } = getCadenceMinutes(breakPreference);
  const golden = getGoldenHourRange(energyPeak, workStartHour, workEndHour);
  const restWindows = parseRestWindows(dailyBriefingNote, workStartHour, workEndHour);
  const totalMin = tasks.reduce((acc, tk) => acc + parseDurationMin(tk, focus), 0);
  const estHours = Math.round((totalMin / 60) * 10) / 10;
  const availHours = computeShiftDurationHours(workStartHour, workEndHour);
  const pct = Math.min(100, Math.round((estHours / availHours) * 100));
  const remainHours = Math.max(0, Math.round((availHours - estHours) * 10) / 10);

  const dateBadge = new Intl.DateTimeFormat(intlLocale, {
    timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', day: 'numeric', month: 'short',
  }).format(new Date(`${selectedDate}T12:00:00+07:00`));

  const lunchRest = restWindows[0];
  const timelineItems: TimelineItem[] = tasks.map((task) => ({
    kind: 'task',
    shiftMin: toShiftRelativeMinutes(task.dueTime, workStartHour, workEndHour) ?? 9999,
    task,
  }));
  if (lunchRest) {
    timelineItems.push({
      kind: 'rest',
      shiftMin: lunchRest.start,
      start: lunchRest.start,
      end: lunchRest.end,
    });
  }
  timelineItems.sort((a, b) => {
    if (a.shiftMin !== b.shiftMin) return a.shiftMin - b.shiftMin;
    // Rest window at 00:00 sits immediately below 00:00 Next Day and before tasks at same minute
    return a.kind === 'rest' ? -1 : 1;
  });

  let shownMidnightDivider = false;

  return (
    <div className="space-y-3 md:hidden" data-attr="mobile-workspace-view">
      <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[0_10px_28px_-12px_rgba(31,27,24,0.08)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[var(--text-primary)]">{t.workspace.schedule.mobileOverview}</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-[var(--text-muted)]">
            <span>{dateBadge}</span>
            <Calendar className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          </span>
        </div>

        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <span className="text-base font-bold text-[var(--text-primary)]">
            {t.workspace.schedule.mobileScheduled}{' '}
            <span className="font-mono-num text-[var(--accent-primary)]">{estHours}h</span>{' '}
            <span className="text-sm font-normal text-[var(--text-muted)]">/ {availHours}h {t.workspace.schedule.mobileAvailable}</span>
          </span>
          <span className="font-mono-num text-sm font-bold text-[var(--text-primary)]">{pct}%</span>
        </div>

        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
          <div style={{ width: `${pct}%` }} className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300" />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--text-muted)]">
          <span>{fmt(t.workspace.schedule.mobileRemaining, { hours: remainHours })}</span>
          <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)]">
            <Sun className="h-3 w-3" /> {t.workspace.schedule.mobileMotivation}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-1">
        {isSampleMode && onDismissSamples ? (
          <button type="button" onClick={onDismissSamples} className="text-[11px] font-semibold text-[var(--accent-primary)] underline">
            {t.workspace.schedule.dismissSamples}
          </button>
        ) : <span />}
        {onOpenWeekView && (
          <button
            type="button"
            onClick={onOpenWeekView}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)]"
          >
            <Calendar className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>{t.workspace.schedule.mobileWeekBtn}</span>
          </button>
        )}
      </div>

      <div className="space-y-2.5">
        {timelineItems.map((item) => {
          const needsMidnightHeader =
            crossMidnight && !shownMidnightDivider && item.shiftMin >= 1440 && item.shiftMin < 9000;
          if (needsMidnightHeader) shownMidnightDivider = true;

          if (item.kind === 'rest') {
            return (
              <div key="mobile-rest-block" className="space-y-2.5">
                {needsMidnightHeader && (
                  <div
                    data-testid="midnight-divider"
                    className="flex items-center gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2 text-[11px] font-bold text-[var(--accent-primary)]"
                  >
                    <MoonStar className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-mono-num">{t.workspace.schedule.midnightDivider}</span>
                  </div>
                )}
                <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[0_8px_22px_-12px_rgba(31,27,24,0.06)]">
                  <div className="flex items-start gap-3">
                    <div className="font-mono-num w-12 shrink-0 text-center text-xs font-bold text-[var(--text-primary)]">
                      <div>{formatMinutes(item.start)}</div>
                      <div className="text-[10px] font-normal text-[var(--text-muted)]">–</div>
                      <div>{formatMinutes(item.end)}</div>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                        <Utensils className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        <span>{crossMidnight ? t.workspace.schedule.nightBreakLabel : t.workspace.schedule.dayBreakLabel}</span>
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {crossMidnight ? t.workspace.schedule.nightBreakDesc : t.workspace.schedule.dayBreakDesc}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          const { task } = item;
          const m = parseMinutes(task.dueTime);
          const durMin = parseDurationMin(task, focus);
          const endStr = m !== null ? formatMinutes(m + durMin) : '';
          const isGolden = item.shiftMin >= golden.start && item.shiftMin <= golden.end;
          const catLabel = t.common.categories[task.category] ?? t.common.categories.WORK;

          return (
            <div key={task.id} className="space-y-2.5">
              {needsMidnightHeader && (
                <div
                  data-testid="midnight-divider"
                  className="flex items-center gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2 text-[11px] font-bold text-[var(--accent-primary)]"
                >
                  <MoonStar className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-mono-num">{t.workspace.schedule.midnightDivider}</span>
                </div>
              )}

              <SwipeableTaskShell
                isCompleted={task.isCompleted}
                onSwipeFocus={() => (task.isCompleted ? onToggle(task) : onFocusTask(task))}
                onSwipeDelete={() => onDelete(task.id)}
                className="rounded-3xl"
              >
                <div
                  className={`relative rounded-3xl border p-4 shadow-[0_8px_22px_-12px_rgba(31,27,24,0.08)] ${
                    isGolden
                      ? 'border-[var(--accent-border)] border-l-4 border-l-[var(--accent-primary)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="pt-0.5">
                      <AnimatedCheckbox checked={task.isCompleted} label={task.title} onChange={() => onToggle(task)} />
                    </div>

                    <button type="button" onClick={() => onEdit(task)} className="min-w-0 flex-1 cursor-pointer text-left space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`font-mono-num text-[11px] font-bold ${isGolden ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}`}>
                          {task.dueTime ? `${task.dueTime}${endStr ? ` – ${endStr}` : ''}` : '--:--'}
                        </span>
                        <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                          {catLabel}
                        </span>
                        {isGolden && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                            <Sun className="h-2.5 w-2.5" /> {t.workspace.schedule.goldenTag}
                          </span>
                        )}
                      </div>
                      <div className={`break-words line-clamp-2 text-sm font-bold ${task.isCompleted ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                        {task.title}
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {!task.isCompleted && (
                        <button
                          type="button"
                          onClick={() => onFocusTask(task)}
                          data-attr="mobile-task-focus"
                          aria-label={`${t.workspace.schedule.focusBtn}: ${task.title}`}
                          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDelete(task.id)}
                        data-attr="mobile-task-delete"
                        aria-label={`${t.common.delete}: ${task.title}`}
                        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </SwipeableTaskShell>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onAddTask}
          className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-muted)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-primary)]">
            <Plus className="h-3.5 w-3.5" />
          </span>
          <span>{t.workspace.schedule.mobileAddSlot}</span>
        </button>
      </div>
    </div>
  );
}
