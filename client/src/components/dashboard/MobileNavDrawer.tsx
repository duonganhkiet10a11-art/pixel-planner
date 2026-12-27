import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CalendarCheck2,
  CalendarDays,
  Check,
  Globe,
  HardDrive,
  MessageSquarePlus,
  MessageSquarePlus as ChatNewIcon,
  Moon,
  Pencil,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getBillingCopy } from '../../i18n/billingCopy';
import type { ChatSession, PastelTheme, PlanTier } from '../../types/models';
import { BrandLogo } from '../common/BrandLogo';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { PlanTierBadge } from '../billing/PlanTierBadge';
import { AuthHeaderControl } from './AuthHeaderControl';
import type { DesktopToolModalTab } from './DesktopNavRail';

export type MobileDrawerDestination = 'ai' | 'schedule' | 'calendar' | 'settings' | 'admin';

interface MobileNavDrawerProps {
  open: boolean;
  activeDestination: MobileDrawerDestination;
  activeTheme: PastelTheme;
  sessions: ChatSession[];
  activeSessionId: string | null;
  pendingCount: number;
  isAdmin?: boolean;
  adminBadgeCount?: number;
  onClose: () => void;
  onNavigate: (dest: MobileDrawerDestination) => void;
  onOpenBrainDump?: () => void;
  onOpenQuickCapture?: () => void;
  onOpenWeeklyRecap?: () => void;
  onOpenTool?: (tab: Exclude<DesktopToolModalTab, null>) => void;
  onOpenNotifications: () => void;
  onToggleTheme: () => void;
  onOpenQuickMenu?: () => void;
  userDisplayName?: string;
  userPhotoUrl?: string | null;
  accountTierLabel?: string;
  currentPlan?: PlanTier;
  isStudentVerified?: boolean;
  onOpenPlanUpgrade?: (plan?: PlanTier) => void;
  onOpenProductFeedback?: () => void;
  onCreateSession: () => Promise<void>;
  onSelectSession: (id: string) => Promise<void>;
  onRenameSession: (id: string, title: string) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
}

