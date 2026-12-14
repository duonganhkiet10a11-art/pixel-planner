import {
  CalendarCheck2,
  Globe,
  HardDrive,
  PanelLeft,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getBillingCopy } from '../../i18n/billingCopy';
import type { PlanTier } from '../../types/models';
import { BrandLogo } from '../common/BrandLogo';
import { PlanTierBadge } from '../billing/PlanTierBadge';

export type DesktopWorkspaceView = 'ai' | 'today' | 'calendar' | 'settings' | 'admin';
export type DesktopToolModalTab = 'disk' | 'audit' | 'notifications' | null;

interface DesktopNavRailProps {
  activeView: DesktopWorkspaceView;
  activeTool?: DesktopToolModalTab;
  sidebarOpen: boolean;
  currentPlan?: PlanTier;
  isAdmin?: boolean;
  adminBadgeCount?: number;
  onOpenPlanUpgrade?: (plan?: PlanTier) => void;
  onSelectView: (view: DesktopWorkspaceView) => void;
  onToggleSidebar: () => void;
  onOpenTool: (tool: Exclude<DesktopToolModalTab, null>) => void;
}

export function DesktopNavRail({
  activeView,
  activeTool = null,
  sidebarOpen,
  currentPlan = 'FREE',
  isAdmin = false,
  adminBadgeCount = 0,
  onOpenPlanUpgrade,
  onSelectView,
  onToggleSidebar,
  onOpenTool,
}: DesktopNavRailProps) {
  const { lang, t } = useTranslation();
  const billingCopy = getBillingCopy(lang);

  const navItems: {
    id: string;
    label: string;
    shortLabel: string;
    Icon: typeof Sparkles;
    active: boolean;
    onClick: () => void;
    attr: string;
  }[] = [
    {
      id: 'ai',
      label: t.workspace.nav.aiAssistant,
      shortLabel: t.workspace.nav.aiShort,
      Icon: Sparkles,
      active: activeView === 'ai' && !activeTool,
      onClick: () => onSelectView('ai'),
      attr: 'rail-ai',
    },
    {
      id: 'today',
      label: t.workspace.nav.schedule,
      shortLabel: t.workspace.nav.scheduleShort,
      Icon: CalendarCheck2,
      active: (activeView === 'today' || activeView === 'calendar') && !activeTool,
      onClick: () => onSelectView('today'),
      attr: 'rail-today',
    },
    {
      id: 'disk',
      label: t.workspace.nav.disk,
      shortLabel: t.workspace.nav.diskShort,
      Icon: HardDrive,
      active: activeTool === 'disk',
      onClick: () => onOpenTool('disk'),
      attr: 'rail-disk',
    },
    {
      id: 'audit',
      label: t.workspace.nav.audit,
      shortLabel: t.workspace.nav.auditShort,
      Icon: Globe,
      active: activeTool === 'audit',
      onClick: () => onOpenTool('audit'),
      attr: 'rail-audit',
    },
  ];

  const isSessionsActive = sidebarOpen && activeView === 'ai' && !activeTool;

  return (
    <aside
      aria-label="Workspace navigation"
      data-testid="desktop-nav-rail"
      className="hidden w-[56px] shrink-0 flex-col items-center border-r border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-3 transition-colors duration-300 lg:flex"
    >
      <div className="flex w-full flex-col items-center gap-2 px-1">
        <button
          type="button"
          onClick={() => onSelectView('ai')}
          title="Pixel Planner Workspace"
          aria-label="Pixel Planner Workspace"
          className="mb-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-2xl transition-transform duration-150 hover:scale-105 active:scale-[0.985]"
        >
          <BrandLogo size="sm" />
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          data-attr="rail-toggle-sidebar"
          title={isSessionsActive ? t.workspace.nav.collapseSidebar : t.workspace.nav.expandSidebar}
          aria-label={isSessionsActive ? t.workspace.nav.collapseSidebar : t.workspace.nav.expandSidebar}
          className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-all duration-150 active:scale-[0.985] ${
            isSessionsActive
              ? 'border-[#D96B38]/40 bg-[#D96B38]/12 text-[#D96B38]'
              : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
          }`}
        >
          <PanelLeft className="h-4 w-4" strokeWidth={1.8} />
        </button>

        <div className="my-0.5 h-px w-7 bg-[var(--border-hairline)]" />

        {navItems.map(({ id, label, shortLabel, Icon, active, onClick, attr }) => (
          <button
            key={id}
            type="button"
            data-attr={attr}
            title={label}
            aria-label={label}
            onClick={onClick}
            className={`group relative flex w-full cursor-pointer flex-col items-center gap-0.5 rounded-xl border px-0.5 py-2 text-center transition-all duration-150 active:scale-[0.985] ${
              active
                ? 'border-[#D96B38]/35 bg-[#D96B38]/12 text-[#D96B38]'
                : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={active ? 2 : 1.7} />
            <span className="max-w-full truncate text-[9px] font-semibold leading-tight">
              {shortLabel}
            </span>
            <span className="pointer-events-none invisible absolute left-full z-40 ml-2 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] opacity-0 shadow-lg transition-opacity duration-150 group-hover:visible group-hover:opacity-100">
              {label}
            </span>
          </button>
        ))}

        {isAdmin && (
          <button
            type="button"
            data-attr="rail-admin"
            data-testid="nav-admin-btn"
            title="Quản trị vận hành"
            aria-label="Quản trị vận hành"
            onClick={() => onSelectView('admin')}
            className={`group relative flex w-full cursor-pointer flex-col items-center gap-0.5 rounded-xl border px-0.5 py-2 text-center transition-all duration-150 active:scale-[0.985] ${
              activeView === 'admin' && !activeTool
                ? 'border-[#D96B38]/35 bg-[#D96B38]/12 text-[#D96B38]'
                : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="relative">
              <ShieldCheck className="h-[17px] w-[17px] shrink-0" strokeWidth={1.75} />
              {adminBadgeCount > 0 && (
                <span className="font-mono-num absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C85A28] px-1 text-[9px] font-bold text-white">
                  {adminBadgeCount > 99 ? '99+' : adminBadgeCount}
                </span>
              )}
            </span>
            <span className="max-w-full truncate text-[9px] font-semibold leading-tight">
              Ops
            </span>
            <span className="pointer-events-none invisible absolute left-full z-40 ml-2 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] opacity-0 shadow-lg transition-opacity duration-150 group-hover:visible group-hover:opacity-100">
              Quản trị vận hành
            </span>
          </button>
        )}
      </div>

      {onOpenPlanUpgrade && !sidebarOpen && (
        <div className="mt-auto flex w-full flex-col items-center gap-1.5 px-1 pt-2">
          <PlanTierBadge
            plan={currentPlan}
            compact
            onClick={() => onOpenPlanUpgrade(currentPlan === 'FREE' ? 'PRO' : currentPlan)}
          />
          {currentPlan === 'FREE' && (
            <button
              type="button"
              data-attr="rail-upgrade-cta"
              title={billingCopy.touchpoints.upgradeTitle}
              onClick={() => onOpenPlanUpgrade('PRO')}
              className="w-full cursor-pointer rounded-xl border border-[#C85A28]/40 bg-[#C85A28]/10 px-0.5 py-1 text-center text-[8.5px] font-bold tracking-tight text-[#C85A28] transition-colors hover:bg-[#C85A28] hover:text-white"
            >
              {lang === 'ja' ? 'Proへ' : lang === 'en' ? 'Go Pro' : 'Lên Pro'}
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
