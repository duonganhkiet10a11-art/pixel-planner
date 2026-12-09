import { CalendarHeart, Star } from 'lucide-react';
import type { Task } from '../../types/models';
import { getVietnamToday } from '../../utils/dateTime';
import { BentoCard, SpotlightBadge } from '../ui';

interface ImportantCountdownCardProps {
  importantTasks: Task[];
  maxItems?: number;
  onOpenCalendar?: () => void;
  onSelectDate?: (date: string) => void;
}

function getDaysRemaining(targetDate: string, todayDate: string): number {
  const [ty, tm, td] = todayDate.split('-').map(Number);
  const [y, m, d] = targetDate.split('-').map(Number);
  const start = Date.UTC(ty, tm - 1, td);
  const end = Date.UTC(y, m - 1, d);
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function formatCountdownLabel(days: number): string {
  if (days <= 0) return 'Hôm nay';
  if (days === 1) return 'Ngày mai';
  return `Còn ${days} ngày`;
}

export function ImportantCountdownCard({
  importantTasks,
  maxItems = 3,
  onOpenCalendar,
  onSelectDate,
}: ImportantCountdownCardProps) {
  const today = getVietnamToday();
  const visibleItems = importantTasks.slice(0, maxItems);

  return (
    <BentoCard padding="none" className="space-y-2.5 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarHeart className="h-4 w-4 text-[var(--accent-primary)]" />
          <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
            Ngày Quan Trọng Sắp Tới
          </h3>
        </div>
        {onOpenCalendar && (
          <button
            type="button"
            onClick={onOpenCalendar}
            className="inline-flex min-h-[44px] items-center justify-end px-2 text-xs font-medium text-[var(--accent-primary)] hover:underline sm:min-h-[32px]"
          >
            Xem lịch
          </button>
        )}
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] p-3 text-center text-xs text-[var(--text-muted)]">
          Chưa có sự kiện quan trọng nào sắp tới. Ghim ngôi sao khi tạo việc để đếm ngược.
        </div>
      ) : (
        <div className="space-y-1.5">
          {visibleItems.map((task) => {
            const diff = getDaysRemaining(task.dueDate, today);
            return (
              <div
                key={task.id}
                onClick={onSelectDate ? () => onSelectDate(task.dueDate) : undefined}
                className={`flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 px-3 py-2 ${
                  onSelectDate
                    ? 'cursor-pointer transition-colors hover:border-[var(--accent-primary)]'
                    : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
                    <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {task.title}
                    </span>
                  </div>
                  <div className="font-mono-num mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {task.dueDate}
                    {task.dueTime ? ` · ${task.dueTime}` : ''}
                  </div>
                </div>

                <SpotlightBadge
                  tone={diff <= 1 ? 'warning' : 'accent'}
                  className="font-mono-num shrink-0"
                >
                  {formatCountdownLabel(diff)}
                </SpotlightBadge>
              </div>
            );
          })}
        </div>
      )}
    </BentoCard>
  );
}
