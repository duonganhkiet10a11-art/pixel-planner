import {
  CalendarCheck2,
  Globe,
  HardDrive,
  PanelLeft,
  Sparkles,
  Timer,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

export type DesktopWorkspaceView = 'ai' | 'today' | 'calendar' | 'settings';
export type DesktopToolModalTab = 'disk' | 'audit' | 'notifications' | null;

interface DesktopNavRailProps {
  activeView: DesktopWorkspaceView;
  sidebarOpen: boolean;
  onSelectView: (view: DesktopWorkspaceView) => void;
  onToggleSidebar: () => void;
  onStartDeepWork: () => void;
  onOpenTool: (tool: Exclude<DesktopToolModalTab, null>) => void;
}

export function DesktopNavRail({
  activeView,
  sidebarOpen,
  onSelectView,
  onToggleSidebar,
  onStartDeepWork,
  onOpenTool,
}: DesktopNavRailProps) {

  const navItems: {
    id: string;
    label: string;
    Icon: typeof Sparkles;
    active: boolean;
    onClick: () => void;
    attr: string;
  }[] = [
    {
      id: 'ai',
      label: 'Trợ lý AI',
      Icon: Sparkles,
      active: activeView === 'ai',
      onClick: () => onSelectView('ai'),
      attr: 'rail-ai',
    },
    {
      id: 'today',
      label: 'Lịch trình',
      Icon: CalendarCheck2,
      active: activeView === 'today',
      onClick: () => onSelectView('today'),
      attr: 'rail-today',
    },
    {
      id: 'deepwork',
      label: 'Deep Work',
      Icon: Timer,
      active: false,
      onClick: onStartDeepWork,
      attr: 'rail-deepwork',
    },
    {
      id: 'disk',
      label: 'Dọn ổ đĩa',
      Icon: HardDrive,
      active: false,
      onClick: () => onOpenTool('disk'),
      attr: 'rail-disk',
    },
    {
      id: 'audit',
      label: 'Web Auditor',
      Icon: Globe,
      active: false,
      onClick: () => onOpenTool('audit'),
      attr: 'rail-audit',
    },
  ];

  return (
    <aside
      aria-label="Thanh điều hướng Workspace"
      data-testid="desktop-nav-rail"
      className="hidden w-[56px] shrink-0 flex-col items-center border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 py-3 backdrop-blur-xl transition-colors duration-300 lg:flex"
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
          title={sidebarOpen ? 'Thu gọn cột lịch sử' : 'Mở cột lịch sử'}
          aria-label={sidebarOpen ? 'Thu gọn cột lịch sử' : 'Mở cột lịch sử'}
          className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-transform duration-150 active:scale-[0.985] ${
            sidebarOpen
              ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-primary)]'
              : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
          }`}
        >
          <PanelLeft className="h-4 w-4" strokeWidth={1.8} />
        </button>

        <div className="my-0.5 h-px w-7 bg-[var(--border-hairline)]" />

        {navItems.map(({ id, label, Icon, active, onClick, attr }) => (
          <button
            key={id}
            type="button"
            data-attr={attr}
            title={label}
            aria-label={label}
            onClick={onClick}
            className={`group relative flex w-full cursor-pointer flex-col items-center gap-0.5 rounded-xl px-0.5 py-2 text-center transition-transform duration-150 active:scale-[0.985] ${
              active
                ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={active ? 2 : 1.7} />
            <span className="max-w-full truncate text-[9px] font-semibold leading-tight">
              {id === 'today' ? 'Lịch' : id === 'deepwork' ? 'Focus' : id === 'disk' ? 'Ổ đĩa' : id === 'audit' ? 'Audit' : 'Trợ lý'}
            </span>
            <span className="pointer-events-none invisible absolute left-full z-40 ml-2 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] opacity-0 shadow-lg transition-opacity duration-150 group-hover:visible group-hover:opacity-100">
              {label}
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
}
