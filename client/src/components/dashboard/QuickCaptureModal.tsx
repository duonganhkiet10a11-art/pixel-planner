import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CornerDownLeft, Loader2, Sparkles, X } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getRetentionCopy } from '../../i18n/retentionCopy';
import { apiFetch, canAccessProtectedApi } from '../../lib/api';
import type { Task, UserSetting } from '../../types/models';
import { parseBrainDumpText } from '../../utils/brainDumpParser';
import { getVietnamToday } from '../../utils/dateTime';

interface DesktopQcBridge {
  hideQuickCapture?: () => Promise<unknown>;
  notifyQuickCaptureCreated?: (payload: unknown) => Promise<unknown>;
  onQuickCaptureOpen?: (cb: () => void) => () => void;
}

interface QuickCaptureModalProps {
  open: boolean;
  standalone?: boolean;
  isAuthenticated?: boolean;
  existingTasks?: Task[];
  settings: UserSetting;
  onClose: () => void;
  onCreatedTasks?: (created: Array<{ title: string; dueTime?: string; durationMinutes?: number; category: Task['category']; priority: Task['priority'] }>) => Promise<void> | void;
  onToast?: (title: string, body: string) => void;
}

export function QuickCaptureModal({
  open,
  standalone = false,
  isAuthenticated = false,
  existingTasks = [],
  settings,
  onClose,
  onCreatedTasks,
  onToast,
}: QuickCaptureModalProps) {
  const { lang, fmt } = useTranslation();
  const copy = getRetentionCopy(lang).quickCapture;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open && !standalone) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open, standalone]);

  useEffect(() => {
    const win = window as unknown as { pixelDesktop?: DesktopQcBridge };
    const unsub = win.pixelDesktop?.onQuickCaptureOpen?.(() => {
      setText('');
      setErrorMsg(null);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    });
    return () => unsub?.();
  }, []);

  useEffect(() => {
    if (!open && !standalone) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (standalone) {
          const bridge = (window as unknown as { pixelDesktop?: DesktopQcBridge }).pixelDesktop;
          void bridge?.hideQuickCapture?.();
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, standalone, onClose]);

  if (!open && !standalone) return null;

  const submitCapture = async (e?: FormEvent) => {
    e?.preventDefault();
    const raw = text.trim();
    if (!raw || busy) {
      if (!raw) setErrorMsg(copy.emptyError);
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    const today = getVietnamToday();
    const candidates = parseBrainDumpText(raw, existingTasks, settings);
    const payloadTasks =
      candidates.length > 0
        ? candidates.map((c) => ({
            title: c.title,
            dueTime: c.scheduledTime,
            scheduledTime: c.scheduledTime,
            durationMinutes: c.durationMinutes,
            priority: c.priority,
            category: c.category,
          }))
        : [{ title: raw.slice(0, 120), dueTime: undefined, scheduledTime: undefined, durationMinutes: 45, priority: 'MEDIUM' as const, category: 'WORK' as const }];

    try {
      let persistedRemotely = false;
      if (isAuthenticated && canAccessProtectedApi()) {
        const res = await apiFetch('/api/ai/add-plan-tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dueDate: today,
            tasks: payloadTasks.map((t) => ({
              title: t.title,
              scheduledTime: t.scheduledTime,
              durationMinutes: t.durationMinutes,
              priority: t.priority,
              category: t.category,
            })),
          }),
        });
        if (!res.ok) {
          setErrorMsg(
            lang === 'ja'
              ? '予定を保存できませんでした。もう一度お試しください。'
              : lang === 'en'
                ? 'Could not save tasks to your account. Please try again.'
                : 'Không thể lưu công việc lên máy chủ. Vui lòng thử lại.'
          );
          return;
        }
        persistedRemotely = true;
      }

      if (persistedRemotely || !isAuthenticated) {
        await onCreatedTasks?.(payloadTasks);
      }
      const summary = fmt(copy.addedToast, { count: payloadTasks.length });
      onToast?.(copy.title, summary);
      setText('');

      if (standalone) {
        const bridge = (window as unknown as { pixelDesktop?: DesktopQcBridge }).pixelDesktop;
        await bridge?.notifyQuickCaptureCreated?.({ count: payloadTasks.length, summary, tasks: payloadTasks });
        await bridge?.hideQuickCapture?.();
      }
      onClose();
    } catch {
      setErrorMsg(copy.emptyError);
    } finally {
      setBusy(false);
    }
  };

  const panel = (
    <form
      onSubmit={(e) => void submitCapture(e)}
      data-testid="quick-capture-modal"
      className={`w-full overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_24px_64px_-16px_rgba(31,27,24,0.28)] ${
        standalone ? 'h-full rounded-2xl border-[var(--border-hairline)]' : 'max-w-xl'
      }`}
    >
      <div className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] px-4 py-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#D96B38]/12 text-[#D96B38]">
          <Sparkles className="h-4 w-4" strokeWidth={1.8} />
        </span>
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (errorMsg) setErrorMsg(null);
          }}
          data-attr="quick-capture-input"
          placeholder={copy.placeholder}
          className="min-w-0 flex-1 bg-transparent text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => {
            if (standalone) {
              const bridge = (window as unknown as { pixelDesktop?: DesktopQcBridge }).pixelDesktop;
              void bridge?.hideQuickCapture?.();
            }
            onClose();
          }}
          aria-label="Close"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-canvas)]/70 px-4 py-2.5">
        <p className="min-w-0 text-[11px] text-[var(--text-muted)]">
          {errorMsg ? <span className="font-medium text-rose-500">{errorMsg}</span> : copy.hint}
        </p>
        <button
          type="submit"
          disabled={busy}
          data-attr="quick-capture-submit"
          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#D96B38] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#C25928] disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CornerDownLeft className="h-3.5 w-3.5" />}
          <span>{busy ? copy.submitting : copy.submit}</span>
        </button>
      </div>
    </form>
  );

  if (standalone) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-[var(--bg-canvas)] p-2">
        {panel}
      </div>
    );
  }

  return (
    <div
      style={{ zIndex: 80 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[80] flex items-start justify-center bg-black/45 px-3 pt-[16vh] backdrop-blur-xs"
    >
      {panel}
    </div>
  );
}
