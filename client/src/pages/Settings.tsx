import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTranslation } from '../i18n/I18nContext';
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
  requestedTab?: SettingsTabId;
  requestedTabSeq?: number;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
  onSyncAll: () => Promise<void>;
  onOpenLanding?: () => void;
}

export function Settings({ settings, requestedTab, requestedTabSeq = 0, onUpdate, onSyncAll, onOpenLanding }: SettingsPageProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SettingsTabId>(requestedTab ?? 'profile');
  const { user } = useAuth();

  useEffect(() => {
    if (requestedTab && requestedTabSeq > 0) setActiveTab(requestedTab);
  }, [requestedTab, requestedTabSeq]);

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
        <div className="space-y-5">
          <div className="space-y-1">
            <h1 className="font-editorial text-xl font-semibold text-[var(--text-primary)] sm:text-2xl">
              {t.workspace.settings.securityHeading}
            </h1>
            <p className="text-xs text-[var(--text-muted)] sm:text-sm">
              {t.workspace.settings.securitySub}
            </p>
          </div>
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
