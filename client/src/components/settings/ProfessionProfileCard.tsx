import { useEffect, useState, type FormEvent } from 'react';
import { Briefcase, Clock, FileDown, Flame, Plus, Sun, Target } from 'lucide-react';
import type { Profession, UserSetting } from '../../types/models';
import { downloadPersonalizedDocxGuide } from '../../utils/clientDocxFallback';
import {
  BREAK_PREFERENCE_OPTIONS,
  ENERGY_PEAK_OPTIONS,
  PLANNING_STYLE_OPTIONS,
  PRIORITY_GOAL_PRESETS,
} from '../../utils/companionPresets';
import { PROFESSION_OPTIONS } from '../../utils/professionPrompts';
import { BentoCard, ShimmerButton } from '../ui';

interface ProfessionProfileCardProps {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
}

const PROFESSION_LIST = Object.values(PROFESSION_OPTIONS);

export function ProfessionProfileCard({ settings, onUpdate }: ProfessionProfileCardProps) {
  const [customTitle, setCustomTitle] = useState(settings.customRoleTitle ?? '');
  const [noteDraft, setNoteDraft] = useState(settings.dailyBriefingNote ?? '');
  const [customPriority, setCustomPriority] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [downloadingDocx, setDownloadingDocx] = useState(false);

  useEffect(() => {
    setCustomTitle(settings.customRoleTitle ?? '');
    setNoteDraft(settings.dailyBriefingNote ?? '');
  }, [settings.customRoleTitle, settings.dailyBriefingNote]);

  const handleSaveCustomTitle = async (e: FormEvent) => {
    e.preventDefault();
    await onUpdate({ customRoleTitle: customTitle.trim() || null });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const priorities = settings.topPriorities ?? [];
  const togglePriority = (goal: string) => {
    const next = priorities.includes(goal)
      ? priorities.filter((p) => p !== goal)
      : [...priorities, goal].slice(0, 8);
    void onUpdate({ topPriorities: next });
  };

  const addPriority = () => {
    const val = customPriority.trim();
    if (!val) return;
    if (!priorities.includes(val)) {
      void onUpdate({ topPriorities: [...priorities, val].slice(0, 8) });
    }
    setCustomPriority('');
  };

  return (
    <BentoCard hoverable={false} className="space-y-5">
      <div className="flex items-center gap-2.5">
        <Briefcase className="h-5 w-5 text-[var(--accent-primary)]" strokeWidth={1.6} />
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Lĩnh Vực, Nhịp Sinh Học &amp; Lịch Trình
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            AI tự điều chỉnh thuật ngữ chuyên môn, giờ vàng và khoảng nghỉ theo đúng hồ sơ của bạn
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
              className={`min-h-[44px] rounded-2xl border p-3 text-left transition-all ${
                active ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]' : 'ceramic-surface hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="text-xs font-semibold text-[var(--text-primary)]">{item.shortLabel}</div>
              <div className="mt-0.5 text-[10px] leading-snug text-[var(--text-muted)]">{item.keywords}</div>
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
            placeholder="Nhập vai trò của bạn (vd: Kiến trúc sư, Bác sĩ, Kế toán...)"
            className="min-h-[44px] min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <ShimmerButton type="submit" className="min-h-[44px] px-4 py-2 text-xs">
            {savedNotice ? 'Đã lưu' : 'Lưu vai trò'}
          </ShimmerButton>
        </form>
      )}

      {/* Top Priorities */}
      <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
        <div className="editorial-label">Mục tiêu ưu tiên hiện tại</div>
        <div className="flex flex-wrap gap-2">
          {Array.from(new Set([...PRIORITY_GOAL_PRESETS, ...priorities])).map((goal) => {
            const active = priorities.includes(goal);
            return (
              <button
                key={goal}
                type="button"
                onClick={() => togglePriority(goal)}
                className={`min-h-[38px] rounded-full border px-3 text-xs font-medium transition-colors ${
                  active ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'ceramic-surface text-[var(--text-secondary)]'
                }`}
              >
                {active ? '✓ ' : '+ '}{goal}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={60}
            value={customPriority}
            onChange={(e) => setCustomPriority(e.target.value)}
            placeholder="Thêm mục tiêu riêng..."
            className="min-h-[44px] min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={addPriority}
            className="ceramic-surface inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-2xl px-3.5 text-xs font-semibold text-[var(--text-primary)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm
          </button>
        </div>
      </div>

      {/* Energy Peak, Break Preference & Planning Style */}
      <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <Sun className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Đỉnh năng lượng
          </label>
          <select
            value={settings.energyPeak}
            onChange={(e) => void onUpdate({ energyPeak: e.target.value as UserSetting['energyPeak'] })}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            {ENERGY_PEAK_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <Flame className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Nhịp nghỉ ngơi
          </label>
          <select
            value={settings.breakPreference}
            onChange={(e) => void onUpdate({ breakPreference: e.target.value as UserSetting['breakPreference'] })}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            {BREAK_PREFERENCE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <Target className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Phong cách xếp lịch
          </label>
          <select
            value={settings.planningStyle}
            onChange={(e) => void onUpdate({ planningStyle: e.target.value as UserSetting['planningStyle'] })}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            {PLANNING_STYLE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {/* Working Hours & Daily Briefing Note */}
      <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <Clock className="h-3 w-3 text-[var(--accent-primary)]" />
            Bắt đầu
          </label>
          <input
            type="time"
            value={settings.workStartHour}
            onChange={(e) => void onUpdate({ workStartHour: e.target.value })}
            className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
        </div>
        <div>
          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <Clock className="h-3 w-3 text-[var(--accent-primary)]" />
            Kết thúc
          </label>
          <input
            type="time"
            value={settings.workEndHour}
            onChange={(e) => void onUpdate({ workEndHour: e.target.value })}
            className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <Target className="h-3 w-3 text-[var(--accent-primary)]" />
            Focus/ngày
          </label>
          <input
            type="number"
            min={1}
            max={20}
            value={settings.dailyFocusGoal}
            onChange={(e) => void onUpdate({ dailyFocusGoal: Math.min(20, Math.max(1, Number(e.target.value) || 4)) })}
            className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
          Ràng buộc &amp; thói quen hằng ngày (AI tự né khi chia lịch)
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            maxLength={400}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Ví dụ: Trưa nghỉ 12h-13h30, tối sau 20h không nhận việc căng thẳng"
            className="min-h-[44px] min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
          />
          <ShimmerButton
            type="button"
            onClick={() => void onUpdate({ dailyBriefingNote: noteDraft.trim() })}
            className="min-h-[44px] px-4 text-xs"
          >
            Lưu thói quen
          </ShimmerButton>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-[var(--border-hairline)] pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] text-[var(--text-muted)]">
          Xuất Cẩm nang hướng dẫn &amp; 21 câu lệnh thực chiến riêng cho hồ sơ của bạn.
        </p>
        <button
          type="button"
          disabled={downloadingDocx}
          onClick={() => {
            setDownloadingDocx(true);
            void downloadPersonalizedDocxGuide(settings).finally(() => setDownloadingDocx(false));
          }}
          className="ceramic-surface inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] disabled:opacity-60"
        >
          <FileDown className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          <span>{downloadingDocx ? 'Đang tạo .docx...' : 'Tải Cẩm nang cá nhân (.docx)'}</span>
        </button>
      </div>
    </BentoCard>
  );
}
