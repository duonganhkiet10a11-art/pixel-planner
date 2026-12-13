import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, Loader2, Sparkles, Square } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { fmtCopy } from '../../i18n/panelsCopy';
import { getStudioExtensionCopy, type ExecutionStepKey } from '../../i18n/studioExtensionCopy';
import type { ExecutionStepItem } from '../../types/models';

interface LiveThinkingProps {
  variant: 'live';
  steps: ExecutionStepItem[];
  startedAt: number | null;
  onAbort?: () => void;
}

interface CollapsedThinkingProps {
  variant: 'summary';
  steps: ExecutionStepItem[];
  totalMs?: number;
}

export type AiThinkingTimelineProps = LiveThinkingProps | CollapsedThinkingProps;

const DEFAULT_LIVE_KEYS: ExecutionStepKey[] = ['intent_analysis', 'schedule_context', 'synthesizing'];

/** Displays real-time AI execution steps with elapsed timer or collapsible post-reply summary. */
export function AiThinkingTimeline(props: AiThinkingTimelineProps) {
  const { lang } = useTranslation();
  const tCopy = getStudioExtensionCopy(lang).thinking;
  const [expanded, setExpanded] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const isLive = props.variant === 'live';
  const liveStartedAt = isLive ? props.startedAt : null;

  useEffect(() => {
    if (!isLive || !liveStartedAt) {
      setElapsedMs(0);
      return undefined;
    }
    const tick = () => setElapsedMs(Math.max(0, Date.now() - liveStartedAt));
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [isLive, liveStartedAt]);

  if (props.variant === 'live') {
    const steps: ExecutionStepItem[] =
      props.steps.length > 0
        ? props.steps
        : [
            {
              key: DEFAULT_LIVE_KEYS[0],
              status: 'running',
            },
          ];
    const secs = (elapsedMs / 1000).toFixed(1);

    return (
      <div
        data-testid="live-ai-thinking-card"
        className="w-full max-w-[94%] rounded-2xl border border-[#D96B38]/35 bg-[#FAF8F5] px-3.5 py-2.5 shadow-2xs [[data-theme='OBSIDIAN_DARK']_&]:border-[#D96B38]/40 [[data-theme='OBSIDIAN_DARK']_&]:bg-[#1D1916]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#D96B38]" />
            <span className="truncate text-xs font-bold text-[#D96B38]">{tCopy.liveTitle}</span>
            <span className="font-mono-num rounded-full bg-[#D96B38]/12 px-2 py-0.5 text-[10px] font-bold text-[#D96B38]">
              {secs}s
            </span>
          </div>
          {props.onAbort && (
            <button
              type="button"
              data-attr="thinking-abort-btn"
              onClick={props.onAbort}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[10px] font-bold text-rose-600 transition-colors hover:bg-rose-600 hover:text-white dark:text-rose-400"
            >
              <Square className="h-2.5 w-2.5 fill-current" />
              <span>{tCopy.stopBtn}</span>
            </button>
          )}
        </div>

        <ul className="mt-2 space-y-1">
          {steps.map((step, i) => {
            const label = tCopy.steps[step.key] ?? step.detail ?? step.key;
            const running = step.status === 'running';
            return (
              <li key={`${step.key}-${i}`} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="flex min-w-0 items-center gap-1.5">
                  {running ? (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[#D96B38]" strokeWidth={2} />
                  ) : (
                    <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-500" strokeWidth={2} />
                  )}
                  <span className={running ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}>
                    {label}
                  </span>
                  {step.detail && (
                    <span className="truncate text-[10px] text-[var(--text-muted)]">· {step.detail}</span>
                  )}
                </span>
                {typeof step.durationMs === 'number' && !running && (
                  <span className="font-mono-num shrink-0 text-[10px] text-[var(--text-muted)]">
                    {(step.durationMs / 1000).toFixed(2)}s
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  if (props.steps.length === 0) return null;
  const computedMs =
    props.totalMs ??
    props.steps.reduce((acc, s) => acc + (typeof s.durationMs === 'number' ? s.durationMs : 280), 0);
  const secsLabel = Math.max(0.1, computedMs / 1000).toFixed(1);

  return (
    <div data-testid="collapsed-ai-thinking" className="mb-1 max-w-[94%]">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        data-attr="toggle-thinking-accordion"
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E6DFD5] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-semibold text-[#D96B38] transition-colors hover:border-[#D96B38]/50 [[data-theme='OBSIDIAN_DARK']_&]:border-[#2E2823] [[data-theme='OBSIDIAN_DARK']_&]:bg-[#1D1916]"
      >
        <Sparkles className="h-3 w-3 shrink-0" strokeWidth={1.8} />
        <span>{fmtCopy(tCopy.collapsedTitle, { secs: secsLabel })}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <ul className="mt-1.5 space-y-1 rounded-xl border border-[#E6DFD5] bg-[#FAF8F5] px-3 py-2 text-[11px] [[data-theme='OBSIDIAN_DARK']_&]:border-[#2E2823] [[data-theme='OBSIDIAN_DARK']_&]:bg-[#1D1916]">
          {props.steps.map((step, idx) => (
            <li key={`${step.key}-${idx}`} className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 text-[var(--text-secondary)]">
                <CheckCircle2 className="h-3 w-3 shrink-0 text-[#D96B38]" strokeWidth={1.85} />
                <span>{tCopy.steps[step.key] ?? step.key}</span>
                {step.detail && (
                  <span className="truncate text-[10px] text-[var(--text-muted)]">· {step.detail}</span>
                )}
              </span>
              {typeof step.durationMs === 'number' && (
                <span className="font-mono-num shrink-0 text-[10px] text-[var(--text-muted)]">
                  {(step.durationMs / 1000).toFixed(2)}s
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
