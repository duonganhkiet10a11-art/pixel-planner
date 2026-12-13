import { lazy, Suspense, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { PastelTheme } from '../../types/models';
import type { LegalModalTab } from '../common/LegalInfoModal';

const LegalInfoModal = lazy(() =>
  import('../common/LegalInfoModal').then((m) => ({ default: m.LegalInfoModal }))
);

interface DesktopStatusBarProps {
  workStartHour?: string;
  workEndHour?: string;
  isConnected: boolean;
  localOnlyLock: boolean;
  activeTheme: PastelTheme;
  onToggleThemeMode: () => void;
}

export function DesktopStatusBar({
  isConnected,
  localOnlyLock,
  activeTheme,
  onToggleThemeMode,
}: DesktopStatusBarProps) {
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
                localOnlyLock
                  ? 'bg-[var(--accent-primary)]'
                  : isConnected
                    ? 'bg-emerald-500'
                    : 'bg-amber-400'
              }`}
            />
            <span>Workspace</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">v{__APP_VERSION__}</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden xl:inline">Ctrl+N Phiên mới · Ctrl+K Bảng lệnh</span>
          <button
            type="button"
            onClick={onToggleThemeMode}
            data-attr="statusbar-theme-toggle"
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text-primary)] transition-transform duration-150 hover:border-[var(--accent-border)] active:scale-[0.985]"
          >
            {isDark ? <Moon className="h-3 w-3 text-[var(--accent-primary)]" /> : <Sun className="h-3 w-3 text-[var(--accent-primary)]" />}
            <span>{isDark ? 'Obsidian' : 'Kem Ấm'}</span>
          </button>
          <button
            type="button"
            onClick={() => { setLegalTab('privacy'); setLegalOpen(true); }}
            className="cursor-pointer text-[11px] hover:text-[var(--text-primary)] hover:underline"
          >
            Pháp lý &amp; DPO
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
