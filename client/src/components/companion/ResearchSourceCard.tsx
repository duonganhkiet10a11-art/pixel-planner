import { useState } from 'react';
import { CalendarPlus, Check, ExternalLink, FileText, Globe } from 'lucide-react';
import type { ExecutionStepItem, TaskCategory, TaskPriority, WebSourceMeta } from '../../types/models';
import { LuxuryButton } from '../ui';

export interface PlanTaskCandidate {
  title: string;
  scheduledTime?: string;
  durationMinutes?: number;
  priority?: TaskPriority;
  category?: TaskCategory;
  fixed?: boolean;
  action?: 'create' | 'reschedule';
}

export interface MessageReceiptMeta {
  sources: WebSourceMeta[];
  intent?: 'general_chat' | 'schedule_action';
  proposedTasks?: PlanTaskCandidate[];
  executionSteps?: ExecutionStepItem[];
  isApplied: boolean;
  providerUsed?: string;
}

export function parseMessageReceiptMeta(raw?: string | null): MessageReceiptMeta {
  if (!raw) return { sources: [], isApplied: false };
  try {
    const parsed = JSON.parse(raw) as {
      sources?: WebSourceMeta[];
      intent?: 'general_chat' | 'schedule_action';
      proposedTasks?: PlanTaskCandidate[];
      executionSteps?: ExecutionStepItem[];
      isApplied?: boolean;
      providerUsed?: string;
    };
    return {
      sources: Array.isArray(parsed.sources) ? parsed.sources : [],
      intent: parsed.intent === 'general_chat' || parsed.intent === 'schedule_action' ? parsed.intent : undefined,
      proposedTasks: Array.isArray(parsed.proposedTasks) ? parsed.proposedTasks : undefined,
      executionSteps: Array.isArray(parsed.executionSteps) ? parsed.executionSteps : undefined,
      isApplied: Boolean(parsed.isApplied),
      providerUsed: typeof parsed.providerUsed === 'string' ? parsed.providerUsed : undefined,
    };
  } catch {
    return { sources: [], isApplied: false };
  }
}

export function extractPlanTasksFromMarkdown(content: string): PlanTaskCandidate[] {
  const lines = content.split(/\r?\n/);
  const tasks: PlanTaskCandidate[] = [];
  let inPlanSection = false;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (/^#{1,3}\s+.*(?:kế hoạch|hành động|checklist|đầu việc|lịch trình)/i.test(trimmed)) {
      inPlanSection = true;
      continue;
    }
    if (/^#{1,3}\s+/.test(trimmed) && inPlanSection) {
      inPlanSection = false;
    }

    const isCheckbox = /^[-*]\s+\[\s*[xX ]?\s*\]\s+/.test(trimmed);
    const isPlanBullet = inPlanSection && (/^[-*•]\s+/.test(trimmed) || /^\d+[.)]\s+/.test(trimmed));
    if (!isCheckbox && !isPlanBullet) continue;

    let clean = trimmed
      .replace(/^[-*]\s+\[\s*[xX ]?\s*\]\s+/, '')
      .replace(/^(?:[-*•]|\d+[.)])\s+/, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .trim();

    if (clean.length < 4 || clean.length > 160) continue;

    const timeMatch = clean.match(/\b([01]?\d|2[0-3])[:h]([0-5]\d)?\b/);
    let scheduledTime: string | undefined;
    if (timeMatch) {
      scheduledTime = `${timeMatch[1].padStart(2, '0')}:${(timeMatch[2] ?? '00').padStart(2, '0')}`;
      clean = clean.replace(/\s*\(?\b([01]?\d|2[0-3])[:h]([0-5]\d)?\)?\s*/g, ' ').trim();
    }
    const priority: TaskPriority = /ưu tiên|khẩn|quan trọng|high/i.test(clean) ? 'HIGH' : 'MEDIUM';
    if (clean) tasks.push({ title: clean.slice(0, 120), scheduledTime, priority });
    if (tasks.length >= 16) break;
  }
  return tasks;
}

export function ResearchSourceBar({
  messageId,
  sources,
  planTasks,
  isApplied = false,
  disabled,
  onBatchAddTasks,
}: {
  messageId?: string;
  sources: WebSourceMeta[];
  planTasks: PlanTaskCandidate[];
  isApplied?: boolean;
  disabled?: boolean;
  onBatchAddTasks?: (tasks: PlanTaskCandidate[], messageId?: string) => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [localAdded, setLocalAdded] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const added = Boolean(isApplied || localAdded);

  if (sources.length === 0 && planTasks.length === 0) return null;

  const handleAddAll = async () => {
    if (!onBatchAddTasks || planTasks.length === 0 || adding || added) return;
    setAdding(true);
    try {
      await onBatchAddTasks(planTasks, messageId);
      setLocalAdded(true);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="mt-1.5 flex flex-col gap-2">
      {sources.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {sources.map((src) =>
            src.via === 'local-rag' ? (
              <span
                key={src.url}
                title={src.snippet || src.title}
                data-attr="rag-source-pill"
                className="tactile-btn tactile-btn-secondary inline-flex min-h-[34px] max-w-[240px] items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
              >
                <FileText className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                <span className="truncate">{src.title}</span>
              </span>
            ) : (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                title={src.title}
                data-attr="research-source-pill"
                className="tactile-btn tactile-btn-secondary inline-flex min-h-[34px] max-w-[230px] items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
              >
                <Globe className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                <span className="truncate">{src.domain !== 'blocked' ? src.domain : 'Nguồn bị chặn'}</span>
                <ExternalLink className="h-2.5 w-2.5 shrink-0 text-[var(--text-muted)]" />
              </a>
            )
          )}
        </div>
      )}

      {planTasks.length > 0 && onBatchAddTasks && (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-2xs">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
            <Check className="h-4 w-4 rounded-full bg-[var(--accent-primary)] p-0.5 text-[var(--accent-contrast)]" />
            <span>Kế hoạch đề xuất ({planTasks.length} đầu việc)</span>
          </div>
          <ul className="space-y-1.5 text-xs">
            {(expanded ? planTasks : planTasks.slice(0, 4)).map((pt, idx) => {
              const dotColors = ['bg-[var(--accent-primary)]', 'bg-[var(--accent-secondary)]', 'bg-[#F59E0B]', 'bg-[#D96B38]'];
              return (
                <li
                  key={`${pt.title}-${idx}`}
                  style={{ animationDelay: `${Math.min(idx, 10) * 35}ms` }}
                  className="animate-stagger-item flex items-center justify-between gap-2"
                >
                  <span className="flex min-w-0 items-center gap-2 text-[var(--text-primary)]">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${dotColors[idx % dotColors.length]}`} />
                    <span className="truncate font-medium">{pt.title}</span>
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {expanded && pt.priority === 'HIGH' && (
                      <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">Ưu tiên</span>
                    )}
                    {pt.scheduledTime && (
                      <span className="font-mono-num text-[11px] text-[var(--text-muted)]">{pt.scheduledTime}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <LuxuryButton
              variant={added ? 'ghost' : 'primary'}
              size="sm"
              loading={adding}
              disabled={disabled || added}
              data-attr="research-add-all-tasks"
              onClick={() => void handleAddAll()}
              className="flex-1 sm:flex-none"
              leftIcon={added ? undefined : <CalendarPlus className="h-3.5 w-3.5" />}
            >
              {added ? '✓ Đã áp dụng lịch' : 'Áp dụng lịch'}
            </LuxuryButton>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="min-h-[36px] cursor-pointer rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)]"
            >
              {expanded ? 'Thu gọn' : 'Xem chi tiết'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
