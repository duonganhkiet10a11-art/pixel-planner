import { useState, type ReactNode } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, Clock, GripVertical, Pencil, Play, Repeat, Star, Trash2 } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import type { Task } from '../../types/models';
import { AnimatedCheckbox } from '../ui';
import { SwipeableTaskShell } from './SwipeableTaskShell';

interface SortableTaskRowProps {
  task: Task;
  staggerIndex?: number;
  density?: 'compact' | 'comfort';
  todayDate?: string;
  isBusy: boolean;
  isRecentlyMutated?: boolean;
  dragDisabled?: boolean;
  onToggle: (task: Task) => void;
  onToggleImportant: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
  onFocusTask?: (task: Task) => void;
}

const CATEGORY_BADGES: Record<Task['category'], string> = {
  WORK: 'bg-sky-500/8 text-sky-700 border-sky-500/20',
  STUDY: 'bg-violet-500/8 text-violet-700 border-violet-500/20',
  HEALTH: 'bg-emerald-500/8 text-emerald-700 border-emerald-500/20',
  PERSONAL: 'bg-rose-500/8 text-rose-700 border-rose-500/20',
};

const PRIORITY_DOT: Record<Task['priority'], string> = {
  HIGH: 'bg-rose-400',
  MEDIUM: 'bg-amber-400',
  LOW: 'bg-emerald-400',
};

