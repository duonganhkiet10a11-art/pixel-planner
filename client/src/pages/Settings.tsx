import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import type { UserSetting } from '../types/models';
import { AiConfigCard } from '../components/settings/AiConfigCard';
import { BackupRestoreCard } from '../components/settings/BackupRestoreCard';
import { DevicePushCard } from '../components/settings/DevicePushCard';
import { E2eeKeyCard } from '../components/settings/E2eeKeyCard';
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
  const { user } = useAuth();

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
        <div className="space-y-6">
          <E2eeKeyCard userId={user?.uid || 'guest'} onKeyUpdated={() => void onSyncAll()} />
          <SecurityAccountTab
            onSyncAll={onSyncAll}
            onAccountDeleted={() => {
              onOpenLanding?.();
            }}
          />
        </div>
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
