import { useEffect, useState, type FormEvent } from 'react';
import { Briefcase, Check, Clock, FileDown, Flame, Plus, Sun, Target } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getStudioCopy } from '../../i18n/studioCopy';
import type { Profession, UserSetting } from '../../types/models';

import { downloadPersonalizedDocxGuide } from '../../utils/clientDocxFallback';
import { BREAK_PREFERENCE_OPTIONS, ENERGY_PEAK_OPTIONS, PLANNING_STYLE_OPTIONS, PRIORITY_GOAL_PRESETS } from '../../utils/companionPresets';
import { getProfessionOption, PROFESSION_OPTIONS } from '../../utils/professionPrompts';
import { detectShiftMode, isCrossMidnightShift, SHIFT_PRESETS } from '../../utils/timeScheduleUtils';
import { BentoCard, LuxuryButton, LuxurySelect, ShimmerButton } from '../ui';
import { SettingsAccordion, SettingsRow } from './SettingsAccordion';

interface ProfessionProfileCardProps {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
}

const PROFESSION_LIST = Object.values(PROFESSION_OPTIONS);
/** Server schema caps dailyFocusGoal at 20, so 20 means "Không giới hạn". */
const FOCUS_UNLIMITED = 20;

export function ProfessionProfileCard({ settings, onUpdate }: ProfessionProfileCardProps) {
  const { lang } = useTranslation();
  const sCopy = getStudioCopy(lang).settings;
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

  const unlimitedFocus = settings.dailyFocusGoal >= FOCUS_UNLIMITED;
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
          <h2 className="font-display text-base font-bold text-[var(--text-primary)] sm:text-lg">
            {sCopy.profHeader}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {sCopy.profSub}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {PROFESSION_LIST.map((item, idx) => {
          const active = settings.profession === item.id;
          const locMeta = getProfessionOption(item.id, null, lang);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => void onUpdate({ profession: item.id as Profession })}
              className={`min-h-[56px] rounded-2xl border p-3 text-left transition-all ${
                idx === PROFESSION_LIST.length - 1 && PROFESSION_LIST.length % 2 === 1 ? 'col-span-2 xl:col-span-1' : ''
              } ${
                active ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]' : 'ceramic-surface hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="text-xs font-semibold text-[var(--text-primary)]">{locMeta.shortLabel}</div>
              <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[var(--text-muted)]">{item.keywords}</div>
            </button>
          );
        })}
      </div>

      {settings.profession === 'CUSTOM' && (
        <form onSubmit={(e) => void handleSaveCustomTitle(e)} className="flex w-full flex-col gap-2 sm:flex-row">
          <input
            type="text"
            maxLength={80}
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder={sCopy.customRolePh}
            className="min-h-[44px] w-full min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <ShimmerButton type="submit" className="min-h-[42px] w-full px-4 py-2 text-xs sm:w-auto">
            {savedNotice ? 'Đã lưu' : 'Lưu vai trò'}
          </ShimmerButton>
        </form>
      )}

      <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
        <div className="editorial-label">Mục tiêu ưu tiên hiện tại</div>
        <div className="flex flex-wrap gap-2">
          {Array.from(new Set([...PRIORITY_GOAL_PRESETS, ...priorities])).map((goal) => {
            const active = priorities.includes(goal);
            return (
              <button
                key={goal}
                type="button"
                aria-pressed={active}
                onClick={() => togglePriority(goal)}
                className={`tactile-btn inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-medium active:scale-[0.98] sm:min-h-[36px] ${
                  active ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'tactile-btn-secondary'
                }`}
              >
                {active ? <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} /> : <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />}
                <span>{goal}</span>
              </button>
            );
          })}
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <input
            type="text"
            maxLength={60}
            value={customPriority}
            onChange={(e) => setCustomPriority(e.target.value)}
            placeholder="Thêm mục tiêu riêng..."
            className="min-h-[44px] w-full min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
          />
          <LuxuryButton
            variant="secondary"
            size="md"
            onClick={addPriority}
            className="min-h-[42px] w-full sm:w-auto"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            Thêm
          </LuxuryButton>
        </div>
      </div>

      <SettingsRow
        label="Nhịp ca làm việc"
        description={
          isCrossMidnightShift(settings.workStartHour, settings.workEndHour)
            ? 'Trục giờ đang vắt qua nửa đêm (00:00)'
            : 'Chọn Ca Ngày (06:00–23:00), Ca Đêm (18:00–06:00) hoặc Tùy chỉnh'
        }
      >
        <div className="grid grid-cols-3 gap-1.5">
          {(['DAY', 'NIGHT', 'CUSTOM'] as const).map((mode) => {
            const currentMode = detectShiftMode(settings.workStartHour, settings.workEndHour);
            const active = currentMode === mode;
            const label = mode === 'DAY' ? 'Ca Ngày' : mode === 'NIGHT' ? 'Ca Đêm' : 'Tùy chỉnh';
            const sub = mode === 'DAY' ? '06:00–23:00' : mode === 'NIGHT' ? '18:00–06:00' : `${settings.workStartHour}–${settings.workEndHour}`;
            return (
              <button
                key={mode}
                type="button"
                data-attr={`shift-mode-${mode.toLowerCase()}`}
                onClick={() => {
                  if (mode === 'DAY') void onUpdate({ workStartHour: SHIFT_PRESETS.DAY.workStartHour, workEndHour: SHIFT_PRESETS.DAY.workEndHour });
                  else if (mode === 'NIGHT') void onUpdate({ workStartHour: SHIFT_PRESETS.NIGHT.workStartHour, workEndHour: SHIFT_PRESETS.NIGHT.workEndHour, energyPeak: 'NIGHT_OWL' });
                  else if (currentMode !== 'CUSTOM') void onUpdate({ workStartHour: '09:00', workEndHour: '18:00' });
                }}
                className={`min-h-[44px] cursor-pointer rounded-xl border px-2 py-1.5 text-left transition-colors ${
                  active ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'ceramic-surface text-[var(--text-primary)]'
                }`}
              >
                <div className="truncate text-xs font-bold">{label}</div>
                <div className="font-mono-num truncate text-[10px] opacity-80">{sub}</div>
              </button>
            );
          })}
        </div>
      </SettingsRow>

      <SettingsAccordion
        title="Tùy chỉnh nâng cao"
        subtitle="Đỉnh năng lượng, nhịp nghỉ, khung giờ chi tiết & ràng buộc thói quen"
        dataAttr="profile-advanced-accordion"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="min-w-0">
            <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
              <Sun className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Đỉnh năng lượng
            </label>
            <LuxurySelect
              label="Đỉnh năng lượng"
              value={settings.energyPeak}
              onChange={(val) => void onUpdate({ energyPeak: val })}
              options={ENERGY_PEAK_OPTIONS.map((o) => ({
                value: o.id,
                label: o.label,
                description: o.hint,
                icon: <Sun className="h-3.5 w-3.5" />,
              }))}
            />
          </div>
          <div className="min-w-0">
            <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
              <Flame className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Nhịp nghỉ ngơi
            </label>
            <LuxurySelect
              label="Nhịp nghỉ ngơi"
              value={settings.breakPreference}
              onChange={(val) => void onUpdate({ breakPreference: val })}
              options={BREAK_PREFERENCE_OPTIONS.map((o) => ({
                value: o.id,
                label: o.label,
                description: o.hint,
                icon: <Flame className="h-3.5 w-3.5" />,
              }))}
            />
          </div>
          <div className="min-w-0">
            <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
              <Target className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Phong cách xếp lịch
            </label>
            <LuxurySelect
              label="Phong cách xếp lịch"
              value={settings.planningStyle}
              onChange={(val) => void onUpdate({ planningStyle: val })}
              options={PLANNING_STYLE_OPTIONS.map((o) => ({
                value: o.id,
                label: o.label,
                description: o.hint,
                icon: <Target className="h-3.5 w-3.5" />,
              }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
              <Clock className="h-3 w-3 text-[var(--accent-primary)]" />
              Bắt đầu
            </label>
            <input
              type="time"
              value={settings.workStartHour}
              onChange={(e) => {
                if (/^([01]\d|2[0-3]):([0-5]\d)$/.test(e.target.value)) {
                  void onUpdate({ workStartHour: e.target.value });
                }
              }}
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
              onChange={(e) => {
                if (/^([01]\d|2[0-3]):([0-5]\d)$/.test(e.target.value)) {
                  void onUpdate({ workEndHour: e.target.value });
                }
              }}
              className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
          </div>
          <div className="col-span-2 min-w-0">
            <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
              <Target className="h-3 w-3 text-[var(--accent-primary)]" />
              Focus/ngày
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                min={1}
                max={FOCUS_UNLIMITED}
                disabled={unlimitedFocus}
                value={unlimitedFocus ? '' : settings.dailyFocusGoal}
                placeholder={unlimitedFocus ? '∞' : undefined}
                onChange={(e) => void onUpdate({ dailyFocusGoal: Math.min(FOCUS_UNLIMITED - 1, Math.max(1, Number(e.target.value) || 4)) })}
                className="font-mono-num min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] disabled:opacity-60"
              />
              <button
                type="button"
                aria-pressed={unlimitedFocus}
                onClick={() => void onUpdate({ dailyFocusGoal: unlimitedFocus ? 4 : FOCUS_UNLIMITED })}
                className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border px-3 text-xs font-medium ${
                  unlimitedFocus ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'ceramic-surface text-[var(--text-secondary)]'
                }`}
              >
                ∞ Không giới hạn
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
            Ràng buộc &amp; thói quen hằng ngày (AI tự né khi chia lịch)
          </label>
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <input
              type="text"
              maxLength={400}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Ví dụ: Trưa nghỉ 12h-13h30, tối sau 20h không nhận việc căng thẳng"
              className="min-h-[44px] w-full min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
            />
            <ShimmerButton
              type="button"
              onClick={() => void onUpdate({ dailyBriefingNote: noteDraft.trim() })}
              className="min-h-[42px] w-full px-4 text-xs sm:w-auto"
            >
              Lưu thói quen
            </ShimmerButton>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-[var(--border-hairline)] pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-[var(--text-muted)]">
            Xuất Cẩm nang hướng dẫn &amp; 21 câu lệnh thực chiến riêng cho hồ sơ của bạn.
          </p>
          <LuxuryButton
            variant="secondary"
            size="md"
            loading={downloadingDocx}
            onClick={() => {
              setDownloadingDocx(true);
              void downloadPersonalizedDocxGuide(settings).finally(() => setDownloadingDocx(false));
            }}
            leftIcon={<FileDown className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
          >
            {downloadingDocx ? 'Đang tạo .docx...' : 'Tải Cẩm nang (.docx)'}
          </LuxuryButton>
        </div>
      </SettingsAccordion>
    </BentoCard>
  );
}
