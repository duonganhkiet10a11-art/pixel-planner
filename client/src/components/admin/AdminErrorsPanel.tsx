import { useState } from 'react';
import { Check, CheckCircle2, Copy, ShieldAlert, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { SystemErrorLogItem } from '../../types/models';

interface AdminErrorsPanelProps {
  items: SystemErrorLogItem[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onUnauthorized: () => void;
}

const SOURCE_BADGES: Record<string, string> = {
  CLIENT: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
  SERVER: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
  SECURITY: 'bg-amber-500/15 text-[#B45309] dark:text-amber-300',
};

function buildFixPrompt(err: SystemErrorLogItem): string {
  return [
    `[Nguồn lỗi]: ${err.source} (${err.level}) · Lặp ${err.occurrenceCount} lần`,
    `[Route]: ${err.route || 'N/A'}`,
    `[Message]: ${err.message}`,
    `[Stack Trace]: ${err.stackTrace || 'Không có stack trace'}`,
  ].join('\n');
}

export function AdminErrorsPanel({ items, loading, onRefresh, onUnauthorized }: AdminErrorsPanelProps) {
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'CLIENT' | 'SERVER' | 'SECURITY'>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const visibleItems = items.filter((it) => sourceFilter === 'ALL' || it.source === sourceFilter);
  const resolvedCount = items.filter((it) => it.resolved).length;

  const handleCopyPrompt = async (err: SystemErrorLogItem) => {
    await navigator.clipboard.writeText(buildFixPrompt(err)).catch(() => {});
    setCopiedId(err.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleToggleResolve = async (err: SystemErrorLogItem) => {
    setBusyId(err.id);
    try {
      const res = await apiFetch(`/api/admin/errors/${encodeURIComponent(err.id)}/resolve`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resolved: !err.resolved }),
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handlePurgeResolved = async () => {
    const res = await apiFetch('/api/admin/errors/resolved', { method: 'DELETE' });
    if (res.status === 401 || res.status === 403) {
      onUnauthorized();
      return;
    }
    await onRefresh();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'CLIENT', 'SERVER', 'SECURITY'] as const).map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setSourceFilter(src)}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                sourceFilter === src
                  ? 'bg-[#C85A28] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {src === 'ALL' ? 'Tất cả nguồn' : src}
            </button>
          ))}
        </div>

        {resolvedCount > 0 && (
          <button
            type="button"
            onClick={() => void handlePurgeResolved()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-rose-600 hover:border-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            Dọn {resolvedCount} log đã sửa
          </button>
        )}
      </div>

      {loading && visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)]">
          Đang tải nhật ký lỗi...
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
          <CheckCircle2 className="mx-auto h-7 w-7 text-[#15803D]" strokeWidth={1.75} />
          <div className="mt-2 text-sm font-semibold text-[var(--text-primary)]">Hệ thống hoạt động ổn định</div>
          <div className="mt-0.5 text-xs text-[var(--text-muted)]">Chưa ghi nhận lỗi nào trong nhóm đang lọc.</div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleItems.map((err) => (
            <div
              key={err.id}
              className={`rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 transition-opacity ${
                err.resolved ? 'opacity-65' : ''
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        SOURCE_BADGES[err.source] || 'bg-stone-500/15 text-stone-600'
                      }`}
                    >
                      {err.source}
                    </span>
                    <span className="font-mono-num rounded-md bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-bold text-[#C85A28]">
                      ×{err.occurrenceCount}
                    </span>
                    {err.resolved && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-[#15803D] dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        Resolved
                      </span>
                    )}
                    <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                      {new Date(err.lastSeenAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
                    </span>
                  </div>
                  <div className="mt-1.5 break-words text-xs font-semibold text-[var(--text-primary)]">
                    {err.message}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                    <span>Route: {err.route || '--'}</span>
                    {err.userEmail && <span>User: {err.userEmail}</span>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyPrompt(err)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[#C85A28]"
                  >
                    {copiedId === err.id ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedId === err.id ? 'Đã chép Prompt' : 'Sao chép Prompt sửa lỗi'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === err.id}
                    onClick={() => void handleToggleResolve(err)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                      err.resolved
                        ? 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                        : 'bg-[#15803D] text-white hover:opacity-90'
                    }`}
                  >
                    {err.resolved ? <ShieldAlert className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    {err.resolved ? 'Mở lại' : 'Đánh dấu đã sửa'}
                  </button>
                </div>
              </div>

              {err.stackTrace && (
                <pre className="mt-2.5 max-h-24 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[10px] leading-relaxed text-[var(--text-muted)]">
                  {err.stackTrace}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
