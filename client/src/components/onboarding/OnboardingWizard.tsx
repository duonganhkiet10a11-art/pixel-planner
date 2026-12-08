import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, Briefcase, Check, Clock,
  Dumbbell, GraduationCap, Laptop, Palette, Sparkles, Stethoscope, Target, X,
} from 'lucide-react';
import type { Profession, UserSetting } from '../../types/models';
import { PROFESSION_OPTIONS } from '../../utils/professionPrompts';
import { ShimmerButton } from '../ui';

interface OnboardingWizardProps {
  open: boolean;
  initialSettings: UserSetting;
  onComplete: (patch: Partial<UserSetting>) => Promise<void>;
  onDismiss: () => Promise<void>;
}

const ICONS: Record<Profession, typeof Laptop> = {
  IT_DEV: Laptop,
  BUSINESS_BA: Briefcase,
  STUDENT: GraduationCap,
  CREATIVE: Palette,
  FITNESS_LIFESTYLE: Dumbbell,
  HEALTHCARE: Stethoscope,
  CUSTOM: Sparkles,
};

const FOCUS_PRESETS = [2, 4, 6, 8];

export function OnboardingWizard({
  open,
  initialSettings,
  onComplete,
  onDismiss,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [profession, setProfession] = useState<Profession>(initialSettings.profession);
  const [customRoleTitle, setCustomRoleTitle] = useState(
    initialSettings.customRoleTitle ?? ''
  );
  const [workStartHour, setWorkStartHour] = useState(initialSettings.workStartHour);
  const [workEndHour, setWorkEndHour] = useState(initialSettings.workEndHour);
  const [dailyFocusGoal, setDailyFocusGoal] = useState(initialSettings.dailyFocusGoal);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setProfession(initialSettings.profession);
    setCustomRoleTitle(initialSettings.customRoleTitle ?? '');
    setWorkStartHour(initialSettings.workStartHour);
    setWorkEndHour(initialSettings.workEndHour);
    setDailyFocusGoal(initialSettings.dailyFocusGoal);
  }, [open, initialSettings]);

  if (!open || typeof document === 'undefined') return null;

  const handleFinish = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onComplete({
        profession,
        customRoleTitle: profession === 'CUSTOM' ? customRoleTitle.trim() || null : null,
        workStartHour,
        workEndHour,
        dailyFocusGoal,
        onboardingCompleted: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        className="fixed inset-0 z-[110] flex items-end justify-center bg-black/40 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      >
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="luxury-glass max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl p-5 shadow-2xl sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs">
                <Sparkles className="h-4 w-4" strokeWidth={1.6} />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-primary)]">
                  Bước {step} / 2 · Cá nhân hóa Workspace
                </div>
                <h2
                  id="onboarding-title"
                  className="font-display text-lg font-bold text-[var(--text-primary)]"
                >
                  {step === 1
                    ? 'Vai trò & Ngành nghề của bạn?'
                    : 'Khung giờ năng suất & Mục tiêu ngày'}
                </h2>
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void onDismiss()}
              aria-label="Đóng thiết lập hồ sơ"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>

          {step === 1 ? (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {(Object.keys(PROFESSION_OPTIONS) as Profession[]).map((key) => {
                  const opt = PROFESSION_OPTIONS[key];
                  const Icon = ICONS[key];
                  const active = profession === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setProfession(key)}
                      className={`group flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] shadow-xs'
                          : 'ceramic-surface hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          active
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                            : 'bg-[var(--surface-elevated)] text-[var(--accent-primary)]'
                        }`}
                      >
                        <Icon className="h-4 w-4" strokeWidth={1.6} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                            {opt.label}
                          </span>
                          {active && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" strokeWidth={2} />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[var(--text-muted)]">
                          {opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {profession === 'CUSTOM' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Tên vai trò hoặc ngành nghề riêng của bạn
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={customRoleTitle}
                    onChange={(e) => setCustomRoleTitle(e.target.value)}
                    placeholder="Ví dụ: Kiến trúc sư, Marketing Lead, Bác sĩ nội trú..."
                    className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void onDismiss()}
                  className="min-h-[40px] rounded-full px-4 py-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                >
                  Để sau
                </button>
                <ShimmerButton
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-[42px] px-5 text-xs font-semibold"
                >
                  <span>Tiếp tục</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} />
                </ShimmerButton>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="ceramic-surface rounded-2xl p-3.5">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.6} />
                    Giờ bắt đầu
                  </label>
                  <input
                    type="time"
                    value={workStartHour}
                    onChange={(e) => setWorkStartHour(e.target.value)}
                    className="font-mono-num min-h-[40px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
                <div className="ceramic-surface rounded-2xl p-3.5">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.6} />
                    Giờ kết thúc
                  </label>
                  <input
                    type="time"
                    value={workEndHour}
                    onChange={(e) => setWorkEndHour(e.target.value)}
                    className="font-mono-num min-h-[40px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="ceramic-surface space-y-2.5 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                    <Target className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.6} />
                    Mục tiêu Focus mỗi ngày
                  </span>
                  <span className="font-mono-num text-xs font-bold text-[var(--accent-primary)]">
                    {dailyFocusGoal} phiên tập trung
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                  {FOCUS_PRESETS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setDailyFocusGoal(val)}
                      className={`min-h-[40px] rounded-xl border px-3 py-1.5 font-mono-num text-xs font-semibold transition-colors sm:min-h-[36px] sm:flex-1 ${
                        dailyFocusGoal === val
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {val} phiên
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={dailyFocusGoal}
                    onChange={(e) =>
                      setDailyFocusGoal(
                        Math.min(20, Math.max(1, Number(e.target.value) || 4))
                      )
                    }
                    aria-label="Tùy chỉnh số phiên focus"
                    className="col-span-2 min-h-[40px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1 text-center font-mono-num text-xs font-semibold text-[var(--text-primary)] sm:col-span-1 sm:min-h-[36px] sm:w-20"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="ceramic-surface inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
                  Quay lại
                </button>
                <ShimmerButton
                  type="button"
                  disabled={saving}
                  onClick={() => void handleFinish()}
                  className="min-h-[42px] px-5 text-xs font-semibold"
                >
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>{saving ? 'Đang lưu...' : 'Mở khóa Workspace'}</span>
                </ShimmerButton>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
