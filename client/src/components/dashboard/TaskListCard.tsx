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
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { motion } from 'framer-motion';
import { Sparkles, Star } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import type { BreakPreference, EnergyPeak, PlanTier, Profession, Task, UserSetting } from '../../types/models';
import { areSamplesDismissed, buildSampleTasks, dismissSampleTasks } from '../../utils/sampleTasks';
import { addDaysToDate, isCrossMidnightShift, parseMinutes } from '../../utils/timeScheduleUtils';
import { BentoCard } from '../ui';
import { MobileWorkspaceView } from './MobileWorkspaceView';
import { OverdueRescueBar } from './OverdueRescueBar';
import { ShiftBriefingCard } from './ShiftBriefingCard';
import { SortableTaskRow } from './SortableTaskRow';
import { SchedulePageHeader, TaskListToolbar, type ScheduleViewMode, type TaskViewDensity } from './TaskListToolbar';
import { TimeBlockTimeline } from './TimeBlockTimeline';
import { WeeklyPlannerView } from './WeeklyPlannerView';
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
  settings?: UserSetting;
  viewMode?: ScheduleViewMode;
  onChangeViewMode?: (mode: ScheduleViewMode) => void;
  highlightedTaskIds?: string[];
  canMultiDayAutoSchedule?: boolean;
  canExportReport?: boolean;
  overdueCount?: number;
  onRescheduleOverdue?: () => Promise<void>;
  onOpenWeeklyRecap?: () => void;
  onMultiDayAutoSchedule?: () => void;
  onExportReport?: () => void;
  onOpenPlanUpgrade?: (plan?: PlanTier) => void;
  onFocusTask?: (task: Task) => void;
  onQuickCreateDate?: (date: string) => void;
  onOpenBrainDump?: () => void;
  onOpenAi?: () => void;
  onToggle: (task: Task) => Promise<void>;
  onToggleImportant: (task: Task) => Promise<void>;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => Promise<void>;
  onReorder: (nextOrderedTasks: Task[]) => Promise<void>;
  onRescheduleTask?: (task: Task, nextDueTime: string, nextDurationMin: number) => void;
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
  energyPeak = 'MORNING',
  breakPreference = 'DEEP_50_10',
  dailyFocusGoal = 4,
  dailyBriefingNote,
  workStartHour = '09:00',
  workEndHour = '18:00',
  settings,
  viewMode: controlledViewMode,
  onChangeViewMode,
  highlightedTaskIds = [],
  canMultiDayAutoSchedule = false,
  canExportReport = false,
  overdueCount = 0,
  onRescheduleOverdue,
  onOpenWeeklyRecap,
  onMultiDayAutoSchedule,
  onExportReport,
  onOpenPlanUpgrade,
  onFocusTask,
  onQuickCreateDate,
  onOpenBrainDump,
  onOpenAi,
  onToggle,
  onToggleImportant,
  onEdit,
  onDelete,
  onReorder,
  onRescheduleTask,
}: TaskListCardProps) {
  const { t } = useTranslation();
  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [filter, setFilter] = useState<TaskFilterTab>('ALL');
  const [density, setDensity] = useState<TaskViewDensity>('compact');
  const [samplesDismissed, setSamplesDismissed] = useState(() => areSamplesDismissed());
  const [sampleDoneIds, setSampleDoneIds] = useState<string[]>([]);
  const viewMode = controlledViewMode ?? 'timeline';

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } })
  );

  const isSampleMode = tasks.length === 0 && !samplesDismissed;
  const effectiveTasks = isSampleMode
    ? buildSampleTasks(defaultDate).map((s) => ({ ...s, isCompleted: sampleDoneIds.includes(s.id) }))
    : tasks;

  const crossMidnight = isCrossMidnightShift(workStartHour, workEndHour);
  const nextDate = addDaysToDate(selectedDate, 1);
  const endLimitMin = parseMinutes(workEndHour) ?? 360;

  const scopedTasks = effectiveTasks.filter((t) => {
    if (t.dueDate === selectedDate) return true;
    if (selectedDate === defaultDate && t.dueDate < defaultDate && !t.isCompleted) return true;
    if (crossMidnight && t.dueDate === nextDate) {
      const m = parseMinutes(t.dueTime);
      return m !== null && m <= endLimitMin;
    }
    return false;
  });

  const filteredTasks = scopedTasks.filter((task) => {
    if (filter === 'PENDING') return !task.isCompleted;
    if (filter === 'IMPORTANT') return task.isImportantDay;
    if (filter === 'DONE') return task.isCompleted;
    return true;
  });

  const handleDismissSamples = () => {
    dismissSampleTasks();
    setSamplesDismissed(true);
  };

  const handleToggle = async (task: Task) => {
    if (isSampleMode) {
      setSampleDoneIds((prev) => (prev.includes(task.id) ? prev.filter((x) => x !== task.id) : [...prev, task.id]));
      return;
    }
    await onToggle(task);
  };

  const handleEditOrAdd = (task: Task) => {
    if (isSampleMode) {
      onQuickCreateDate?.(selectedDate);
      return;
    }
    onEdit(task);
  };

  const handleDelete = async (id: string) => {
    if (isSampleMode) {
      handleDismissSamples();
      return;
    }
    await onDelete(id);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (isSampleMode) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = tasks.findIndex((t) => t.id === active.id);
    const newIndex = tasks.findIndex((t) => t.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(tasks, oldIndex, newIndex).map((t, idx) => ({ ...t, orderIndex: idx }));
    void onReorder(reordered);
  };

  if (viewMode === 'week') {
    return (
      <div className="space-y-3">
        <SchedulePageHeader viewMode={viewMode} onChangeViewMode={onChangeViewMode} onOpenAi={onOpenAi} />
        <div key="view-week" className="animate-executive-view">
          <WeeklyPlannerView
            todayDate={defaultDate}
            tasks={effectiveTasks}
            workStartHour={workStartHour}
            workEndHour={workEndHour}
            onEdit={handleEditOrAdd}
            onFocusTask={(t) => onFocusTask?.(t)}
            onQuickCreateDate={onQuickCreateDate}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <SchedulePageHeader viewMode={viewMode} onChangeViewMode={onChangeViewMode} onOpenAi={onOpenAi} />
      {settings && onOpenBrainDump && (
        <ShiftBriefingCard tasks={effectiveTasks} settings={settings} today={defaultDate} onOpenBrainDump={onOpenBrainDump} />
      )}
      {!isSampleMode && onRescheduleOverdue && overdueCount > 0 && (
        <OverdueRescueBar overdueCount={overdueCount} onRescue={onRescheduleOverdue} />
      )}
      {viewMode === 'list' && (
        <MobileWorkspaceView
          selectedDate={selectedDate}
          tasks={scopedTasks}
          energyPeak={energyPeak}
          breakPreference={breakPreference}
          dailyBriefingNote={dailyBriefingNote}
          workStartHour={workStartHour}
          workEndHour={workEndHour}
          isSampleMode={isSampleMode}
          onToggle={(t) => void handleToggle(t)}
          onEdit={handleEditOrAdd}
          onDelete={(id) => void handleDelete(id)}
          onFocusTask={(t) => onFocusTask?.(t)}
          onAddTask={() => onQuickCreateDate?.(selectedDate)}
          onDismissSamples={handleDismissSamples}
        />
      )}

      <BentoCard
        hoverable={false}
        spotlight={false}
        padding="none"
        className={`${viewMode === 'list' ? 'hidden md:flex' : 'flex'} flex-col gap-4 !rounded-3xl !border-[var(--border-hairline)] !bg-[var(--bg-surface)] p-3.5 shadow-[0_12px_32px_-12px_rgba(31,27,24,0.06)] sm:p-5`}
      >
        <TaskListToolbar
          selectedDate={selectedDate}
          todayDate={defaultDate}
          isSampleMode={isSampleMode}
          tasksToExport={scopedTasks.length > 0 ? scopedTasks : effectiveTasks}
          canMultiDayAutoSchedule={canMultiDayAutoSchedule}
          canExportReport={canExportReport}
          onMultiDayAutoSchedule={onMultiDayAutoSchedule}
          onExportReport={onExportReport}
          onOpenWeeklyRecap={onOpenWeeklyRecap}
          onOpenPlanUpgrade={onOpenPlanUpgrade}
          onShiftDate={(d) => setSelectedDate((cur) => addDaysToDate(cur, d))}
          onResetToday={() => setSelectedDate(defaultDate)}
          onAddTask={() => onQuickCreateDate?.(selectedDate)}
          onOpenBrainDump={onOpenBrainDump}
          onDismissSamples={handleDismissSamples}
        />

        <WorkloadCapacityBar
          tasks={scopedTasks}
          dailyFocusGoal={dailyFocusGoal}
          energyPeak={energyPeak}
          breakPreference={breakPreference}
          workStartHour={workStartHour}
          workEndHour={workEndHour}
        />

        {viewMode === 'timeline' ? (
          <div key="view-timeline" className="animate-executive-view">
            <TimeBlockTimeline
              tasks={scopedTasks}
              energyPeak={energyPeak}
              breakPreference={breakPreference}
              dailyBriefingNote={dailyBriefingNote}
              workStartHour={workStartHour}
              workEndHour={workEndHour}
              onToggle={(t) => void handleToggle(t)}
              onEdit={handleEditOrAdd}
              onFocusTask={(t) => onFocusTask?.(t)}
              onRescheduleTask={isSampleMode ? undefined : onRescheduleTask}
            />
          </div>
        ) : (
          <div key="view-list" className="animate-executive-view space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
                {FILTER_TABS.map((tab) => {
                  const active = filter === tab.id;
                  const labelMap: Record<TaskFilterTab, string> = {
                    ALL: t.workspace.schedule.filterAll,
                    PENDING: t.workspace.schedule.filterPending,
                    IMPORTANT: t.workspace.schedule.filterImportant,
                    DONE: t.workspace.schedule.filterDone,
                  };
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilter(tab.id)}
                      className={`relative min-h-[34px] cursor-pointer rounded-xl px-3 text-xs font-semibold transition-colors ${
                        active ? 'text-[var(--accent-contrast)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="task-filter-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-[var(--accent-primary)]"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1">
                        {tab.hasStar && <Star className="h-3 w-3 shrink-0" />}
                        <span>{labelMap[tab.id]}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 text-xs font-medium">
                {(['compact', 'comfort'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDensity(d)}
                    className={`min-h-[30px] cursor-pointer rounded-lg px-2.5 ${
                      density === d ? 'bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)] shadow-2xs' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {d === 'compact' ? t.workspace.schedule.densityCompact : t.workspace.schedule.densityComfort}
                  </button>
                ))}
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-10 text-center">
                <Sparkles className="mx-auto h-6 w-6 text-[var(--accent-primary)] opacity-80" />
                <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">{t.workspace.schedule.emptyTitle}</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{t.workspace.schedule.emptySubtitle}</p>
              </div>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={filteredTasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                  <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    {filteredTasks.map((task, idx) => (
                      <SortableTaskRow
                        key={task.id}
                        task={task}
                        staggerIndex={idx}
                        density={density}
                        todayDate={selectedDate}
                        isBusy={false}
                        isRecentlyMutated={highlightedTaskIds.includes(task.id)}
                        dragDisabled={filter !== 'ALL' || isSampleMode}
                        onToggle={(t) => void handleToggle(t)}
                        onToggleImportant={(t) => (!isSampleMode ? void onToggleImportant(t) : undefined)}
                        onEdit={handleEditOrAdd}
                        onDelete={(id) => void handleDelete(id)}
                        onFocusTask={onFocusTask}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>
        )}
      </BentoCard>
    </div>
  );
});