export function MobileNavDrawer({
  open,
  activeDestination,
  activeTheme,
  sessions,
  activeSessionId,
  pendingCount,
  isAdmin = false,
  adminBadgeCount = 0,
  onClose,
  onNavigate,
  onOpenBrainDump,
  onOpenQuickCapture,
  onOpenWeeklyRecap,
  onOpenTool,
  onOpenNotifications,
  onToggleTheme,
  onOpenQuickMenu,
  userDisplayName = 'Bạn',
  userPhotoUrl = null,
  accountTierLabel = 'Local Mode',
  currentPlan = 'FREE',
  isStudentVerified = false,
  onOpenPlanUpgrade,
  onOpenProductFeedback,
  onCreateSession,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
}: MobileNavDrawerProps) {
  const { lang, t } = useTranslation();
  const billingCopy = getBillingCopy(lang);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const isDark = activeTheme === 'OBSIDIAN_DARK';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  const filtered = sessions.filter((s) =>
    !search.trim() ? true : s.title.toLowerCase().includes(search.trim().toLowerCase())
  );

  const commitRename = async (id: string) => {
    const clean = draftTitle.trim();
    setEditingId(null);
    if (clean) await onRenameSession(id, clean);
  };

  const navItems: { id: MobileDrawerDestination; label: string; Icon: typeof Sparkles; badge?: number }[] = [
    { id: 'ai', label: t.workspace.nav.aiAssistant, Icon: Sparkles },
    { id: 'schedule', label: t.workspace.nav.schedule, Icon: CalendarCheck2, badge: pendingCount > 0 ? pendingCount : undefined },
    { id: 'calendar', label: t.workspace.nav.calendar, Icon: CalendarDays },
    { id: 'settings', label: t.workspace.nav.settings, Icon: Settings },
    ...(isAdmin
      ? [
          {
            id: 'admin' as const,
            label: 'Quản trị vận hành',
            Icon: ShieldCheck,
            badge: adminBadgeCount > 0 ? adminBadgeCount : undefined,
          },
        ]
      : []),
  ];

  return createPortal(
    <AnimatePresence>
      {open && (
        <div style={{ zIndex: 50 }} className="fixed inset-0 z-50 flex lg:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            data-testid="mobile-nav-drawer"
            className="relative z-10 flex h-dvh w-[84vw] max-w-[320px] flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-[var(--text-primary)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-3">
              <div className="flex items-center gap-2.5">
                <BrandLogo size="sm" />
                <div>
                  <div className="font-editorial text-base font-bold text-[var(--text-primary)]">Pixel Planner</div>
                  <div className="text-[10px] text-[var(--text-muted)]">v{__APP_VERSION__} · Local-First</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng menu"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-canvas)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Navigation */}
            <nav className="space-y-1 border-b border-[var(--border-hairline)] pb-3">
              {navItems.map(({ id, label, Icon, badge }) => {
                const active = activeDestination === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-attr={`drawer-nav-${id}`}
                    onClick={() => { onNavigate(id); onClose(); }}
                    className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{label}</span>
                    </span>
                    {badge !== undefined && (
                      <span className={`font-mono-num rounded-full px-2 py-0.5 text-[10px] ${active ? 'bg-white/20' : 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'}`}>
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <div className="mb-2 flex justify-center">
                <LanguageSwitcher compact className="w-full justify-between" />
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  data-attr="drawer-notifications"
                  onClick={() => { onOpenNotifications(); onClose(); }}
                  className="flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-[11px] font-semibold text-[var(--text-primary)]"
                >
                  <Bell className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span>{t.workspace.tools.tabNotifications}</span>
                </button>
                {onOpenQuickCapture && (
                  <button
                    type="button"
                    data-attr="drawer-quick-capture"
                    onClick={() => { onOpenQuickCapture(); onClose(); }}
                    className="flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#D96B38]/35 bg-[#D96B38]/10 px-2 text-[11px] font-semibold text-[#D96B38]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{lang === 'ja' ? 'クイック' : lang === 'en' ? 'Quick Add' : 'Bắt nhanh'}</span>
                  </button>
                )}
                {onOpenWeeklyRecap && (
                  <button
                    type="button"
                    data-attr="drawer-weekly-recap"
                    onClick={() => { onOpenWeeklyRecap(); onClose(); }}
                    className="flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#D96B38]" />
                    <span>{lang === 'ja' ? '週間' : lang === 'en' ? 'Recap' : 'Recap tuần'}</span>
                  </button>
                )}
                {onOpenBrainDump && (
                  <button
                    type="button"
                    data-attr="drawer-braindump"
                    onClick={() => { onOpenBrainDump(); onClose(); }}
                    className="flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    <Zap className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    <span>{t.workspace.schedule.brainDump}</span>
                  </button>
                )}
                {onOpenTool && (
                  <button
                    type="button"
                    data-attr="drawer-disk"
                    onClick={() => { onOpenTool('disk'); onClose(); }}
                    className="flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    <HardDrive className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    <span>{t.workspace.nav.disk}</span>
                  </button>
                )}
                {onOpenTool && (
                  <button
                    type="button"
                    data-attr="drawer-audit"
                    onClick={() => { onOpenTool('audit'); onClose(); }}
                    className="flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    <Globe className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    <span>{t.workspace.nav.audit}</span>
                  </button>
                )}
              </div>
            </nav>

            {/* Chat History */}
            <div className="flex min-h-0 flex-1 flex-col gap-2 pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Lịch sử hội thoại
                </span>
                <button
                  type="button"
                  onClick={() => { void onCreateSession(); onNavigate('ai'); onClose(); }}
                  className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 text-[11px] font-semibold text-[var(--accent-primary)]"
                >
                  <ChatNewIcon className="h-3 w-3" />
                  <span>Mới</span>
                </button>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm đoạn chat..."
                  className="min-h-[38px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
                {filtered.map((s) => {
                  const active = s.id === activeSessionId;
                  const isEditing = editingId === s.id;
                  return (
                    <div
                      key={s.id}
                      className={`flex items-center gap-1 rounded-xl px-2 py-1.5 ${
                        active ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'hover:bg-[var(--bg-canvas)]'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex min-w-0 flex-1 items-center gap-1">
                          <input
                            autoFocus
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void commitRename(s.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            className="min-h-[34px] min-w-0 flex-1 rounded-lg border border-[var(--accent-primary)] bg-[var(--surface-elevated)] px-2 text-xs text-[var(--text-primary)]"
                          />
                          <button type="button" onClick={() => void commitRename(s.id)} className="p-1.5 text-emerald-600">
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => { void onSelectSession(s.id); onNavigate('ai'); onClose(); }}
                            className="min-h-[36px] min-w-0 flex-1 text-left"
                          >
                            <div className="truncate text-xs font-medium text-[var(--text-primary)]">{s.title}</div>
                            <div className="truncate text-[10px] text-[var(--text-muted)]">{s.messageCount ?? 0} tin nhắn</div>
                          </button>
                          <button
                            type="button"
                            aria-label="Đổi tên"
                            onClick={() => { setEditingId(s.id); setDraftTitle(s.title); }}
                            className="p-1.5 text-[var(--text-muted)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Xóa"
                            onClick={() => void onDeleteSession(s.id)}
                            className="p-1.5 text-[var(--text-muted)] hover:text-rose-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Controls: Plan Upgrade Card + Profile Card + Theme */}
            <div className="mt-2 space-y-2 border-t border-[var(--border-hairline)] pt-3">
              {onOpenPlanUpgrade && (
                <button
                  type="button"
                  data-attr="drawer-upgrade-card"
                  onClick={() => {
                    onClose();
                    onOpenPlanUpgrade(currentPlan === 'FREE' ? 'PRO' : currentPlan);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-[#C85A28]/35 bg-[#C85A28]/10 px-3 py-2 text-left transition-colors hover:bg-[#C85A28]/15"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#C85A28]">
                      {currentPlan === 'FREE'
                        ? billingCopy.touchpoints.upgradeTitle
                        : billingCopy.tierNames[currentPlan]}
                    </div>
                    <div className="truncate text-[10px] text-[var(--text-muted)]">
                      {currentPlan === 'FREE'
                        ? billingCopy.touchpoints.upgradeSub
                        : billingCopy.touchpoints.activeStatusSub}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#C85A28] px-2.5 py-1 text-[10px] font-bold text-white">
                    {currentPlan === 'FREE'
                      ? billingCopy.touchpoints.upgradeCta
                      : billingCopy.touchpoints.managePlan}
                  </span>
                </button>
              )}

              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent-primary)] text-xs font-bold text-[var(--accent-contrast)]">
                    {userPhotoUrl ? (
                      <img src={userPhotoUrl} alt={userDisplayName} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                    ) : (
                      <span>{userDisplayName.charAt(0).toUpperCase()}</span>
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-[var(--text-primary)]">{userDisplayName}</span>
                      <PlanTierBadge
                        plan={currentPlan}
                        compact
                        onClick={() => {
                          onClose();
                          onOpenPlanUpgrade?.(currentPlan === 'FREE' ? 'PRO' : currentPlan);
                        }}
                      />
                    </div>
                    <div className="truncate text-[10px] font-medium text-[var(--accent-primary)]">{accountTierLabel}</div>
                  </div>
                </div>
                {onOpenQuickMenu && (
                  <button
                    type="button"
                    data-attr="drawer-settings-popover-btn"
                    onClick={() => { onClose(); onOpenQuickMenu(); }}
                    aria-label="Mở menu cài đặt nhanh"
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  >
                    <Settings className="h-4 w-4" strokeWidth={1.8} />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                >
                  {isDark ? <Moon className="h-3.5 w-3.5 text-[var(--accent-primary)]" /> : <Sun className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
                  <span>{isDark ? 'Obsidian' : 'Kem Ấm'}</span>
                </button>
                {onOpenProductFeedback && (
                  <button
                    type="button"
                    data-attr="drawer-product-feedback"
                    onClick={() => { onClose(); onOpenProductFeedback(); }}
                    className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold ${
                      isStudentVerified
                        ? 'border-[#C85A28]/45 bg-[#C85A28]/10 text-[#C85A28]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                    }`}
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5 text-[#C85A28]" strokeWidth={1.75} />
                    <span>Góp ý cải thiện</span>
                  </button>
                )}
                <AuthHeaderControl compact />
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
