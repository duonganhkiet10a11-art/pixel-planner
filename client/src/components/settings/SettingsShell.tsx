import type { ReactNode } from 'react';
import { BookOpen, Bot, Database, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';

export type SettingsTabId = 'profile' | 'ai' | 'security' | 'backup';

export function SettingsShell({
  activeTab,
  onChangeTab,
  onOpenLanding,
  children,
}: {
  activeTab: SettingsTabId;
  onChangeTab: (tab: SettingsTabId) => void;
  localOnlyLock?: boolean;
  onOpenLanding?: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const SETTINGS_TABS: {
    id: SettingsTabId;
    label: string;
    shortLabel: string;
    Icon: typeof UserCircle2;
  }[] = [
    { id: 'profile', label: t.workspace.nav.settings, shortLabel: t.workspace.nav.settings, Icon: UserCircle2 },
    { id: 'ai', label: t.workspace.nav.aiAssistant, shortLabel: t.workspace.nav.aiShort, Icon: Bot },
    { id: 'security', label: t.workspace.settings.securityHeading, shortLabel: t.workspace.settings.securityHeading, Icon: ShieldCheck },
    { id: 'backup', label: 'Backup & Push', shortLabel: 'Backup', Icon: Database },
  ];
  return (
    <div className="settings-ios-inputs settings-shell-grid w-full max-w-full overflow-x-hidden pt-[env(safe-area-inset-top)] pb-[max(2rem,env(safe-area-inset-bottom))]">
      {/* Desktop PC (>=1280px) fixed 220px left column; Mobile & Tablet (<1280px) 2x2 grid tabs */}
      <aside className="flex min-w-0 flex-col justify-between gap-3 border-0 bg-transparent px-0 py-0 shadow-none xl:sticky xl:top-4 xl:min-h-[480px] xl:rounded-3xl xl:border xl:border-[var(--border-hairline)] xl:bg-[var(--bg-surface)] xl:p-3.5 xl:shadow-[0_12px_32px_-12px_rgba(31,27,24,0.06)]">
        <div className="space-y-3">
          <h2 className="font-editorial px-0.5 text-xl font-semibold text-[var(--text-primary)] sm:text-2xl xl:px-2">
            {t.workspace.nav.settings}
          </h2>

          <nav
            aria-label="Danh mục cài đặt"
            className="grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 md:grid-cols-4 xl:flex xl:flex-col xl:gap-1.5 xl:border-0 xl:bg-transparent xl:p-0"
          >
            {SETTINGS_TABS.map(({ id, label, shortLabel, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-attr={`settings-tab-${id}`}
                  onClick={() => onChangeTab(id)}
                  className={`flex min-h-[44px] w-full min-w-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors md:justify-start ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                  <span className="truncate xl:hidden">{shortLabel}</span>
                  <span className="hidden truncate xl:inline">{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {onOpenLanding && (
          <div className="hidden border-t border-[var(--border-hairline)] pt-3 xl:block">
            <button
              type="button"
              onClick={onOpenLanding}
              data-attr="settings-open-showcase"
              className="inline-flex min-h-[36px] w-full cursor-pointer items-center gap-2 rounded-xl px-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--accent-primary)]"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              <span className="truncate">{t.workspace.nav.backLanding}</span>
            </button>
          </div>
        )}
      </aside>

      <div className="settings-main-column space-y-5">
        {children}

        {onOpenLanding && (
          <div className="pt-2 text-center xl:hidden">
            <button
              type="button"
              onClick={onOpenLanding}
              data-attr="settings-open-showcase-mobile"
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] underline-offset-4 hover:text-[var(--accent-primary)] hover:underline"
            >
              <BookOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>{t.workspace.nav.backLanding}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
