import { useState } from 'react';
import {
  Briefcase,
  Check,
  GraduationCap,
  HeartPulse,
  Laptop,
  MessageSquareHeart,
  Palette,
  Plus,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import type { BreakPreference, EnergyPeak, PlanningStyle, Profession } from '../../types/models';
import {
  COMPANION_NAME_PRESETS,
  COMPANION_PERSONA_PRESETS,
  PRIORITY_GOAL_PRESETS,
  USER_ADDRESSING_PRESETS,
} from '../../utils/companionPresets';
import { PROFESSION_OPTIONS } from '../../utils/professionPrompts';
import { OnboardingScheduleSteps } from './OnboardingScheduleSteps';

const ROLE_ICONS: Record<Profession, typeof Laptop> = {
  IT_DEV: Laptop,
  BUSINESS_BA: Briefcase,
  STUDENT: GraduationCap,
  CREATIVE: Palette,
  FITNESS_LIFESTYLE: HeartPulse,
  HEALTHCARE: Stethoscope,
  CUSTOM: Sparkles,
};

export interface OnboardingFormState {
  companionName: string;
  companionPersona: string;
  userAddressing: string;
  profession: Profession;
  customRoleTitle: string;
  topPriorities: string[];
  energyPeak: EnergyPeak;
  breakPreference: BreakPreference;
  planningStyle: PlanningStyle;
  workStartHour: string;
  workEndHour: string;
  dailyFocusGoal: number;
  dailyBriefingNote: string;
}

export function OnboardingStepContent({
  step,
  form,
  onPatch,
}: {
  step: 1 | 2 | 3 | 4;
  form: OnboardingFormState;
  onPatch: (patch: Partial<OnboardingFormState>) => void;
}) {
  const [customPriority, setCustomPriority] = useState('');

  if (step === 3 || step === 4) {
    return <OnboardingScheduleSteps step={step} form={form} onPatch={onPatch} />;
  }

  const togglePriority = (item: string) => {
    const exists = form.topPriorities.includes(item);
    onPatch({
      topPriorities: exists
        ? form.topPriorities.filter((p) => p !== item)
        : [...form.topPriorities, item].slice(0, 8),
    });
  };

  const addCustomPriority = () => {
    const val = customPriority.trim();
    if (!val) return;
    if (!form.topPriorities.includes(val)) onPatch({ topPriorities: [...form.topPriorities, val].slice(0, 8) });
    setCustomPriority('');
  };

  if (step === 1) {
    return (
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">Tên người bạn AI đồng hành</label>
          <input
            type="text"
            maxLength={40}
            value={form.companionName}
            onChange={(e) => onPatch({ companionName: e.target.value })}
            placeholder="Ví dụ: Claude, Nova, Trợ lý An..."
            className="min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {COMPANION_NAME_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={form.companionName === n}
                onClick={() => onPatch({ companionName: n })}
                className={`tactile-btn min-h-[44px] whitespace-nowrap rounded-full border px-3.5 text-xs font-medium active:scale-[0.98] sm:min-h-[36px] ${
                  form.companionName === n
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'tactile-btn-secondary'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">Tính cách &amp; phong cách giao tiếp</label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {COMPANION_PERSONA_PRESETS.map((p) => {
              const active = form.companionPersona === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onPatch({ companionPersona: p.id })}
                  className={`min-h-[44px] rounded-2xl border p-3 text-left transition-all ${
                    active ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]' : 'ceramic-surface hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-bold text-[var(--text-primary)]">
                    <span className="truncate">{p.id}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">{p.desc}</p>
                </button>
              );
            })}
          </div>
          <input
            type="text"
            maxLength={120}
            value={form.companionPersona}
            onChange={(e) => onPatch({ companionPersona: e.target.value })}
            placeholder="Hoặc tự mô tả phong cách bạn muốn..."
            className="mt-2 min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <MessageSquareHeart className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Cách xưng hô
          </label>
          <div className="flex flex-wrap gap-2">
            {USER_ADDRESSING_PRESETS.map((pair) => (
              <button
                key={pair}
                type="button"
                onClick={() => onPatch({ userAddressing: pair })}
                className={`min-h-[44px] rounded-2xl border px-3.5 text-xs font-semibold transition-colors ${
                  form.userAddressing === pair ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'ceramic-surface text-[var(--text-secondary)]'
                }`}
              >
                {pair}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {(Object.keys(PROFESSION_OPTIONS) as Profession[]).map((key) => {
          const opt = PROFESSION_OPTIONS[key];
          const Icon = ROLE_ICONS[key];
          const active = form.profession === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onPatch({ profession: key })}
              className={`flex min-h-[44px] items-start gap-3 rounded-2xl border p-3 text-left transition-all ${
                active ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]' : 'ceramic-surface hover:border-[var(--border-strong)]'
              }`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]' : 'bg-[var(--surface-elevated)] text-[var(--accent-primary)]'}`}>
                <Icon className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-bold text-[var(--text-primary)]">{opt.label}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[var(--text-muted)]">{opt.description}</p>
              </div>
            </button>
          );
        })}
      </div>

      {form.profession === 'CUSTOM' && (
        <input
          type="text"
          maxLength={80}
          value={form.customRoleTitle}
          onChange={(e) => onPatch({ customRoleTitle: e.target.value })}
          placeholder="Nhập ngành nghề/vai trò của bạn (vd: Kiến trúc sư, Pháp chế...)"
          className="min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
        />
      )}

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">Mục tiêu ưu tiên hiện tại (chọn nhiều)</label>
        <div className="flex flex-wrap gap-2">
          {Array.from(new Set([...PRIORITY_GOAL_PRESETS, ...form.topPriorities])).map((goal) => {
            const active = form.topPriorities.includes(goal);
            return (
              <button
                key={goal}
                type="button"
                aria-pressed={active}
                onClick={() => togglePriority(goal)}
                className={`tactile-btn inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium active:scale-[0.98] sm:min-h-[36px] ${
                  active ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'tactile-btn-secondary'
                }`}
              >
                {active ? <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} /> : <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />}
                <span>{goal}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex gap-2">
          <input
            type="text"
            maxLength={60}
            value={customPriority}
            onChange={(e) => setCustomPriority(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomPriority();
              }
            }}
            placeholder="Thêm mục tiêu riêng..."
            className="min-h-[44px] min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={addCustomPriority}
            className="tactile-btn tactile-btn-secondary inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold active:scale-[0.98] sm:min-h-[40px]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm</span>
          </button>
        </div>
      </div>
    </div>
  );
}
