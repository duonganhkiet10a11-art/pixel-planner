import { Calendar, Clock, Plus, Star } from 'lucide-react';
import type { Task } from '../../types/models';
import { addDaysToDate } from '../../utils/timeScheduleUtils';
import { AnimatedCheckbox, LuxuryButton } from '../ui';

interface WeekScheduleGridProps {
  startDate: string;
  tasks: Task[];
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onQuickCreateDate?: (date: string) => void;
}

export function WeekScheduleGrid({
  startDate,
  tasks,
  onToggle,
  onEdit,
  onQuickCreateDate,
}: WeekScheduleGridProps) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDaysToDate(startDate, i);
    const label = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(`${date}T12:00:00+07:00`));

    const dayTasks = tasks
      .filter((t) => t.dueDate === date)
      .sort((a, b) => (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99'));

    return { date, label, isToday: i === 0, dayTasks };
  });

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Calendar className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          <span>Lịch tuần 7 ngày tới</span>
        </span>
        <span className="font-mono-num">
          {days[0].date} → {days[6].date}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {days.map(({ date, label, isToday, dayTasks }) => (
          <div
            key={date}
            className={`rounded-2xl border p-3 ${
              isToday
                ? 'border-[var(--accent-primary)]/45 bg-[var(--accent-soft)]/35'
                : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80'
            }`}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold capitalize text-[var(--text-primary)]">
                  {isToday ? `Hôm nay · ${label}` : label}
                </span>
                <span className="font-mono-num rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                  {dayTasks.length}
                </span>
              </div>
              {onQuickCreateDate && (
                <LuxuryButton
                  variant="ghost"
                  size="icon"
                  onClick={() => onQuickCreateDate(date)}
                  aria-label={`Thêm việc ngày ${date}`}
                  className="!min-h-[34px] !min-w-[34px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </LuxuryButton>
              )}
            </div>

            {dayTasks.length === 0 ? (
              <p className="py-2 text-[11px] text-[var(--text-muted)]">Chưa có công việc</p>
            ) : (
              <div className="space-y-1.5">
                {dayTasks.slice(0, 5).map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1.5"
                  >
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
                        className={`truncate text-xs font-medium ${
                          task.isCompleted ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {task.title}
                      </div>
                    </button>
                    {task.isImportantDay && (
                      <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500" />
                    )}
                    {task.dueTime && (
                      <span className="font-mono-num inline-flex shrink-0 items-center gap-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                        <Clock className="h-2.5 w-2.5" />
                        {task.dueTime}
                      </span>
                    )}
                  </div>
                ))}
                {dayTasks.length > 5 && (
                  <div className="font-mono-num px-1 text-[10px] text-[var(--text-muted)]">
                    +{dayTasks.length - 5} công việc khác
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
