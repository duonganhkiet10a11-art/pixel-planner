import {
  CalendarCheck2,
  Globe,
  HardDrive,
  PanelLeft,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { BrandLogo } from '../common/BrandLogo';

export type DesktopWorkspaceView = 'ai' | 'today' | 'calendar' | 'settings';
export type DesktopToolModalTab = 'disk' | 'audit' | 'notifications' | null;

interface DesktopNavRailProps {
  activeView: DesktopWorkspaceView;
  activeTool?: DesktopToolModalTab;
  sidebarOpen: boolean;
  onSelectView: (view: DesktopWorkspaceView) => void;
  onToggleSidebar: () => void;
  onOpenTool: (tool: Exclude<DesktopToolModalTab, null>) => void;
}

export function DesktopNavRail({
  activeView,
  activeTool = null,
  sidebarOpen,
  onSelectView,
  onToggleSidebar,
  onOpenTool,
}: DesktopNavRailProps) {
  const { t } = useTranslation();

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
      className="hidden w-[56px] shrink-0 flex-col items-center border-r border-[#E6DFD5] bg-[#FAF8F5] py-3 transition-colors duration-300 [[data-theme='OBSIDIAN_DARK']_&]:border-[#2E2823] [[data-theme='OBSIDIAN_DARK']_&]:bg-[#141210] lg:flex"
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
              : 'border-transparent text-[var(--text-muted)] hover:bg-[#F3EFEA] hover:text-[var(--text-primary)] [[data-theme="OBSIDIAN_DARK"]_&]:hover:bg-[#1D1916]'
          }`}
        >
          <PanelLeft className="h-4 w-4" strokeWidth={1.8} />
        </button>

        <div className="my-0.5 h-px w-7 bg-[#E6DFD5] [[data-theme='OBSIDIAN_DARK']_&]:bg-[#2E2823]" />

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
                : 'border-transparent text-[var(--text-muted)] hover:bg-[#F3EFEA] hover:text-[var(--text-primary)] [[data-theme="OBSIDIAN_DARK"]_&]:hover:bg-[#1D1916]'
            }`}
          >
            <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={active ? 2 : 1.7} />
            <span className="max-w-full truncate text-[9px] font-semibold leading-tight">
              {shortLabel}
            </span>
            <span className="pointer-events-none invisible absolute left-full z-40 ml-2 whitespace-nowrap rounded-lg border border-[#E6DFD5] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium text-[#1C1917] opacity-0 shadow-lg transition-opacity duration-150 [[data-theme='OBSIDIAN_DARK']_&]:border-[#2E2823] [[data-theme='OBSIDIAN_DARK']_&]:bg-[#1D1916] [[data-theme='OBSIDIAN_DARK']_&]:text-[#F5F5F4] group-hover:visible group-hover:opacity-100">
              {label}
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
}
