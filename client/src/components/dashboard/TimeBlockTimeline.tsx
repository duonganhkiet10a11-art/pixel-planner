import { AlertTriangle, Coffee, Play, Sparkles } from 'lucide-react';
import type { BreakPreference, EnergyPeak, Task } from '../../types/models';
import {
  detectTimeConflicts,
  getCadenceMinutes,
  getGoldenHourRange,
  parseMinutes,
  parseRestWindows,
} from '../../utils/timeScheduleUtils';
import { AnimatedCheckbox, LuxuryButton } from '../ui';

interface TimeBlockTimelineProps {
  tasks: Task[];
  energyPeak: EnergyPeak;
  breakPreference: BreakPreference;
  dailyBriefingNote?: string;
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onFocusTask: (task: Task) => void;
}

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 06:00 -> 23:00

export function TimeBlockTimeline({
  tasks,
  energyPeak,
  breakPreference,
  dailyBriefingNote,
  onToggle,
  onEdit,
  onFocusTask,
}: TimeBlockTimelineProps) {
  const golden = getGoldenHourRange(energyPeak);
  const restWindows = parseRestWindows(dailyBriefingNote);
  const { focus } = getCadenceMinutes(breakPreference);
  const conflicts = detectTimeConflicts(tasks, Math.min(focus, 30));

  const unscheduled = tasks.filter((t) => parseMinutes(t.dueTime) === null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-medium text-[var(--accent-primary)]">
          <Sparkles className="h-3 w-3" />
          {golden.label}
        </span>
        {restWindows.map((rw, idx) => (
          <span
            key={idx}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] px-2.5 py-0.5 font-medium text-[var(--text-secondary)]"
          >
            <Coffee className="h-3 w-3" />
            {rw.label}
          </span>
        ))}
      </div>

      {unscheduled.length > 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)]/60 p-3">
          <div className="mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">
            Chưa gán giờ ({unscheduled.length} việc)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {unscheduled.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onEdit(t)}
                className="tactile-btn tactile-btn-secondary min-h-[36px] rounded-xl px-2.5 py-1 text-xs font-medium"
              >
                {t.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/85">
        {HOURS.map((hour) => {
          const slotStart = hour * 60;
          const slotEnd = slotStart + 60;
          const isGolden = slotStart >= golden.start && slotStart < golden.end;
          const restHit = restWindows.find((rw) => slotStart < rw.end && slotEnd > rw.start);
          const hourTasks = tasks
            .filter((t) => {
              const m = parseMinutes(t.dueTime);
              return m !== null && m >= slotStart && m < slotEnd;
            })
            .sort((a, b) => (a.dueTime ?? '').localeCompare(b.dueTime ?? ''));

          return (
            <div
              key={hour}
              className={`flex min-h-[52px] items-stretch gap-3 px-3 py-2 ${
                restHit
                  ? 'bg-[var(--surface-subtle)]/90'
                  : isGolden
                    ? 'bg-[var(--accent-soft)]/35'
                    : ''
              }`}
            >
              <div className="w-12 shrink-0 pt-1">
                <span className="font-mono-num text-xs font-semibold text-[var(--text-muted)]">
                  {String(hour).padStart(2, '0')}:00
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                {hourTasks.length === 0 ? (
                  <div className="flex h-full min-h-[32px] items-center text-[11px] text-[var(--text-muted)]">
                    {restHit ? (
                      <span className="inline-flex items-center gap-1 italic opacity-80">
                        <Coffee className="h-3 w-3" />
                        {restHit.label}
                      </span>
                    ) : isGolden ? (
                      <span className="opacity-55">Khung giờ vàng còn trống</span>
                    ) : null}
                  </div>
                ) : (
                  hourTasks.map((task) => {
                    const hasConflict = conflicts.has(task.id);
                    return (
                      <div
                        key={task.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
                          hasConflict
                            ? 'border-amber-400/60 bg-amber-50/70'
                            : 'border-[var(--border-strong)] bg-[var(--surface-elevated)] shadow-2xs'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <AnimatedCheckbox
                            checked={task.isCompleted}
                            label={`Hoàn thành ${task.title}`}
                            onChange={() => onToggle(task)}
                          />
                          <button
                            type="button"
                            onClick={() => onEdit(task)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div
                              className={`truncate text-xs font-semibold ${
                                task.isCompleted ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {task.title}
                            </div>
                            <div className="font-mono-num flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
                              <span>{task.dueTime}</span>
                              {hasConflict && (
                                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
                                  <AlertTriangle className="h-2.5 w-2.5" />
                                  Trùng giờ
                                </span>
                              )}
                            </div>
                          </button>
                        </div>

                        {!task.isCompleted && (
                          <LuxuryButton
                            variant="ghost"
                            size="sm"
                            onClick={() => onFocusTask(task)}
                            data-attr="timeline-focus-start"
                            className="!min-h-[36px] !px-2.5 !text-[11px]"
                            leftIcon={<Play className="h-3 w-3 text-[var(--accent-primary)]" />}
                          >
                            Tập trung
                          </LuxuryButton>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
