import { useEffect, useState, type FormEvent } from 'react';
import { Briefcase, Clock, Target } from 'lucide-react';
import type { Profession, UserSetting } from '../../types/models';
import { PROFESSION_OPTIONS } from '../../utils/professionPrompts';
import { BentoCard, ShimmerButton } from '../ui';

interface ProfessionProfileCardProps {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
}

const PROFESSION_LIST = Object.values(PROFESSION_OPTIONS);

export function ProfessionProfileCard({
  settings,
  onUpdate,
}: ProfessionProfileCardProps) {
  const [customTitle, setCustomTitle] = useState(settings.customRoleTitle ?? '');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setCustomTitle(settings.customRoleTitle ?? '');
  }, [settings.customRoleTitle]);

  const handleSaveCustomTitle = async (e: FormEvent) => {
    e.preventDefault();
    await onUpdate({ customRoleTitle: customTitle.trim() || null });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <BentoCard hoverable={false} className="space-y-4">
      <div className="flex items-center gap-2.5">
        <Briefcase className="h-5 w-5 text-[var(--accent-primary)]" strokeWidth={1.6} />
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Hồ Sơ Ngành Nghề &amp; Khung Giờ
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            AI tự điều chỉnh thuật ngữ chuyên môn và chia Time-blocking theo vai trò của bạn
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {PROFESSION_LIST.map((item) => {
          const active = settings.profession === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => void onUpdate({ profession: item.id as Profession })}
              className={`rounded-2xl border p-3 text-left transition-all ${
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                  : 'ceramic-surface hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {item.shortLabel}
              </div>
              <div className="mt-0.5 text-[10px] leading-snug text-[var(--text-muted)]">
                {item.keywords}
              </div>
            </button>
          );
        })}
      </div>

      {settings.profession === 'CUSTOM' && (
        <form onSubmit={(e) => void handleSaveCustomTitle(e)} className="flex gap-2">
          <input
            type="text"
            maxLength={80}
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Nhập vai trò của bạn (vd: Pháp chế, Bác sĩ, Kế toán...)"
            className="min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <ShimmerButton type="submit" className="px-4 py-2 text-xs">
            {savedNotice ? 'Đã lưu' : 'Lưu vai trò'}
          </ShimmerButton>
        </form>
      )}

      <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <Clock className="h-3 w-3 text-[var(--accent-primary)]" strokeWidth={1.6} />
            Bắt đầu
          </label>
          <input
            type="time"
            value={settings.workStartHour}
            onChange={(e) => void onUpdate({ workStartHour: e.target.value })}
            className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] sm:min-h-[38px]"
          />
        </div>
        <div>
          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <Clock className="h-3 w-3 text-[var(--accent-primary)]" strokeWidth={1.6} />
            Kết thúc
          </label>
          <input
            type="time"
            value={settings.workEndHour}
            onChange={(e) => void onUpdate({ workEndHour: e.target.value })}
            className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] sm:min-h-[38px]"
          />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <Target className="h-3 w-3 text-[var(--accent-primary)]" strokeWidth={1.6} />
            Focus/ngày
          </label>
          <input
            type="number"
            min={1}
            max={20}
            value={settings.dailyFocusGoal}
            onChange={(e) => {
              const num = Math.min(20, Math.max(1, Number(e.target.value) || 4));
              void onUpdate({ dailyFocusGoal: num });
            }}
            className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] sm:min-h-[38px]"
          />
        </div>
      </div>
    </BentoCard>
  );
}
