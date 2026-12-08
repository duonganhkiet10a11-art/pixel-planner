import { memo, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { motion } from 'framer-motion';
import { Sparkles, Star, Wand2 } from 'lucide-react';
import type { Profession, RepeatType, Task, TaskCategory, TaskPriority } from '../../types/models';
import { BentoCard, SpotlightBadge } from '../ui';
import { QuickAddTaskBar } from './QuickAddTaskBar';
import { SortableTaskRow } from './SortableTaskRow';

export type TaskFilterTab = 'ALL' | 'PENDING' | 'IMPORTANT' | 'DONE';
export type TaskViewDensity = 'compact' | 'comfort';

interface TaskListCardProps {
  tasks: Task[];
  defaultDate: string;
  profession?: Profession;
  customRoleTitle?: string | null;
  schedulingAi?: boolean;
  highlightedTaskIds?: string[];
  onAiSchedule?: () => Promise<void>;
  onTypingChange: (typing: boolean) => void;
  onCreate: (payload: {
    title: string;
    description: string | null;
    category: TaskCategory;
    priority: TaskPriority;
    dueDate: string;
    dueTime: string | null;
    isImportantDay: boolean;
    repeatType: RepeatType;
  }) => Promise<void>;
  onToggle: (task: Task) => Promise<void>;
  onToggleImportant: (task: Task) => Promise<void>;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => Promise<void>;
  onReorder: (nextOrderedTasks: Task[]) => Promise<void>;
}

const FILTER_TABS: { id: TaskFilterTab; label: string; hasStar?: boolean }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'PENDING', label: 'Chưa xong' },
  { id: 'IMPORTANT', label: 'Quan trọng', hasStar: true },
  { id: 'DONE', label: 'Đã xong' },
];

export const TaskListCard = memo(function TaskListCard({
  tasks,
  defaultDate,
  profession,
  customRoleTitle,
  schedulingAi = false,
  highlightedTaskIds = [],
  onAiSchedule,
  onTypingChange,
  onCreate,
  onToggle,
  onToggleImportant,
  onEdit,
  onDelete,
  onReorder,
}: TaskListCardProps) {
  const [filter, setFilter] = useState<TaskFilterTab>('ALL');
  const [density, setDensity] = useState<TaskViewDensity>('compact');
  const [busyId, setBusyId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } })
  );

  // Tab "Hôm nay" strictly hides future tasks (dueDate > defaultDate), which belong in "Lịch"
  const futureTasksCount = tasks.filter((t) => t.dueDate > defaultDate).length;
  const scopedTasks = tasks.filter(
    (t) =>
      t.dueDate === defaultDate || (t.dueDate < defaultDate && !t.isCompleted)
  );

  const filteredTasks = scopedTasks.filter((task) => {
    if (filter === 'PENDING') return !task.isCompleted;
    if (filter === 'IMPORTANT') return task.isImportantDay;
    if (filter === 'DONE') return task.isCompleted;
    return true;
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = tasks.findIndex((t) => t.id === active.id);
    const newIndex = tasks.findIndex((t) => t.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(tasks, oldIndex, newIndex).map((t, idx) => ({
      ...t,
      orderIndex: idx,
    }));
    void onReorder(reordered);
  };

  const handleToggle = async (task: Task) => {
    setBusyId(task.id);
    try {
      await onToggle(task);
    } finally {
      setBusyId(null);
    }
  };

  const completedCount = scopedTasks.filter((t) => t.isCompleted).length;

  return (
    <BentoCard hoverable={false} padding="none" className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="font-display truncate text-base font-bold leading-snug text-[var(--text-primary)] sm:text-lg">
            Lịch trình hôm nay
          </h2>
          <SpotlightBadge tone="accent" className="font-mono-num shrink-0 whitespace-nowrap">
            {completedCount}/{scopedTasks.length}
          </SpotlightBadge>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Chế độ hiển thị danh sách"
            className="inline-flex shrink-0 items-center rounded-xl bg-[#F3EFEA] p-0.5 text-[11px] font-medium"
          >
            {(
              [
                { id: 'compact', label: 'Gọn' },
                { id: 'comfort', label: 'Chi tiết' },
              ] as const
            ).map((item) => {
              const active = density === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDensity(item.id)}
                  className={`min-h-[44px] whitespace-nowrap rounded-lg px-3 py-0.5 transition-colors sm:min-h-[34px] ${
                    active
                      ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {onAiSchedule && (
            <button
              type="button"
              disabled={schedulingAi}
              onClick={() => void onAiSchedule()}
              className="inline-flex min-h-[44px] max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[36px]"
            >
              <Wand2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
              <span>{schedulingAi ? 'Đang xếp...' : 'AI Sắp xếp lịch hôm nay'}</span>
            </button>
          )}

          {futureTasksCount > 0 && (
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              +{futureTasksCount} ở tab Lịch
            </span>
          )}
        </div>
      </div>

      {/* Expandable Quick-Add Task Bar */}
      <QuickAddTaskBar
        defaultDate={defaultDate}
        profession={profession}
        customRoleTitle={customRoleTitle}
        onTypingChange={onTypingChange}
        onCreate={onCreate}
      />

      {/* Sliding Filter Tabs */}
      <div className="relative flex flex-wrap items-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/65 p-1 sm:gap-1.5">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`relative min-h-[44px] flex-1 whitespace-nowrap rounded-xl px-2 py-1 text-[11px] font-semibold transition-colors duration-150 sm:min-h-[34px] sm:flex-initial sm:px-3 sm:text-xs ${
                active
                  ? 'text-[var(--accent-contrast)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="task-filter-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-[var(--accent-primary)] shadow-xs"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {tab.hasStar && <Star className="h-3 w-3" strokeWidth={1.6} />}
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Drag & Drop Sortable Task List */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-10 text-center">
          <Sparkles className="mx-auto h-6 w-6 text-[var(--accent-primary)] opacity-80" />
          <p className="mt-2 text-sm font-semibold text-[var(--text-secondary)]">
            Chưa có công việc trong mục này
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Thử chuyển bộ lọc hoặc thêm nhanh một đầu việc phía trên.
          </p>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={filteredTasks.map((t) => t.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75">
              {filteredTasks.map((task) => (
                <motion.div
                  key={task.id}
                  layout="position"
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                >
                  <SortableTaskRow
                    task={task}
                    density={density}
                    todayDate={defaultDate}
                    isBusy={busyId === task.id}
                    isRecentlyMutated={highlightedTaskIds.includes(task.id)}
                    dragDisabled={filter !== 'ALL'}
                    onToggle={(t) => void handleToggle(t)}
                    onToggleImportant={(t) => void onToggleImportant(t)}
                    onEdit={onEdit}
                    onDelete={(id) => void onDelete(id)}
                  />
                </motion.div>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </BentoCard>
  );
});
