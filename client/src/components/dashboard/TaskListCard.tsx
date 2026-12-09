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
import { Plus, Sparkles, Star } from 'lucide-react';
import type {
  BreakPreference,
  EnergyPeak,
  Profession,
  RepeatType,
  Task,
  TaskCategory,
  TaskPriority,
} from '../../types/models';
import { BentoCard } from '../ui';
import { QuickAddTaskBar } from './QuickAddTaskBar';
import { SortableTaskRow } from './SortableTaskRow';
import { TaskListToolbar, type ScheduleViewMode, type TaskViewDensity } from './TaskListToolbar';
import { TimeBlockTimeline } from './TimeBlockTimeline';
import { WeekScheduleGrid } from './WeekScheduleGrid';
import { WorkloadCapacityBar } from './WorkloadCapacityBar';

export type TaskFilterTab = 'ALL' | 'PENDING' | 'IMPORTANT' | 'DONE';
export type { TaskViewDensity };

interface TaskListCardProps {
  tasks: Task[];
  defaultDate: string;
  profession?: Profession;
  customRoleTitle?: string | null;
  energyPeak?: EnergyPeak;
  breakPreference?: BreakPreference;
  dailyFocusGoal?: number;
  dailyBriefingNote?: string;
  workStartHour?: string;
  workEndHour?: string;
  viewMode?: ScheduleViewMode;
  onChangeViewMode?: (mode: ScheduleViewMode) => void;
  schedulingAi?: boolean;
  highlightedTaskIds?: string[];
  onAiSchedule?: () => Promise<void>;
  onOpenDailyRitual?: () => void;
  onFocusTask?: (task: Task) => void;
  onQuickCreateDate?: (date: string) => void;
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
  energyPeak = 'MORNING',
  breakPreference = 'DEEP_50_10',
  dailyFocusGoal = 4,
  dailyBriefingNote,
  workStartHour = '09:00',
  workEndHour = '18:00',
  viewMode: controlledViewMode,
  onChangeViewMode,
  schedulingAi = false,
  highlightedTaskIds = [],
  onAiSchedule,
  onOpenDailyRitual,
  onFocusTask,
  onQuickCreateDate,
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
  const [internalViewMode, setInternalViewMode] = useState<ScheduleViewMode>('list');
  const viewMode = controlledViewMode ?? internalViewMode;
  const setViewMode = (next: ScheduleViewMode) => {
    setInternalViewMode(next);
    onChangeViewMode?.(next);
  };
  const [busyId, setBusyId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } })
  );

  const futureTasksCount = tasks.filter((t) => t.dueDate > defaultDate).length;
  const scopedTasks = tasks.filter(
    (t) => t.dueDate === defaultDate || (t.dueDate < defaultDate && !t.isCompleted)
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
    <BentoCard hoverable={false} spotlight={false} padding="none" className="flex flex-col gap-3 p-4 sm:p-5">
      <TaskListToolbar
        completedCount={completedCount}
        totalCount={scopedTasks.length}
        futureTasksCount={futureTasksCount}
        viewMode={viewMode}
        density={density}
        schedulingAi={schedulingAi}
        tasksToExport={scopedTasks.length > 0 ? scopedTasks : tasks}
        onChangeViewMode={setViewMode}
        onChangeDensity={setDensity}
        onAiSchedule={onAiSchedule}
        onOpenDailyRitual={onOpenDailyRitual}
      />

      <WorkloadCapacityBar
        tasks={scopedTasks}
        dailyFocusGoal={dailyFocusGoal}
        energyPeak={energyPeak}
        breakPreference={breakPreference}
        workStartHour={workStartHour}
        workEndHour={workEndHour}
      />

      <QuickAddTaskBar
        defaultDate={defaultDate}
        profession={profession}
        customRoleTitle={customRoleTitle}
        onTypingChange={onTypingChange}
        onCreate={onCreate}
      />

      {viewMode === 'timeline' ? (
        <TimeBlockTimeline
          tasks={scopedTasks}
          energyPeak={energyPeak}
          breakPreference={breakPreference}
          dailyBriefingNote={dailyBriefingNote}
          onToggle={(t) => void handleToggle(t)}
          onEdit={onEdit}
          onFocusTask={(t) => onFocusTask?.(t)}
        />
      ) : viewMode === 'week' ? (
        <WeekScheduleGrid
          startDate={defaultDate}
          tasks={tasks}
          onToggle={(t) => void handleToggle(t)}
          onEdit={onEdit}
          onQuickCreateDate={onQuickCreateDate}
        />
      ) : (
        <>
          <div className="relative grid grid-cols-2 items-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1 sm:flex sm:flex-wrap sm:gap-1.5">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(tab.id)}
                  className={`tactile-btn relative min-h-[44px] whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold active:scale-[0.98] sm:min-h-[36px] sm:px-3.5 ${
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
                  <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
                    {tab.hasStar && <Star className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />}
                    <span>{tab.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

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
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={filteredTasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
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
                        onFocusTask={onFocusTask}
                      />
                    </motion.div>
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </>
      )}

      {onQuickCreateDate && (
        <button
          type="button"
          data-attr="quick-add-timeblock"
          onClick={() => onQuickCreateDate(defaultDate)}
          className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[#D9CFC2] bg-[#FAF8F5] text-xs font-semibold text-[#6E655F] transition-colors hover:border-[#D96B43] hover:text-[#D96B43]"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm khung thời gian</span>
        </button>
      )}
    </BentoCard>
  );
});
