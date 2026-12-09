import { useState } from 'react';
import type { UserSetting } from '../types/models';
import { AiConfigCard } from '../components/settings/AiConfigCard';
import { BackupRestoreCard } from '../components/settings/BackupRestoreCard';
import { DevicePushCard } from '../components/settings/DevicePushCard';
import { ProfilePreferencesTab } from '../components/settings/ProfilePreferencesTab';
import { SecurityAccountTab } from '../components/settings/SecurityAccountTab';
import { SettingsShell, type SettingsTabId } from '../components/settings/SettingsShell';

export interface SettingsPageProps {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
  onSyncAll: () => Promise<void>;
  onOpenLanding?: () => void;
}

export function Settings({ settings, onUpdate, onSyncAll, onOpenLanding }: SettingsPageProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('profile');

  return (
    <SettingsShell
      activeTab={activeTab}
      onChangeTab={setActiveTab}
      localOnlyLock={Boolean(settings.localOnlyLock)}
      onOpenLanding={onOpenLanding}
    >
      {activeTab === 'profile' && <ProfilePreferencesTab settings={settings} onUpdate={onUpdate} />}
      {activeTab === 'ai' && <AiConfigCard settings={settings} onUpdate={onUpdate} />}
      {activeTab === 'security' && (
        <SecurityAccountTab
          onSyncAll={onSyncAll}
          onAccountDeleted={() => {
            onOpenLanding?.();
          }}
        />
      )}
      {activeTab === 'backup' && (
        <div className="space-y-6">
          <BackupRestoreCard onRestored={onSyncAll} />
          <DevicePushCard />
        </div>
      )}
    </SettingsShell>
  );
}
