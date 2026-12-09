import type { Task, UserSetting } from '../types/models';
import { CreateTaskModal } from './CreateTaskModal';
import { DailyRitualModal } from './dashboard/DailyRitualModal';
import { FocusSessionModal } from './dashboard/FocusSessionModal';
import { EditTaskModal } from './EditTaskModal';
import { OnboardingWizard } from './onboarding/OnboardingWizard';

interface DashboardModalsProps {
  today: string;
  activeSettings: UserSetting;
  activeTasks: Task[];
  editingTask: Task | null;
  createDateModal: string | null;
  focusTask: Task | null;
  dailyRitualOpen: boolean;
  onboardingOpen: boolean;
  onCloseEdit: () => void;
  onSaveEdit: (id: string, patch: Partial<Task>) => Promise<void>;
  onCloseCreate: () => void;
  onCreateTask: Parameters<typeof CreateTaskModal>[0]['onCreate'];
  onCloseFocus: () => void;
  onToggleTask: (task: Task) => Promise<void>;
  onCloseDailyRitual: () => void;
  onMovePendingToTomorrow: (tomorrowDate: string) => Promise<number>;
  onCompleteOnboarding: (patch: Partial<UserSetting>) => Promise<void>;
  onDismissOnboarding: () => Promise<void>;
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
}: DashboardModalsProps) {
  return (
    <>
      <EditTaskModal task={editingTask} onClose={onCloseEdit} onSave={onSaveEdit} />
      <CreateTaskModal
        open={Boolean(createDateModal)}
        defaultDate={createDateModal ?? today}
        onClose={onCloseCreate}
        onCreate={onCreateTask}
      />
      <FocusSessionModal
        task={focusTask}
        today={today}
        breakPreference={activeSettings.breakPreference}
        onClose={onCloseFocus}
        onCompleteTask={onToggleTask}
      />
      <DailyRitualModal
        open={dailyRitualOpen}
        today={today}
        tasks={activeTasks}
        energyPeak={activeSettings.energyPeak}
        onClose={onCloseDailyRitual}
        onMovePendingToTomorrow={onMovePendingToTomorrow}
      />
      <OnboardingWizard
        open={onboardingOpen}
        initialSettings={activeSettings}
        onComplete={onCompleteOnboarding}
        onDismiss={onDismissOnboarding}
      />
    </>
  );
}
