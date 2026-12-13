import { lazy, Suspense, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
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
}

export function DesktopStatusBar({
  networkStatus,
  activeTheme,
  onToggleThemeMode,
}: DesktopStatusBarProps) {
  const { t } = useTranslation();
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalModalTab>('terms');
  const isDark = activeTheme === 'OBSIDIAN_DARK';

  return (
    <>
      <footer
        data-testid="desktop-status-bar"
        className="hidden h-7 shrink-0 items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/92 px-4 text-[11px] text-[var(--text-muted)] backdrop-blur-md lg:flex"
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
            <span>Workspace</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">v{__APP_VERSION__}</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden xl:inline">{t.workspace.nav.shortcutsHint}</span>
          <button
            type="button"
            onClick={onToggleThemeMode}
            data-attr="statusbar-theme-toggle"
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text-primary)] transition-transform duration-150 hover:border-[var(--accent-border)] active:scale-[0.985]"
          >
            {isDark ? <Moon className="h-3 w-3 text-[var(--accent-primary)]" /> : <Sun className="h-3 w-3 text-[var(--accent-primary)]" />}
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
