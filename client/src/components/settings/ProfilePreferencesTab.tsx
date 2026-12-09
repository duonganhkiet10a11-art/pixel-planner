import { useEffect, useState, type FormEvent } from 'react';
import { BellRing, Check, Save, UserCheck } from 'lucide-react';
import { updateProfile } from 'firebase/auth';
import { useAuth } from '../../contexts/AuthContext';
import type { UserSetting } from '../../types/models';
import { BentoCard, LuxuryButton } from '../ui';
import { ProfessionProfileCard } from './ProfessionProfileCard';
import { ThemeSoundCard } from './ThemeSoundCard';

export function ProfilePreferencesTab({
  settings,
  onUpdate,
}: {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
}) {
  const { user } = useAuth();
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
    <div className="space-y-6">
      <BentoCard hoverable={false} className="space-y-4">
        <div className="flex items-center gap-2.5">
          <UserCheck className="h-5 w-5 text-[var(--accent-primary)]" strokeWidth={1.6} />
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Hồ Sơ Cá Nhân &amp; Giờ Điểm Tin
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tên gọi riêng và khung giờ AI gửi điểm tin đầu ngày / tổng kết tối
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveName(e)} className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
              Tên hiển thị cá nhân
            </label>
            <input
              type="text"
              maxLength={80}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Ví dụ: Anh Kiệt, Minh Anh..."
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <LuxuryButton
            type="submit"
            variant="primary"
            size="md"
            data-attr="profile-save-display-name"
            leftIcon={saved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
          >
            {saved ? 'Đã lưu' : 'Lưu tên'}
          </LuxuryButton>
        </form>

        <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-4 md:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
              <BellRing className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Giờ điểm tin sáng
            </label>
            <input
              type="time"
              value={settings.morningBriefTime}
              onChange={(e) => void onUpdate({ morningBriefTime: e.target.value })}
              className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-xs text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
              <BellRing className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Giờ tổng kết tối
            </label>
            <input
              type="time"
              value={settings.eveningReviewTime}
              onChange={(e) => void onUpdate({ eveningReviewTime: e.target.value })}
              className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-xs text-[var(--text-primary)]"
            />
          </div>
        </div>
      </BentoCard>

      <ProfessionProfileCard settings={settings} onUpdate={onUpdate} />
      <ThemeSoundCard settings={settings} onUpdate={onUpdate} />
    </div>
  );
}
