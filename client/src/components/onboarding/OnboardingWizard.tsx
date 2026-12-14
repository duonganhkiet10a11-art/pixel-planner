import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, FileDown, X } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import type { UserSetting } from '../../types/models';
import { downloadPersonalizedDocxGuide } from '../../utils/clientDocxFallback';
import { LuxuryButton } from '../ui';
import { OnboardingStepContent, type OnboardingFormState } from './OnboardingSteps';

interface OnboardingWizardProps {
  open: boolean;
  initialSettings: UserSetting;
  onComplete: (patch: Partial<UserSetting>) => Promise<void>;
  onDismiss: () => Promise<void>;
}

const STEP_TITLES: Record<1 | 2 | 3 | 4, string> = {
  1: 'Khởi tạo Người bạn AI',
  2: 'Lĩnh vực & Mục tiêu cốt lõi',
  3: 'Nhịp sinh học & Phong cách xếp lịch',
  4: 'Khung giờ & Thói quen cá nhân',
};

export function OnboardingWizard({
  open,
  initialSettings,
  onComplete,
  onDismiss,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [saving, setSaving] = useState(false);
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [form, setForm] = useState<OnboardingFormState>({
    companionName: initialSettings.companionName || 'Claude',
    companionPersona: initialSettings.companionPersona || 'Điềm tĩnh chuẩn Claude',
    userAddressing: initialSettings.userAddressing || 'Mình – Bạn',
    profession: initialSettings.profession,
    customRoleTitle: initialSettings.customRoleTitle ?? '',
    topPriorities: initialSettings.topPriorities ?? ['Tăng hiệu suất công việc'],
    energyPeak: initialSettings.energyPeak || 'MORNING',
    breakPreference: initialSettings.breakPreference || 'DEEP_50_10',
    planningStyle: initialSettings.planningStyle || 'STRICT_TIMEBLOCK',
    workStartHour: initialSettings.workStartHour,
    workEndHour: initialSettings.workEndHour,
    dailyFocusGoal: initialSettings.dailyFocusGoal,
    dailyBriefingNote: initialSettings.dailyBriefingNote ?? '',
  });

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setStep(1);
      setForm({
        companionName: initialSettings.companionName || 'Claude',
        companionPersona: initialSettings.companionPersona || 'Điềm tĩnh chuẩn Claude',
        userAddressing: initialSettings.userAddressing || 'Mình – Bạn',
        profession: initialSettings.profession,
        customRoleTitle: initialSettings.customRoleTitle ?? '',
        topPriorities: initialSettings.topPriorities ?? ['Tăng hiệu suất công việc'],
        energyPeak: initialSettings.energyPeak || 'MORNING',
        breakPreference: initialSettings.breakPreference || 'DEEP_50_10',
        planningStyle: initialSettings.planningStyle || 'STRICT_TIMEBLOCK',
        workStartHour: initialSettings.workStartHour,
        workEndHour: initialSettings.workEndHour,
        dailyFocusGoal: initialSettings.dailyFocusGoal,
        dailyBriefingNote: initialSettings.dailyBriefingNote ?? '',
      });
    }
    wasOpenRef.current = open;
  }, [open, initialSettings]);

  if (!open || typeof document === 'undefined') return null;

  const patchForm = (patch: Partial<OnboardingFormState>) => setForm((prev) => ({ ...prev, ...patch }));

  const handleFinish = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onComplete({
        companionName: form.companionName.trim() || 'Claude',
        companionPersona: form.companionPersona.trim() || 'Điềm tĩnh chuẩn Claude',
        userAddressing: form.userAddressing.trim() || 'Mình – Bạn',
        profession: form.profession,
        customRoleTitle: form.profession === 'CUSTOM' ? form.customRoleTitle.trim() || null : null,
        topPriorities: form.topPriorities,
        energyPeak: form.energyPeak,
        breakPreference: form.breakPreference,
        planningStyle: form.planningStyle,
        workStartHour: form.workStartHour,
        workEndHour: form.workEndHour,
        dailyFocusGoal: form.dailyFocusGoal,
        dailyBriefingNote: form.dailyBriefingNote.trim(),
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
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          className="luxury-glass flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl p-4 shadow-2xl sm:p-6"
        >
          <div className="flex shrink-0 items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <BrandLogo size="lg" />
              <div className="min-w-0">
                <div className="truncate whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-primary)]">
                  Bước {step}/4 · Cá nhân hóa AI
                </div>
                <h2 id="onboarding-title" className="font-display truncate text-base font-bold text-[var(--text-primary)] sm:text-lg">
                  {STEP_TITLES[step]}
                </h2>
              </div>
            </div>
            <LuxuryButton
              variant="ghost"
              size="icon"
              disabled={saving}
              onClick={() => void onDismiss()}
              aria-label="Đóng thiết lập"
              className="!rounded-full"
            >
              <X className="h-4 w-4" strokeWidth={1.7} />
            </LuxuryButton>
          </div>

          <div className="mt-3 grid shrink-0 grid-cols-4 gap-1.5" aria-hidden="true">
            {([1, 2, 3, 4] as const).map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-colors duration-300 ${
                  s <= step ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-hairline)]'
                }`}
              />
            ))}
          </div>

          <div data-lenis-prevent className="mt-4 min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain pr-1" data-testid="onboarding-body">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <OnboardingStepContent step={step} form={form} onPatch={patchForm} />
              </motion.div>
            </AnimatePresence>

            <div className="mt-4 flex flex-wrap items-center gap-2 pb-1">
              {step === 4 && (
                <LuxuryButton
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  loading={downloadingDocx}
                  onClick={() => {
                    setDownloadingDocx(true);
                    void downloadPersonalizedDocxGuide(form).finally(() => setDownloadingDocx(false));
                  }}
                  leftIcon={<FileDown className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
                >
                  {downloadingDocx ? 'Đang tạo...' : 'Tải Cẩm nang cá nhân (.docx)'}
                </LuxuryButton>
              )}
              <LuxuryButton variant="ghost" size="sm" disabled={saving} onClick={() => void onDismiss()}>
                Bỏ qua với mặc định thông minh
              </LuxuryButton>
            </div>
          </div>

          <div
            data-testid="onboarding-footer"
            className="mt-3 flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 pb-[max(0px,env(safe-area-inset-bottom))]"
          >
            {step > 1 ? (
              <LuxuryButton
                variant="secondary"
                size="md"
                disabled={saving}
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                className="flex-1 sm:flex-none"
              >
                ← Quay lại
              </LuxuryButton>
            ) : (
              <span className="flex-1 sm:flex-none" />
            )}
            {step < 4 ? (
              <LuxuryButton
                variant="primary"
                size="md"
                onClick={() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s))}
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                className="flex-1 sm:flex-none"
              >
                Tiếp tục
              </LuxuryButton>
            ) : (
              <LuxuryButton
                variant="primary"
                size="md"
                loading={saving}
                leftIcon={saving ? undefined : <Check className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => void handleFinish()}
                className="flex-1 sm:flex-none"
              >
                {saving ? 'Đang lưu...' : 'Hoàn tất'}
              </LuxuryButton>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