export function SortableTaskRow({
  task,
  staggerIndex = 0,
  density = 'compact',
  todayDate,
  isBusy,
  isRecentlyMutated = false,
  dragDisabled = false,
  onToggle,
  onToggleImportant,
  onEdit,
  onDelete,
  onFocusTask,
}: SortableTaskRowProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, disabled: dragDisabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const catLabel = t.common.categories[task.category];
  const catBadgeClass = CATEGORY_BADGES[task.category];
  const isCompact = density === 'compact';
  const showDate = !isCompact || (todayDate ? task.dueDate !== todayDate : true) || expanded;

  const chips: Array<{ key: string; node: ReactNode }> = [];
  if (task.dueTime) {
    chips.push({
      key: 'time',
      node: (
        <span
          className={`font-mono-num inline-flex items-center gap-1 ${
            isRecentlyMutated
              ? 'rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-semibold text-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40'
              : ''
          }`}
        >
          <Clock className="h-3 w-3" strokeWidth={1.6} />
          {task.dueTime}
        </span>
      ),
    });
  }
  if (showDate) {
    chips.push({
      key: 'date',
      node: (
        <span className="font-mono-num inline-flex items-center gap-1">
          <Calendar className="h-3 w-3" strokeWidth={1.6} />
          {task.dueDate}
        </span>
      ),
    });
  }
  chips.push({
    key: 'cat',
    node: (
      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${catBadgeClass}`}>
        {catLabel}
      </span>
    ),
  });
  if (task.repeatType !== 'NONE') {
    chips.push({
      key: 'repeat',
      node: (
        <span title={`Lặp: ${task.repeatType}`} className="inline-flex items-center gap-1">
          <Repeat className="h-3 w-3" strokeWidth={1.6} />
          {expanded && <span>{task.repeatType}</span>}
        </span>
      ),
    });
  }
  // Keep at most 1–2 secondary labels; the full set is revealed when the card is expanded.
  const visibleChips = expanded ? chips : chips.slice(0, 2);

  const metaItems = (
    <div
      data-testid="task-meta"
      className={`flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] ${
        isCompact ? 'flex-wrap md:flex-nowrap md:shrink-0' : 'mt-1.5 flex-wrap gap-2'
      }`}
    >
      {visibleChips.map((c) => (
        <span key={c.key} className="contents">{c.node}</span>
      ))}
    </div>
  );
  const rowInner = (
    <div
      ref={setNodeRef}
      style={style}
      className={`group flex items-start gap-2 transition-colors duration-200 ${
        isCompact ? 'px-3 py-2.5' : 'px-3.5 py-3.5 sm:px-4'
      } ${isRecentlyMutated ? 'agent-mutated-row' : ''} ${
        isDragging
          ? 'relative z-20 bg-[var(--surface-elevated)] shadow-md ring-1 ring-[var(--accent-primary)]/40'
          : task.isCompleted
            ? 'bg-[var(--surface-elevated)]/40 opacity-60'
            : 'bg-[var(--bg-surface)] hover:bg-[var(--surface-elevated)]'
      }`}
    >
      <div className="shrink-0 sm:pt-0.5">
        <AnimatedCheckbox
          checked={task.isCompleted}
          disabled={isBusy}
          label={`Hoàn thành ${task.title}`}
          onChange={() => onToggle(task)}
        />
      </div>

      {!dragDisabled && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Kéo để sắp xếp"
          className="flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-[var(--text-muted)] opacity-45 transition-opacity hover:opacity-100 active:cursor-grabbing sm:mt-0.5 sm:h-6 sm:w-5"
        >
          <GripVertical className="h-3.5 w-3.5" strokeWidth={1.6} />
        </button>
      )}

      <div
        className="animate-stagger-item min-w-0 flex-1"
        style={{ animationDelay: `${Math.min(staggerIndex, 8) * 35}ms` }}
      >
        <div className="flex items-start justify-between gap-2">
          <div
            onClick={task.description ? () => setExpanded((v) => !v) : undefined}
            className={`min-w-0 flex-1 ${
              isCompact
                ? 'flex flex-col gap-1.5 2xl:flex-row 2xl:items-center 2xl:justify-between 2xl:gap-3'
                : ''
            } ${task.description ? 'cursor-pointer' : ''}`}
          >
            <div className="min-w-0 flex items-center gap-1.5 pt-2 sm:pt-0">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_DOT[task.priority]}`}
                title={`Ưu tiên: ${task.priority}`}
              />
              <span
                className="min-w-0 flex-1 break-words line-clamp-2 pr-2"
              >
                <span
                  className={`break-words text-sm font-medium leading-[1.6] transition-colors duration-300 ${
                    task.isCompleted
                      ? 'text-[var(--text-muted)] line-through decoration-[1.5px]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {task.title}
                </span>
              </span>
              {task.isImportantDay && (
                <Star
                  className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500"
                  strokeWidth={1.6}
                />
              )}
            </div>

            {isCompact && metaItems}
          </div>

          {/* Mobile: 1-tap Focus + Swipe; Desktop: hover-reveal 4-button toolbar */}
          <div className="relative flex shrink-0 items-center gap-1">
            {onFocusTask && !task.isCompleted && (
              <button
                type="button"
                onClick={() => onFocusTask(task)}
                aria-label={`${t.workspace.schedule.focusBtn} ${task.title}`}
                className="tactile-btn tactile-btn-ghost flex h-9 w-9 items-center justify-center rounded-xl text-[var(--accent-primary)] md:hidden"
              >
                <Play className="h-3.5 w-3.5 fill-current" strokeWidth={1.7} />
              </button>
            )}

            <div className="hidden items-center gap-1 transition-all duration-200 md:flex md:translate-x-1 md:opacity-0 md:group-hover:translate-x-0 md:group-hover:opacity-100 md:focus-within:translate-x-0 md:focus-within:opacity-100">
              {onFocusTask && !task.isCompleted && (
                <button
                  type="button"
                  onClick={() => onFocusTask(task)}
                  aria-label={`${t.workspace.schedule.focusBtn} ${task.title}`}
                  title={t.workspace.schedule.focusBtn}
                  data-attr="taskrow-focus-open"
                  className="tactile-btn tactile-btn-ghost flex h-8 w-8 items-center justify-center rounded-xl text-[var(--accent-primary)] active:scale-[0.98]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" strokeWidth={1.7} />
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleImportant(task)}
                aria-label={task.title}
                className="tactile-btn tactile-btn-ghost flex h-8 w-8 items-center justify-center rounded-xl active:scale-[0.98]"
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    task.isImportantDay ? 'fill-amber-400 text-amber-500' : ''
                  }`}
                  strokeWidth={1.7}
                />
              </button>
              <button
                type="button"
                onClick={() => onEdit(task)}
                aria-label={`${t.common.edit} ${task.title}`}
                className="tactile-btn tactile-btn-ghost flex h-8 w-8 items-center justify-center rounded-xl hover:text-[var(--accent-primary)] active:scale-[0.98]"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                onClick={() => onDelete(task.id)}
                aria-label={`${t.common.delete} ${task.title}`}
                className="tactile-btn tactile-btn-danger flex h-8 w-8 items-center justify-center rounded-xl active:scale-[0.98]"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            </div>
          </div>
        </div>

        {task.description && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="mt-1 flex min-h-[44px] w-full min-w-0 items-center text-left text-xs transition-colors sm:block sm:min-h-0"
          >
            <span
              className={
                expanded
                  ? 'block w-full whitespace-pre-wrap break-words leading-relaxed text-[var(--text-secondary)]'
                  : 'block w-full truncate text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }
            >
              {task.description}
            </span>
          </button>
        )}

        {!isCompact && metaItems}
      </div>
    </div>
  );

  return (
    <SwipeableTaskShell
      isCompleted={task.isCompleted}
      onSwipeFocus={() => (onFocusTask && !task.isCompleted ? onFocusTask(task) : onToggle(task))}
      onSwipeDelete={() => onDelete(task.id)}
    >
      {rowInner}
    </SwipeableTaskShell>
  );
}
