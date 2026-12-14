import { CheckCircle2, Cloud, Cpu, Loader2, RotateCcw, Route, Square } from 'lucide-react';
import type { AgentStage } from '../../hooks/useWorkspaceActions';
import type { AIProvider, AgentReceipt, AiProviderStatusMap } from '../../types/models';
import { LuxuryButton } from '../ui';

const PROVIDERS: { id: AIProvider; label: string; shortLabel: string; Icon: typeof Cloud }[] = [
  { id: 'freellmapi', label: 'FreeLLMAPI Router', shortLabel: 'FreeLLMAPI', Icon: Route },
  { id: 'gemini', label: 'Gemini Cloud', shortLabel: 'Gemini', Icon: Cloud },
  { id: 'ollama', label: 'Local Ollama', shortLabel: 'Ollama', Icon: Cpu },
];

const AGENT_STEPS: { stage: Exclude<AgentStage, 0>; label: string }[] = [
  { stage: 1, label: '1. Phân tích ý định' },
  { stage: 2, label: '2. Thực thi công cụ lịch' },
  { stage: 3, label: '3. Đồng bộ dữ liệu' },
];

export function AiProviderQuickBar({
  activeProvider,
  providerStatus,
  disabled,
  onSelectProvider,
}: {
  activeProvider: AIProvider;
  providerStatus: AiProviderStatusMap;
  disabled: boolean;
  onSelectProvider: (provider: AIProvider) => void;
}) {
  return (
    <div className="ceramic-surface flex items-center justify-between gap-1 rounded-2xl p-1">
      {PROVIDERS.map(({ id, label, shortLabel, Icon }) => {
        const active = activeProvider === id;
        const connected = providerStatus[id]?.connected ?? false;
        return (
          <button
            key={id}
            type="button"
            disabled={disabled}
            title={`${label} (${connected ? 'Đã kết nối' : 'Chưa sẵn sàng'})`}
            onClick={() => onSelectProvider(id)}
            className={`flex min-h-[38px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-1 text-[11px] font-semibold transition-all duration-200 disabled:opacity-50 sm:min-h-[32px] ${
              active
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                connected ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]' : 'bg-amber-400/80'
              }`}
            />
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            <span className="truncate sm:hidden">{shortLabel}</span>
            <span className="hidden truncate sm:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function AgentStepperBanner({
  stage,
  onAbort,
}: {
  stage: AgentStage;
  onAbort: () => void;
}) {
  if (stage === 0) return null;
  return (
    <div className="rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--accent-soft)]/70 p-2.5 transition-all duration-200">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {AGENT_STEPS.map((item, idx) => {
            const done = stage > item.stage;
            const current = stage === item.stage;
            return (
              <span
                key={item.stage}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                  current
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : done
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                      : 'bg-[var(--surface-elevated)]/70 text-[var(--text-muted)]'
                }`}
              >
                {current && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                {done && <CheckCircle2 className="h-2.5 w-2.5" />}
                <span>{item.label}</span>
                {idx < AGENT_STEPS.length - 1 && <span className="opacity-45">→</span>}
              </span>
            );
          })}
        </div>
        <LuxuryButton
          variant="danger"
          dangerProminent
          size="sm"
          onClick={onAbort}
          leftIcon={<Square className="h-3 w-3 fill-current" />}
        >
          Dừng (Abort)
        </LuxuryButton>
      </div>
    </div>
  );
}

export function AgentActionReceipt({
  receipt,
  disabled,
  onUndo,
  onViewSchedule,
}: {
  receipt: AgentReceipt | null;
  disabled: boolean;
  onUndo: () => void;
  onViewSchedule?: () => void;
}) {
  const actions = Array.isArray(receipt?.executedActions) ? receipt.executedActions : [];
  if (!receipt || actions.length === 0) return null;
  const hasScheduleChange = actions.some(
    (a) => (Array.isArray(a.affectedTaskIds) && a.affectedTaskIds.length > 0) || /create|update|schedule/i.test(a.tool)
  );
  return (
    <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs shadow-2xs transition-all duration-300">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
            <span>Đã thực hiện</span>
            <span className="font-normal text-[var(--text-muted)]">·</span>
            <span className="truncate font-medium text-[var(--text-primary)]">
              {actions.map((a) => a.summary).join(' ')}
            </span>
          </div>
          {receipt.providerUsed && (
            <div className="font-mono-num pl-5 text-[10px] text-[var(--text-muted)]">
              {receipt.providerUsed}
              {receipt.modelUsed ? ` · ${receipt.modelUsed}` : ''}
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {hasScheduleChange && onViewSchedule && (
            <button
              type="button"
              data-attr="receipt-view-schedule"
              onClick={onViewSchedule}
              className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[var(--accent-border)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-soft)]"
            >
              <span>Xem lịch trình &rarr;</span>
            </button>
          )}
          {receipt.undoAvailable && (
            <button
              type="button"
              disabled={disabled}
              data-attr="agent-undo-btn"
              onClick={onUndo}
              className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--bg-surface)]/85 disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Hoàn tác</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
