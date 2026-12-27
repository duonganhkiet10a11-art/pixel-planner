import { lazy, Suspense } from 'react';
import type { DailyEnergyLevel, Task, UserSetting } from '../types/models';
import type { CreateTaskModal as CreateTaskModalType } from './CreateTaskModal';

const EditTaskModal = lazy(() => import('./EditTaskModal').then((m) => ({ default: m.EditTaskModal })));
const CreateTaskModal = lazy(() => import('./CreateTaskModal').then((m) => ({ default: m.CreateTaskModal })));
const FocusSessionModal = lazy(() => import('./dashboard/FocusSessionModal').then((m) => ({ default: m.FocusSessionModal })));
const DailyRitualModal = lazy(() => import('./dashboard/DailyRitualModal').then((m) => ({ default: m.DailyRitualModal })));
const OnboardingWizard = lazy(() => import('./onboarding/OnboardingWizard').then((m) => ({ default: m.OnboardingWizard })));

interface DashboardModalsProps {
  today: string;
  activeSettings: UserSetting;
  activeTasks: Task[];
  editingTask: Task | null;
  createDateModal: string | null;
  focusTask: Task | null;
  dailyRitualOpen: boolean;
  onboardingOpen: boolean;
  dailyEnergyLevel?: DailyEnergyLevel | null;
  onOpenWeeklyRecap?: () => void;
  onCloseEdit: () => void;
  onSaveEdit: (id: string, patch: Partial<Task>) => Promise<void>;
  onCloseCreate: () => void;
  onCreateTask: Parameters<typeof CreateTaskModalType>[0]['onCreate'];
  onCloseFocus: () => void;
  onToggleTask: (task: Task) => Promise<void>;
  onCloseDailyRitual: () => void;
  onMovePendingToTomorrow: (tomorrowDate: string) => Promise<number>;
  onCompleteOnboarding: (patch: Partial<UserSetting>) => Promise<void>;
  onDismissOnboarding: () => Promise<void>;
  onWrapUpFocus?: (completedTask: Task) => void;
}

export function DashboardModals({
  today,
  activeSettings,
  activeTasks,
  editingTask,
  createDateModal,
  focusTask,
  dailyRitualOpen,
  onboardingOpen,
  dailyEnergyLevel = null,
  onOpenWeeklyRecap,
  onCloseEdit,
  onSaveEdit,
  onCloseCreate,
  onCreateTask,
  onCloseFocus,
  onToggleTask,
  onCloseDailyRitual,
  onMovePendingToTomorrow,
  onCompleteOnboarding,
  onDismissOnboarding,
  onWrapUpFocus,
}: DashboardModalsProps) {
  return (
    <Suspense fallback={null}>
      {editingTask && <EditTaskModal task={editingTask} existingTasks={activeTasks} settings={activeSettings} onClose={onCloseEdit} onSave={onSaveEdit} />}
      {Boolean(createDateModal) && (
        <CreateTaskModal
          open={Boolean(createDateModal)}
          defaultDate={createDateModal ?? today}
          existingTasks={activeTasks}
          settings={activeSettings}
          onClose={onCloseCreate}
          onCreate={onCreateTask}
        />
      )}
      {focusTask && (
        <FocusSessionModal
          task={focusTask}
          today={today}
          breakPreference={activeSettings.breakPreference}
          dailyEnergyLevel={dailyEnergyLevel}
          onClose={onCloseFocus}
          onCompleteTask={onToggleTask}
          onWrapUpNext={onWrapUpFocus}
        />
      )}
      {dailyRitualOpen && (
        <DailyRitualModal
          open={dailyRitualOpen}
          today={today}
          tasks={activeTasks}
          energyPeak={activeSettings.energyPeak}
          workStartHour={activeSettings.workStartHour}
          workEndHour={activeSettings.workEndHour}
          onClose={onCloseDailyRitual}
          onOpenWeeklyRecap={onOpenWeeklyRecap}
          onMovePendingToTomorrow={onMovePendingToTomorrow}
        />
      )}
      {onboardingOpen && (
        <OnboardingWizard
          open={onboardingOpen}
          initialSettings={activeSettings}
          onComplete={onCompleteOnboarding}
          onDismiss={onDismissOnboarding}
        />
      )}
    </Suspense>
  );
}
