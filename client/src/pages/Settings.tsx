import { BookOpen } from 'lucide-react';
import type { UserSetting } from '../types/models';
import { AiConfigCard } from '../components/settings/AiConfigCard';
import { BackupRestoreCard } from '../components/settings/BackupRestoreCard';
import { DevicePushCard } from '../components/settings/DevicePushCard';
import { ProfessionProfileCard } from '../components/settings/ProfessionProfileCard';
import { ThemeSoundCard } from '../components/settings/ThemeSoundCard';
import { LuxuryButton } from '../components/ui';

export interface SettingsPageProps {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
  onSyncAll: () => Promise<void>;
  onOpenLanding?: () => void;
}

export function Settings({ settings, onUpdate, onSyncAll, onOpenLanding }: SettingsPageProps) {
  return (
    <div className="space-y-6">
      {onOpenLanding && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-soft)] px-4 py-3">
          <div className="text-xs text-[var(--text-secondary)]">
            Xem lại trang Portfolio Showcase, Video Demo &amp; tải Cẩm nang (.docx).
          </div>
          <LuxuryButton
            variant="secondary"
            size="sm"
            onClick={onOpenLanding}
            data-attr="settings-open-showcase"
            leftIcon={<BookOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
          >
            Xem Portfolio Showcase
          </LuxuryButton>
        </div>
      )}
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
    </div>
  );
}
