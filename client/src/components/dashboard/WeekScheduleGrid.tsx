import { Calendar, Clock, Plus, Star } from 'lucide-react';
import type { Task, TaskCategory } from '../../types/models';
import { addDaysToDate } from '../../utils/timeScheduleUtils';
import { AnimatedCheckbox } from '../ui';

interface WeekScheduleGridProps {
  startDate: string;
  tasks: Task[];
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onQuickCreateDate?: (date: string) => void;
}

const WEEK_CARD_TONE: Record<TaskCategory, string> = {
  WORK: 'border-[#BFDBFE] bg-[#EFF6FF]',
  STUDY: 'border-[#DDD6FE] bg-[#F5F3FF]',
  HEALTH: 'border-[#A7F3D0] bg-[#ECFDF5]',
  PERSONAL: 'border-[#FECDD3] bg-[#FFF1F2]',
};

export function WeekScheduleGrid({
  startDate,
  tasks,
  onToggle,
  onEdit,
  onQuickCreateDate,
}: WeekScheduleGridProps) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDaysToDate(startDate, i);
    const weekday = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'long' }).format(
      new Date(`${date}T12:00:00+07:00`)
    );
    const dayNum = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' }).format(
      new Date(`${date}T12:00:00+07:00`)
    );
    const dayTasks = tasks
      .filter((t) => t.dueDate === date)
      .sort((a, b) => (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99'));
    return { date, weekday, dayNum, isToday: i === 0, dayTasks };
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
          <Calendar className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>Lịch tuần 7 ngày</span>
        </span>
        <span className="font-mono-num rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-[11px]">
          {days[0].dayNum} – {days[6].dayNum}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-7">
        {days.map(({ date, weekday, dayNum, isToday, dayTasks }) => (
          <div
            key={date}
            className={`flex flex-col rounded-2xl border p-2.5 ${
              isToday ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]' : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
            }`}
          >
            <div className="mb-2 flex items-center justify-between gap-1 border-b border-[var(--border-hairline)] pb-2">
              <div className="min-w-0">
                <div className={`truncate text-xs font-bold capitalize ${isToday ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'}`}>
                  {weekday}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--text-muted)]">
                  {isToday ? `Hôm nay · ${dayNum}` : dayNum}
                </div>
              </div>
              {onQuickCreateDate && (
                <button
                  type="button"
                  onClick={() => onQuickCreateDate(date)}
                  aria-label={`Thêm việc ngày ${date}`}
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-hairline)] text-[var(--text-muted)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {dayTasks.length === 0 ? (
              <p className="py-4 text-center text-[11px] text-[var(--text-muted)]">Trống lịch</p>
            ) : (
              <div className="space-y-1.5">
                {dayTasks.slice(0, 6).map((task) => {
                  const tone = WEEK_CARD_TONE[task.category] ?? WEEK_CARD_TONE.WORK;
                  return (
                    <div key={task.id} className={`rounded-xl border p-2 ${tone}`}>
                      <div className="flex items-start gap-1.5">
                        <AnimatedCheckbox
                          checked={task.isCompleted}
                          label={`Hoàn thành ${task.title}`}
                          onChange={() => onToggle(task)}
                        />
                        <button type="button" onClick={() => onEdit(task)} className="min-w-0 flex-1 cursor-pointer text-left">
                          {task.dueTime && (
                            <div className="font-mono-num inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                              <Clock className="h-2.5 w-2.5 text-[var(--accent-primary)]" />
                              <span>{task.dueTime}</span>
                            </div>
                          )}
                          <div className={`line-clamp-2 text-[11px] font-semibold leading-snug ${task.isCompleted ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                            {task.title}
                          </div>
                        </button>
                        {task.isImportantDay && <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500" />}
                      </div>
                    </div>
                  );
                })}
                {dayTasks.length > 6 && (
                  <div className="font-mono-num px-1 text-[10px] text-[var(--text-muted)]">
                    +{dayTasks.length - 6} việc khác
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
