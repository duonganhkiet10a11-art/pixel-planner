import { useEffect, useState, type FormEvent } from 'react';
import { Check, Languages, RefreshCw, Save, Sparkles, UserCheck } from 'lucide-react';
import { updateProfile } from 'firebase/auth';
import { useAuth } from '../../contexts/AuthContext';
import { useAppVersionCheck } from '../../hooks/useAppVersionCheck';
import { useTranslation } from '../../i18n/I18nContext';
import type { UserSetting } from '../../types/models';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { BentoCard, LuxuryButton } from '../ui';
import { ProfessionProfileCard } from './ProfessionProfileCard';
import { SettingsRow } from './SettingsAccordion';
import { ThemeSoundCard } from './ThemeSoundCard';

export function ProfilePreferencesTab({
  settings,
  onUpdate,
}: {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { pendingUpdate, applyUpdateNow, checkNow } = useAppVersionCheck();
  const [checkedMsg, setCheckedMsg] = useState(false);
  const [nameDraft, setNameDraft] = useState(settings.displayName || user?.displayName || '');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setNameDraft(settings.displayName || user?.displayName || '');
  }, [settings.displayName, user?.displayName]);

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    const clean = nameDraft.trim();
    await onUpdate({ displayName: clean });
    if (user && clean) {
      await updateProfile(user, { displayName: clean }).catch(() => {});
    }
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="space-y-5">
      <BentoCard hoverable={false} className="space-y-3">
        <div className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] pb-3">
          <UserCheck className="h-5 w-5 text-[var(--accent-primary)]" strokeWidth={1.6} />
          <h2 className="font-display text-base font-bold text-[var(--text-primary)] sm:text-lg">
            Hồ sơ cá nhân
          </h2>
        </div>

        <SettingsRow
          label="Tên hiển thị cá nhân"
          description="AI dùng tên này khi chào hỏi, gửi điểm tin đầu ca và tổng kết cuối ca"
        >
          <form onSubmit={(e) => void handleSaveName(e)} className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              maxLength={80}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Anh Kiệt, Minh Anh..."
              className="min-h-[44px] w-full min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 text-base text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none sm:text-xs"
            />
            <LuxuryButton
              type="submit"
              variant="primary"
              size="md"
              data-attr="profile-save-display-name"
              className="w-full min-h-[42px] sm:w-auto"
              leftIcon={saved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
            >
              {saved ? 'Đã lưu' : 'Lưu tên'}
            </LuxuryButton>
          </form>
        </SettingsRow>
        <SettingsRow
          label={t.workspace.settings.languageLabel}
          description={t.workspace.settings.languageDesc}
        >
          <LanguageSwitcher
            onAfterChange={(nextLang) => {
              void onUpdate({ language: nextLang });
            }}
          />
        </SettingsRow>

        <SettingsRow
          label={`${t.workspace.settings.otaSectionTitle} (v${__APP_VERSION__})`}
          description={pendingUpdate ? `${t.common.desktopUpdateReady} (v${pendingUpdate.version})` : checkedMsg ? t.workspace.settings.otaUpToDate : t.common.webUpdateDesc}
        >
          <div className="flex flex-wrap items-center gap-2">
            {pendingUpdate ? (
              <LuxuryButton
                variant="primary"
                size="sm"
                data-attr="settings-restart-update"
                onClick={applyUpdateNow}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                {t.common.restartToUpdate}
              </LuxuryButton>
            ) : (
              <LuxuryButton
                variant="secondary"
                size="sm"
                data-attr="settings-check-update"
                onClick={() => {
                  void checkNow();
                  setCheckedMsg(true);
                }}
                leftIcon={<Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
              >
                {t.workspace.settings.otaCheckBtn}
              </LuxuryButton>
            )}
            <LuxuryButton
              variant="ghost"
              size="sm"
              data-attr="settings-open-whats-new"
              onClick={() => window.dispatchEvent(new CustomEvent('pp:open-whats-new'))}
              leftIcon={<Languages className="h-3.5 w-3.5" />}
            >
              {t.common.whatsNewBtn}
            </LuxuryButton>
          </div>
        </SettingsRow>
      </BentoCard>

      <ProfessionProfileCard settings={settings} onUpdate={onUpdate} />
      <ThemeSoundCard settings={settings} onUpdate={onUpdate} />
    </div>
  );
}
