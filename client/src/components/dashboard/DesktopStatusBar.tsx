import { lazy, Suspense, useState } from 'react';
import { Check, Moon, RefreshCw, Sun } from 'lucide-react';
import { isElectronApp } from '../../hooks/useAppVersionCheck';
import type { NetworkConnectionState } from '../../hooks/useNetworkStatus';
import { useTranslation } from '../../i18n/I18nContext';
import type { PastelTheme } from '../../types/models';
import type { LegalModalTab } from '../common/LegalInfoModal';

const LegalInfoModal = lazy(() =>
  import('../common/LegalInfoModal').then((m) => ({ default: m.LegalInfoModal }))
);

interface DesktopStatusBarProps {
  workStartHour?: string;
  workEndHour?: string;
  networkStatus: NetworkConnectionState;
  activeTheme: PastelTheme;
  onToggleThemeMode: () => void;
  otaCheckStatus?: 'idle' | 'checking' | 'latest' | 'available';
  onCheckForUpdate?: () => void;
}

export function DesktopStatusBar({
  networkStatus,
  activeTheme,
  onToggleThemeMode,
  otaCheckStatus = 'idle',
  onCheckForUpdate,
}: DesktopStatusBarProps) {
  const { lang, t } = useTranslation();
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalModalTab>('terms');
  const isDark = activeTheme === 'OBSIDIAN_DARK';
  const checkUpdateLabel =
    otaCheckStatus === 'checking'
      ? (lang === 'ja' ? '確認中...' : lang === 'en' ? 'Checking...' : 'Đang kiểm tra...')
      : otaCheckStatus === 'latest'
        ? (lang === 'ja' ? '最新版' : lang === 'en' ? 'Up to date' : 'Mới nhất')
        : (lang === 'ja' ? '更新を確認' : lang === 'en' ? 'Check updates' : 'Kiểm tra cập nhật');

  return (
    <>
      <footer
        data-testid="desktop-status-bar"
        className="hidden h-7 shrink-0 items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-[11px] text-[var(--text-muted)] transition-colors duration-300 lg:flex"
      >
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                networkStatus === 'local_lock'
                  ? 'bg-[var(--accent-primary)]'
                  : networkStatus === 'online'
                    ? 'bg-emerald-500'
                    : networkStatus === 'waking'
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-rose-500'
              }`}
            />
            <span>{t.workspace.nav.workspaceLabel}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">v{__APP_VERSION__}</span>
          {isElectronApp && onCheckForUpdate && (
            <button
              type="button"
              disabled={otaCheckStatus === 'checking'}
              data-attr="statusbar-check-update-btn"
              onClick={onCheckForUpdate}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-[#D96B38] hover:text-[#D96B38] disabled:opacity-60"
            >
              {otaCheckStatus === 'latest' ? (
                <Check className="h-2.5 w-2.5 text-emerald-500" strokeWidth={1.75} />
              ) : (
                <RefreshCw className={`h-2.5 w-2.5 ${otaCheckStatus === 'checking' ? 'animate-spin text-[#D96B38]' : ''}`} strokeWidth={1.75} />
              )}
              <span>{checkUpdateLabel}</span>
            </button>
          )}
          <span aria-hidden="true" className="hidden 2xl:inline">·</span>
          <span data-testid="workspace-author-signature" className="hidden font-semibold text-[#D96B38] 2xl:inline">
            Crafted by Anh Kiệt · Pixel Planner Studio
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden xl:inline">{t.workspace.nav.shortcutsHint}</span>
          <button
            type="button"
            onClick={onToggleThemeMode}
            data-attr="statusbar-theme-toggle"
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text-primary)] transition-all duration-150 hover:border-[#D96B38] active:scale-[0.985]"
          >
            {isDark ? <Moon className="h-3 w-3 text-[#D96B38]" /> : <Sun className="h-3 w-3 text-[#D96B38]" />}
            <span>{isDark ? t.common.themes.dark : t.common.themes.light}</span>
          </button>
          <button
            type="button"
            onClick={() => { setLegalTab('privacy'); setLegalOpen(true); }}
            className="cursor-pointer text-[11px] hover:text-[var(--text-primary)] hover:underline"
          >
            {t.workspace.nav.legalShort}
          </button>
        </div>
      </footer>

      {legalOpen && (
        <Suspense fallback={null}>
          <LegalInfoModal
            open={legalOpen}
            activeTab={legalTab}
            onSelectTab={setLegalTab}
            onClose={() => setLegalOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
}
