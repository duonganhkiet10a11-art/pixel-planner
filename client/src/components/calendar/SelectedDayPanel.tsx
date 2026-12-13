import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Clock, Crown, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getStudioCopy } from '../../i18n/studioCopy';
import type { Task } from '../../types/models';
import { AnimatedCheckbox, BentoCard, ShimmerButton, SpotlightBadge } from '../ui';

interface SelectedDayPanelProps {
  selectedDate: string;
  tasks: Task[];
  onOpenCreateForDate: (date: string) => void;
  onToggleTask: (task: Task) => Promise<void>;
  onEditTask: (task: Task) => void;
  onDeleteTask: (id: string) => Promise<void>;
}

const CATEGORY_META: Record<Task['category'], { label: string; dot: string }> = {
  WORK: { label: 'Công việc', dot: 'bg-sky-400' },
  STUDY: { label: 'Học tập', dot: 'bg-violet-400' },
  HEALTH: { label: 'Sức khỏe', dot: 'bg-emerald-400' },
  PERSONAL: { label: 'Cá nhân', dot: 'bg-rose-400' },
};

export function SelectedDayPanel({
  selectedDate,
  tasks,
  onOpenCreateForDate,
  onToggleTask,
  onEditTask,
  onDeleteTask,
}: SelectedDayPanelProps) {
  const { lang, intlLocale } = useTranslation();
  const cal = getStudioCopy(lang).calendar;
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 12, filter: 'blur(4px)' },
        {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.36,
          ease: 'power3.out',
        }
      );
    }, el);
    return () => ctx.revert();
  }, [selectedDate]);

  const formattedDate = new Intl.DateTimeFormat(intlLocale, {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${selectedDate}T12:00:00+07:00`));

  const importantList = tasks.filter((t) => t.isImportantDay);
  const regularList = tasks.filter((t) => !t.isImportantDay);

  return (
    <BentoCard hoverable={false} className="space-y-4">
      <div ref={panelRef} className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium capitalize text-[var(--text-muted)]">
              {formattedDate}
            </div>
            <h3 className="font-mono-num mt-0.5 text-lg font-bold text-[var(--text-primary)]">
              {selectedDate}
            </h3>
          </div>

          <ShimmerButton
            onClick={() => onOpenCreateForDate(selectedDate)}
            className="px-3.5 py-2 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            {cal.addDayBtn}
          </ShimmerButton>
        </div>

        {tasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center">
            <Sparkles className="mx-auto h-5 w-5 text-[var(--accent-primary)] opacity-80" />
            <p className="mt-2 text-xs font-semibold text-[var(--text-secondary)]">
              {cal.emptyTitle}
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              {cal.emptySub}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {importantList.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                  <Crown className="h-3.5 w-3.5" />
                  Ngày quan trọng ({importantList.length})
                </div>
                {importantList.map((task) => (
                  <DayTaskRow
                    key={task.id}
                    task={task}
                    onToggle={onToggleTask}
                    onEdit={onEditTask}
                    onDelete={onDeleteTask}
                  />
                ))}
              </div>
            )}

            {regularList.length > 0 && (
              <div className="space-y-2">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Lịch trình trong ngày ({regularList.length})
                </div>
                {regularList.map((task) => (
                  <DayTaskRow
                    key={task.id}
                    task={task}
                    onToggle={onToggleTask}
                    onEdit={onEditTask}
                    onDelete={onDeleteTask}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </BentoCard>
  );
}

function DayTaskRow({
  task,
  onToggle,
  onEdit,
  onDelete,
}: {
  task: Task;
  onToggle: (task: Task) => Promise<void>;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const cat = CATEGORY_META[task.category];
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/90 px-3 py-2.5">
      <AnimatedCheckbox
        checked={task.isCompleted}
        label={`Hoàn thành ${task.title}`}
        onChange={() => void onToggle(task)}
      />
      <div className="min-w-0 flex-1">
        <div
          className={`truncate text-xs font-semibold ${
            task.isCompleted
              ? 'line-through text-[var(--text-muted)]'
              : 'text-[var(--text-primary)]'
          }`}
        >
          {task.title}
        </div>
        <div className="mt-1 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
          <SpotlightBadge tone="neutral" className="px-2 py-0 text-[10px]">
            <span className={`h-1.5 w-1.5 rounded-full ${cat.dot}`} />
            {cat.label}
          </SpotlightBadge>
          {task.dueTime && (
            <span className="font-mono-num inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {task.dueTime}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onEdit(task)}
          aria-label={`Sửa ${task.title}`}
          className="tactile-btn tactile-btn-ghost flex h-11 w-11 items-center justify-center rounded-xl hover:text-[var(--accent-primary)] active:scale-[0.98] sm:h-8 sm:w-8"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => void onDelete(task.id)}
          aria-label={`Xóa ${task.title}`}
          className="tactile-btn tactile-btn-danger flex h-11 w-11 items-center justify-center rounded-xl active:scale-[0.98] sm:h-8 sm:w-8"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
