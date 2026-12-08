import { useState } from 'react';
import {
  Calendar,
  Clock,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Task } from '../types/models';
import { AnimatedCheckbox, BentoCard, ShimmerButton, SpotlightBadge } from './ui';

interface BentoTaskCardProps {
  tasks: Task[];
  onToggle: (task: Task) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenCreate: () => void;
}

const CATEGORY_LABELS: Record<Task['category'], string> = {
  WORK: 'Công việc',
  STUDY: 'Học tập',
  HEALTH: 'Sức khỏe',
  PERSONAL: 'Cá nhân',
};

const PRIORITY_TONE: Record<
  Task['priority'],
  'warning' | 'accent' | 'neutral'
> = {
  HIGH: 'warning',
  MEDIUM: 'accent',
  LOW: 'neutral',
};

export function BentoTaskCard({
  tasks,
  onToggle,
  onDelete,
  onOpenCreate,
}: BentoTaskCardProps) {
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'DONE'>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const progress =
    tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const filteredTasks = tasks.filter((task) => {
    if (filter === 'PENDING') return !task.isCompleted;
    if (filter === 'DONE') return task.isCompleted;
    return true;
  });

  const handleToggle = async (task: Task) => {
    setBusyId(task.id);
    try {
      await onToggle(task);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <BentoCard hoverable={false} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
              Nhịp Độ Hôm Nay
            </h2>
            <SpotlightBadge tone="accent" className="font-mono-num">
              {completedCount}/{tasks.length}
            </SpotlightBadge>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Sắp xếp tinh gọn · Hoàn thành từng việc một cách thư thái
          </p>
        </div>

        <ShimmerButton onClick={onOpenCreate} className="px-3.5 py-2 text-xs">
          <Plus className="h-4 w-4" />
          Thêm việc mới
        </ShimmerButton>
      </div>

      {/* Minimalist Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
          <span>Tiến độ trong ngày</span>
          <span className="font-mono-num font-semibold text-[var(--accent-primary)]">
            {progress}%
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--accent-soft)]">
          <div
            style={{ width: `${progress}%` }}
            className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-500 ease-out"
          />
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/60 p-1 w-fit">
        {(
          [
            { id: 'ALL', label: 'Tất cả' },
            { id: 'PENDING', label: 'Chưa xong' },
            { id: 'DONE', label: 'Đã xong' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
              filter === tab.id
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="space-y-2.5">
        {filteredTasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-8 text-center">
            <Sparkles className="mx-auto h-6 w-6 text-[var(--accent-primary)] opacity-75" />
            <p className="mt-2 text-sm font-medium text-[var(--text-secondary)]">
              Không gian thật thoáng đãng
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Thêm một đầu việc mới để bắt đầu nhịp làm việc hiệu quả.
            </p>
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className={`group flex items-start gap-3.5 rounded-2xl border p-4 transition-all duration-200 ${
                task.isCompleted
                  ? 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/40 opacity-70'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/90 hover:border-[var(--border-strong)] hover:shadow-sm'
              }`}
            >
              <div className="pt-0.5">
                <AnimatedCheckbox
                  checked={task.isCompleted}
                  disabled={busyId === task.id}
                  label={`Đánh dấu ${task.title}`}
                  onChange={() => void handleToggle(task)}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-sm font-semibold transition-all ${
                      task.isCompleted
                        ? 'line-through text-[var(--text-muted)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {task.title}
                  </span>
                  {task.isImportantDay && (
                    <SpotlightBadge tone="warning">Quan trọng</SpotlightBadge>
                  )}
                </div>

                {task.description && (
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {task.description}
                  </p>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                  <SpotlightBadge tone={PRIORITY_TONE[task.priority]}>
                    {CATEGORY_LABELS[task.category]} · {task.priority}
                  </SpotlightBadge>
                  <span className="inline-flex items-center gap-1 font-mono-num">
                    <Calendar className="h-3 w-3" />
                    {task.dueDate}
                  </span>
                  {task.dueTime && (
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <Clock className="h-3 w-3" />
                      {task.dueTime}
                    </span>
                  )}
                  {task.repeatType !== 'NONE' && (
                    <span className="inline-flex items-center gap-1">
                      <Repeat className="h-3 w-3" />
                      {task.repeatType}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void onDelete(task.id)}
                aria-label={`Xóa ${task.title}`}
                className="rounded-xl p-1.5 text-[var(--text-muted)] opacity-60 transition-all hover:bg-rose-500/10 hover:text-rose-500 group-hover:opacity-100"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </BentoCard>
  );
}
