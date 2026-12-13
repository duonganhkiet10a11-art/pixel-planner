import { Clock, Flame, MoonStar, Sun, Target } from 'lucide-react';
import type { OnboardingFormState } from './OnboardingSteps';
import {
  BREAK_PREFERENCE_OPTIONS,
  ENERGY_PEAK_OPTIONS,
  PLANNING_STYLE_OPTIONS,
} from '../../utils/companionPresets';
import { detectShiftMode, SHIFT_PRESETS } from '../../utils/timeScheduleUtils';

export function OnboardingScheduleSteps({
  step,
  form,
  onPatch,
}: {
  step: 3 | 4;
  form: OnboardingFormState;
  onPatch: (patch: Partial<OnboardingFormState>) => void;
}) {
  if (step === 3) {
    return (
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <Sun className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Khung giờ năng lượng đỉnh cao
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            {ENERGY_PEAK_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPatch({ energyPeak: item.id })}
                className={`min-h-[44px] rounded-2xl border p-3 text-left transition-all ${
                  form.energyPeak === item.id ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]' : 'ceramic-surface hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-xs font-bold text-[var(--text-primary)]">{item.label}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{item.hint}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <Flame className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Nhịp nghỉ ngơi
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {BREAK_PREFERENCE_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPatch({ breakPreference: item.id })}
                className={`min-h-[44px] rounded-2xl border p-3 text-left transition-all ${
                  form.breakPreference === item.id ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]' : 'ceramic-surface hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-xs font-bold text-[var(--text-primary)]">{item.label}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{item.hint}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
            Phong cách xếp lịch của {form.companionName || 'Claude'}
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {PLANNING_STYLE_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPatch({ planningStyle: item.id })}
                className={`min-h-[44px] rounded-2xl border p-3 text-left transition-all ${
                  form.planningStyle === item.id ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]' : 'ceramic-surface hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-xs font-bold text-[var(--text-primary)]">{item.label}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{item.hint}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {(['DAY', 'NIGHT', 'CUSTOM'] as const).map((mode) => {
          const currentMode = detectShiftMode(form.workStartHour, form.workEndHour);
          const active = currentMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => {
                if (mode === 'DAY') onPatch({ workStartHour: SHIFT_PRESETS.DAY.workStartHour, workEndHour: SHIFT_PRESETS.DAY.workEndHour });
                else if (mode === 'NIGHT') onPatch({ workStartHour: SHIFT_PRESETS.NIGHT.workStartHour, workEndHour: SHIFT_PRESETS.NIGHT.workEndHour, energyPeak: 'NIGHT_OWL' });
                else if (currentMode !== 'CUSTOM') onPatch({ workStartHour: '09:00', workEndHour: '18:00' });
              }}
              className={`min-h-[44px] cursor-pointer rounded-2xl border px-2.5 py-2 text-left transition-colors ${
                active ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'ceramic-surface text-[var(--text-primary)]'
              }`}
            >
              <div className="flex items-center gap-1 text-xs font-bold">
                {mode === 'NIGHT' && <MoonStar className="h-3 w-3" />}
                <span>{mode === 'DAY' ? 'Ca Ngày' : mode === 'NIGHT' ? 'Ca Đêm' : 'Tùy chỉnh'}</span>
              </div>
              <div className="font-mono-num text-[10px] opacity-80">
                {mode === 'DAY' ? '06:00–23:00' : mode === 'NIGHT' ? '18:00–06:00' : `${form.workStartHour}–${form.workEndHour}`}
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Bắt đầu ngày
          </label>
          <input
            type="time"
            value={form.workStartHour}
            onChange={(e) => onPatch({ workStartHour: e.target.value })}
            className="font-mono-num min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Kết thúc ngày
          </label>
          <input
            type="time"
            value={form.workEndHour}
            onChange={(e) => onPatch({ workEndHour: e.target.value })}
            className="font-mono-num min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
          <Target className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          Số phiên tập trung mục tiêu / ngày
        </label>
        <div className="grid grid-cols-4 gap-2">
          {[2, 4, 6, 8].map((goal) => (
            <button
              key={goal}
              type="button"
              onClick={() => onPatch({ dailyFocusGoal: goal })}
              className={`font-mono-num min-h-[44px] rounded-2xl border py-2 text-sm font-bold transition-all ${
                form.dailyFocusGoal === goal ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'ceramic-surface text-[var(--text-secondary)]'
              }`}
            >
              {goal} phiên
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
          Thói quen &amp; ràng buộc hằng ngày (AI sẽ né các khung giờ này)
        </label>
        <textarea
          rows={3}
          maxLength={400}
          value={form.dailyBriefingNote}
          onChange={(e) => onPatch({ dailyBriefingNote: e.target.value })}
          placeholder="Ví dụ: Trưa nghỉ 12h-13h30, tối sau 20h không nhận việc căng thẳng"
          className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
      </div>
    </div>
  );
}
