import { AlertTriangle, Clock, Play, Sprout, Sun, Utensils } from 'lucide-react';
import type { BreakPreference, EnergyPeak, Task, TaskCategory } from '../../types/models';
import {
  detectTimeConflicts,
  getCadenceMinutes,
  getGoldenHourRange,
  parseMinutes,
  parseRestWindows,
} from '../../utils/timeScheduleUtils';
import { AnimatedCheckbox } from '../ui';

interface TimeBlockTimelineProps {
  tasks: Task[];
  energyPeak: EnergyPeak;
  breakPreference: BreakPreference;
  dailyBriefingNote?: string;
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onFocusTask: (task: Task) => void;
}

const HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 06:00 -> 22:00

const CATEGORY_STYLES: Record<TaskCategory, { card: string; badge: string; label: string }> = {
  WORK: { card: 'border-[#BFDBFE] bg-[#EFF6FF]', badge: 'bg-white/90 text-[#1E40AF]', label: 'Dự án' },
  STUDY: { card: 'border-[#DDD6FE] bg-[#F5F3FF]', badge: 'bg-white/90 text-[#5B21B6]', label: 'Học tập' },
  HEALTH: { card: 'border-[#A7F3D0] bg-[#ECFDF5]', badge: 'bg-white/90 text-[#065F46]', label: 'Sức khỏe' },
  PERSONAL: { card: 'border-[#FECDD3] bg-[#FFF1F2]', badge: 'bg-white/90 text-[#9F1239]', label: 'Cá nhân' },
};

function parseDurationMin(task: Task, fallback: number): number {
  const m = task.description?.match(/\[(\d{2,3})p\]/);
  if (m) {
    const val = Number(m[1]);
    if (val >= 10 && val <= 360) return val;
  }
  return fallback;
}

const fmtRange = (start: string, durMin: number) => {
  const m = parseMinutes(start);
  if (m === null) return start;
  const end = Math.min(23 * 60 + 55, m + durMin);
  return `${start} – ${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`;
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
  onToggle,
  onEdit,
  onFocusTask,
}: TimeBlockTimelineProps) {
  const golden = getGoldenHourRange(energyPeak);
  const restWindows = parseRestWindows(dailyBriefingNote);
  const { focus } = getCadenceMinutes(breakPreference);
  const conflicts = detectTimeConflicts(tasks, Math.min(focus, 30));
  const unscheduled = tasks.filter((t) => parseMinutes(t.dueTime) === null);
  const firstGoldenHour = Math.floor(golden.start / 60);

  return (
    <div className="space-y-3">
      {unscheduled.length > 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3">
          <div className="mb-2 text-[11px] font-semibold text-[var(--text-muted)]">
            Chưa gán giờ ({unscheduled.length} việc — bấm để chọn giờ)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {unscheduled.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onEdit(t)}
                className="min-h-[36px] cursor-pointer rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
              >
                {t.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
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
              className={`flex min-h-[54px] items-stretch gap-3 px-3.5 py-2 ${
                restHit
                  ? 'rest-hatched-bg'
                  : isGolden
                    ? 'border-l-2 border-l-[#E9A93B] bg-[#FDF7E8]/85'
                    : ''
              }`}
            >
              <div className="w-11 shrink-0 pt-1">
                <span className="font-mono-num text-xs font-medium text-[var(--text-muted)]">
                  {String(hour).padStart(2, '0')}:00
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                {hour === 6 && hourTasks.length === 0 && (
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                    <span>Buổi sáng nhẹ nhàng</span>
                    <Sprout className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  </div>
                )}

                {isGolden && hour === firstGoldenHour && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F2D59B] bg-[#FDF3DF] px-3 py-2 text-xs text-[#8A5A10]">
                    <div className="space-y-0.5">
                      <div className="inline-flex items-center gap-1.5 font-semibold">
                        <Sun className="h-3.5 w-3.5 text-[#D9821E]" />
                        <span>Khung giờ vàng {golden.label.replace(/^[^(]*\(|\)$/g, '')}</span>
                      </div>
                      <div className="text-[11px] opacity-85">
                        Thời điểm hiệu suất cao nhất · Hãy tập trung cho những việc quan trọng
                      </div>
                    </div>
                  </div>
                )}

                {hourTasks.length === 0 ? (
                  restHit && slotStart === Math.floor(restHit.start / 60) * 60 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 py-1 text-xs text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                        <Utensils className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        {restHit.label}
                      </span>
                      <span className="text-[11px]">Ăn trưa, nghỉ ngơi, nạp lại năng lượng</span>
                    </div>
                  ) : null
                ) : (
                  hourTasks.map((task) => {
                    const hasConflict = conflicts.has(task.id);
                    const durMin = parseDurationMin(task, focus);
                    const style = CATEGORY_STYLES[task.category] ?? CATEGORY_STYLES.WORK;
                    return (
                      <div
                        key={task.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 shadow-2xs ${
                          hasConflict
                            ? 'border-amber-400 bg-amber-50'
                            : task.priority === 'HIGH'
                              ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                              : style.card
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <AnimatedCheckbox
                            checked={task.isCompleted}
                            label={`Hoàn thành ${task.title}`}
                            onChange={() => onToggle(task)}
                          />
                          <button type="button" onClick={() => onEdit(task)} className="min-w-0 flex-1 cursor-pointer text-left">
                            <div className="font-mono-num text-[11px] font-medium text-[var(--text-muted)]">
                              {fmtRange(task.dueTime ?? '09:00', durMin)}
                            </div>
                            <div className={`truncate text-xs font-bold sm:text-sm ${task.isCompleted ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                              {task.title}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5" data-testid="task-meta">
                              {[
                                hasConflict && (
                                  <span key="conflict" className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                    <AlertTriangle className="h-2.5 w-2.5" /> Trùng giờ
                                  </span>
                                ),
                                task.priority === 'HIGH' && (
                                  <span key="high" className="rounded-full bg-[var(--bg-surface)]/90 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                                    Quan trọng
                                  </span>
                                ),
                                <span key="cat" className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${style.badge}`}>
                                  {style.label}
                                </span>,
                              ]
                                .filter(Boolean)
                                .slice(0, 2)}
                            </div>
                          </button>
                        </div>

                        {!task.isCompleted && (
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <span className="font-mono-num inline-flex items-center gap-1 text-[10px] font-medium text-[var(--text-muted)]">
                              <Clock className="h-2.5 w-2.5" />
                              {fmtDurShort(durMin)}
                            </span>
                            <button
                              type="button"
                              data-attr="timeline-focus-start"
                              onClick={() => onFocusTask(task)}
                              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-contrast)] shadow-2xs transition-colors hover:bg-[var(--accent-hover)]"
                            >
                              <Play className="h-3 w-3 fill-current" />
                              <span>Tập trung</span>
                            </button>
                          </div>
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
