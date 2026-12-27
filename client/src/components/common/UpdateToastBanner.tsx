import { CheckCircle2, RefreshCw, Sparkles, X } from 'lucide-react';
import { isElectronApp, useAppVersionCheck } from '../../hooks/useAppVersionCheck';
import { useTranslation } from '../../i18n/I18nContext';

export function UpdateToastBanner() {
  const { t, lang, fmt } = useTranslation();
  const { pendingUpdate, justUpdatedVersion, isInstallingUpdate, applyUpdateNow, dismissUpdate, dismissUpdatedToast } = useAppVersionCheck();

  if (!isElectronApp) return null;

  const openWhatsNew = () => {
    dismissUpdatedToast();
    window.dispatchEvent(new CustomEvent('pp:open-whats-new'));
  };

  if (justUpdatedVersion && !pendingUpdate) {
    return (
      <div
        role="status"
        data-attr="update-applied-toast"
        className="fixed bottom-9 right-4 z-[90] flex max-w-sm items-start gap-2.5 rounded-2xl border border-[var(--accent-border)] bg-[var(--bg-surface)] px-4 py-3 text-xs shadow-[0_16px_40px_-12px_rgba(31,27,24,0.18)]"
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
        <div className="min-w-0 flex-1 space-y-1.5 text-[var(--text-primary)]">
          <div>{fmt(t.common.newVersionReady, { version: justUpdatedVersion })}</div>
          <button
            type="button"
            onClick={openWhatsNew}
            data-attr="update-toast-whats-new-btn"
            className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 text-[11px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)]"
          >
            <Sparkles className="h-3 w-3" />
            <span>{t.common.whatsNewBtn}</span>
          </button>
        </div>
        <button
          type="button"
          aria-label={t.common.close}
          onClick={dismissUpdatedToast}
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-canvas)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  if (!pendingUpdate) return null;

  const isDesktopReady = pendingUpdate.source === 'desktop';
  const rawHighlights = pendingUpdate.highlights;
  const localizedHighlights = Array.isArray(rawHighlights)
    ? rawHighlights
    : rawHighlights?.[lang] ?? rawHighlights?.vi ?? [];

  return (
    <aside
      role="status"
      aria-live="polite"
      data-attr="update-available-banner"
      className="fixed bottom-4 right-4 z-[95] w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[0_16px_40px_-12px_rgba(31,27,24,0.2)] sm:bottom-5 sm:right-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--accent-primary)]">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <div>
            <div className="text-xs font-bold text-[var(--text-primary)]">
              {isDesktopReady ? t.common.desktopUpdateReady : fmt(t.common.newVersionAvailable, { version: pendingUpdate.version })}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {isDesktopReady ? t.common.desktopUpdateDesc : t.common.webUpdateDesc}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={dismissUpdate}
          aria-label={t.common.close}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-canvas)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {localizedHighlights.length > 0 && (
        <ul className="mt-2.5 space-y-1 border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--text-muted)]">
          {localizedHighlights.slice(0, 2).map((item) => (
            <li key={item} className="truncate">• {item}</li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={dismissUpdate}
          className="min-h-[38px] cursor-pointer rounded-xl px-3 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-canvas)]"
        >
          {t.common.later}
        </button>
        <button
          type="button"
          disabled={isInstallingUpdate}
          data-attr="update-apply-now-btn"
          onClick={applyUpdateNow}
          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--accent-contrast)] shadow-2xs transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-wait disabled:opacity-90"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isInstallingUpdate ? 'animate-spin' : ''}`} />
          <span>
            {isInstallingUpdate
              ? t.common.installingUpdate
              : isDesktopReady
                ? t.common.restartToUpdate
                : t.common.updateNow}
          </span>
        </button>
      </div>
    </aside>
  );
}
