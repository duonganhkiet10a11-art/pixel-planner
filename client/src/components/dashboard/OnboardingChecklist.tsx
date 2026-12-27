import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Circle, Sparkles, X } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';

interface OnboardingChecklistProps {
  scopeKey: string;
  hasNightOrConfiguredShift: boolean;
  hasAiMessages: boolean;
  hasFocusedOnce: boolean;
  onToggleShift: () => void;
  onOpenAi: () => void;
  onStartQuickFocus: () => void;
}

export function OnboardingChecklist({
  scopeKey,
  hasNightOrConfiguredShift,
  hasAiMessages,
  hasFocusedOnce,
  onToggleShift,
  onOpenAi,
  onStartQuickFocus,
}: OnboardingChecklistProps) {
  const { t, fmt } = useTranslation();
  const storageKey = `pp_onboarding_checklist_v1_${scopeKey}`;
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(storageKey) === 'done';
    } catch {
      return false;
    }
  });

  const steps = [
    { id: 'shift', done: hasNightOrConfiguredShift, title: t.workspace.onboardingChecklist.step1Title, action: t.workspace.onboardingChecklist.step1Action, onClick: onToggleShift },
    { id: 'ai', done: hasAiMessages, title: t.workspace.onboardingChecklist.step2Title, action: t.workspace.onboardingChecklist.step2Action, onClick: onOpenAi },
    { id: 'focus', done: hasFocusedOnce, title: t.workspace.onboardingChecklist.step3Title, action: t.workspace.onboardingChecklist.step3Action, onClick: onStartQuickFocus },
  ];

  const doneCount = steps.filter((s) => s.done).length;

  useEffect(() => {
    if (doneCount === steps.length && !dismissed) {
      const timer = window.setTimeout(() => {
        try { window.localStorage.setItem(storageKey, 'done'); } catch { /* noop */ }
        setDismissed(true);
      }, 2500);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [dismissed, doneCount, steps.length, storageKey]);

  if (dismissed) return null;

  const handleDismiss = () => {
    try { window.localStorage.setItem(storageKey, 'done'); } catch { /* noop */ }
    setDismissed(true);
  };

  return (
    <section
      data-testid="onboarding-checklist"
      className="mb-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--bg-surface)] px-3 py-2 shadow-2xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-xs font-bold text-[var(--text-primary)]">{t.workspace.onboardingChecklist.title}</h3>
              <span className="font-mono-num rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                {fmt(t.workspace.onboardingChecklist.progress, { done: doneCount })}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">{t.workspace.onboardingChecklist.subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t.workspace.onboardingChecklist.dismiss}
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-canvas)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {steps.map((st) => (
          <button
            key={st.id}
            type="button"
            data-attr={`checklist-step-${st.id}`}
            onClick={st.onClick}
            className={`flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[11px] transition-colors ${
              st.done
                ? 'border-emerald-500/30 bg-emerald-500/8 text-[var(--text-muted)] line-through'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              {st.done ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" /> : <Circle className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />}
              <span className="truncate font-medium">{st.title}</span>
            </span>
            {!st.done && <ArrowRight className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />}
          </button>
        ))}
      </div>
    </section>
  );
}
