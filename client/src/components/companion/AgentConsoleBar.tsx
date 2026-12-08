import { CheckCircle2, Cloud, Cpu, Loader2, RotateCcw, Route, Square } from 'lucide-react';
import type { AgentStage } from '../../hooks/useWorkspaceActions';
import type { AIProvider, AgentReceipt, AiProviderStatusMap } from '../../types/models';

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
                      ? 'bg-emerald-500/15 text-emerald-700'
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
        <button
          type="button"
          onClick={onAbort}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-rose-400/50 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500 hover:text-white sm:min-h-[32px]"
        >
          <Square className="h-3 w-3 fill-current" />
          <span>Dừng (Abort)</span>
        </button>
      </div>
    </div>
  );
}

export function AgentActionReceipt({
  receipt,
  disabled,
  onUndo,
}: {
  receipt: AgentReceipt | null;
  disabled: boolean;
  onUndo: () => void;
}) {
  if (!receipt || receipt.executedActions.length === 0) return null;
  return (
    <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)]/90 p-3 text-xs shadow-xs transition-all duration-300">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>Biên lai thao tác Agent</span>
            {receipt.providerUsed && (
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-primary)]">
                {receipt.providerUsed}
                {receipt.modelUsed ? ` · ${receipt.modelUsed}` : ''}
              </span>
            )}
          </div>
          <ul className="space-y-0.5 text-[11px] text-[var(--text-secondary)]">
            {receipt.executedActions.map((act, i) => (
              <li key={`${act.tool}-${i}`} className="leading-snug">
                • {act.summary}
              </li>
            ))}
          </ul>
        </div>
        {receipt.undoAvailable && (
          <button
            type="button"
            disabled={disabled}
            onClick={onUndo}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)] disabled:opacity-50 sm:min-h-[34px]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Hoàn tác (Undo)</span>
          </button>
        )}
      </div>
    </div>
  );
}
