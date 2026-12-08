import type { UserSetting } from '../types/models';
import { AiConfigCard } from '../components/settings/AiConfigCard';
import { BackupRestoreCard } from '../components/settings/BackupRestoreCard';
import { DevicePushCard } from '../components/settings/DevicePushCard';
import { ProfessionProfileCard } from '../components/settings/ProfessionProfileCard';
import { ThemeSoundCard } from '../components/settings/ThemeSoundCard';

export interface SettingsPageProps {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
  onSyncAll: () => Promise<void>;
}

export function Settings({ settings, onUpdate, onSyncAll }: SettingsPageProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
      <div className="space-y-6 lg:col-span-6 lg:space-y-8">
        <ProfessionProfileCard settings={settings} onUpdate={onUpdate} />
        <AiConfigCard settings={settings} onUpdate={onUpdate} />
        <ThemeSoundCard settings={settings} onUpdate={onUpdate} />
      </div>

      <div className="space-y-6 lg:col-span-6 lg:space-y-8">
        <DevicePushCard />
        <BackupRestoreCard onRestored={onSyncAll} />
      </div>
    </div>
  );
}
