import { useState } from 'react';
import {
  Check,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Pencil,
  Pin,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from '../../i18n/I18nContext';
import { fmtCopy, getPanelsCopy } from '../../i18n/panelsCopy';
import type { ChatSession, PinnedMessageItem, PlanTier } from '../../types/models';
import { PlanTierBadge } from '../billing/PlanTierBadge';

interface DesktopSessionSidebarProps {
  open: boolean;
  sessions: ChatSession[];
  activeSessionId: string | null;
  disabled?: boolean;
  userDisplayName?: string;
  userPhotoUrl?: string | null;
  accountTierLabel?: string;
  currentPlan?: PlanTier;
  onOpenPlanUpgrade?: (plan?: PlanTier) => void;
  onCreateSession: () => Promise<void>;
  onSelectSession: (id: string) => Promise<void>;
  onRenameSession: (id: string, title: string) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
  onToggleSettingsPopover: () => void;
  pinnedMessages?: PinnedMessageItem[];
  onJumpToPinnedMessage?: (item: PinnedMessageItem) => void;
}

export function DesktopSessionSidebar({
  open,
  sessions,
  activeSessionId,
  disabled = false,
  userDisplayName = 'Bạn',
  userPhotoUrl = null,
  currentPlan = 'FREE',
  onOpenPlanUpgrade,
  onCreateSession,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
  onToggleSettingsPopover,
  pinnedMessages = [],
  onJumpToPinnedMessage,
}: DesktopSessionSidebarProps) {
  const { user, logout } = useAuth();
  const { lang } = useTranslation();
  const sCopy = getPanelsCopy(lang).sidebar;
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  if (!open) return null;

  const filtered = sessions.filter((s) =>
    !search.trim() ? true : s.title.toLowerCase().includes(search.trim().toLowerCase())
  );

  const commitRename = async (id: string) => {
    const clean = draftTitle.trim();
    setEditingId(null);
    if (clean) await onRenameSession(id, clean);
  };

  return (
    <aside
      aria-label={sCopy.ariaLabel}
      data-testid="desktop-session-sidebar"
      className="hidden w-[236px] shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-canvas)] transition-colors duration-200 lg:flex"
    >
      {/* Compact Header (single toggle remains on DesktopNavRail) */}
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-3 py-2.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {sCopy.sessionsTitle}
        </span>
      </div>

      {/* New Session Ctrl+N */}
      <div className="space-y-2 p-2.5">
        <button
          type="button"
          disabled={disabled}
          data-attr="sidebar-new-session"
          onClick={() => void onCreateSession()}
          className="flex min-h-[36px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#D96B38]/35 bg-[#D96B38]/12 px-3 text-xs font-semibold text-[#D96B38] transition-colors hover:bg-[#D96B38] hover:text-white disabled:opacity-50"
        >
          <span className="inline-flex items-center gap-1.5">
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>{sCopy.newSession}</span>
          </span>
          <kbd className="font-mono-num rounded-md bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10px]">Ctrl+N</kbd>
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={sCopy.searchPlaceholder}
            className="min-h-[32px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-8 pr-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#D96B38] focus:outline-none"
          />
        </div>
      </div>

      {/* Sessions List */}
      <div data-lenis-prevent className="custom-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-2">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-[11px] text-[var(--text-muted)]">
            {sCopy.empty}
          </div>
        ) : (
          filtered.map((s) => {
            const active = s.id === activeSessionId;
            const isEditing = editingId === s.id;
            return (
              <div
                key={s.id}
                className={`group flex items-center gap-1 rounded-xl px-2 py-1.5 transition-colors ${
                  active
                    ? 'border border-[#D96B38]/30 bg-[#D96B38]/12 text-[#D96B38]'
                    : 'border border-transparent hover:bg-[var(--bg-surface)]'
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
                      className="min-h-[30px] min-w-0 flex-1 rounded-lg border border-[var(--accent-primary)] bg-[var(--surface-elevated)] px-2 text-xs text-[var(--text-primary)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void commitRename(s.id)}
                      aria-label={sCopy.saveTitle}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-emerald-600 hover:bg-emerald-500/10"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => void onSelectSession(s.id)}
                      className="min-h-[34px] min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {s.title}
                      </div>
                      <div className="truncate text-[10px] text-[var(--text-muted)]">
                        {fmtCopy(sCopy.msgUnit, { count: s.messageCount ?? 0 })}
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        aria-label={sCopy.renameTitle}
                        onClick={() => { setEditingId(s.id); setDraftTitle(s.title); }}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={sCopy.deleteTitle}
                        onClick={() => void onDeleteSession(s.id)}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[var(--text-muted)] hover:text-rose-500"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Pinned Reminders Quick Section */}
      {pinnedMessages.length > 0 && onJumpToPinnedMessage && (
        <div
          data-testid="sidebar-pinned-reminders"
          className="border-t border-[var(--border-hairline)] px-2.5 py-2"
        >
          <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#D96B38] dark:text-[#F08A5D]">
            <span className="inline-flex items-center gap-1">
              <Pin className="h-3 w-3" strokeWidth={2} />
              <span>Tin đã nhắc</span>
            </span>
            <span>{pinnedMessages.length}</span>
          </div>
          <div className="max-h-24 space-y-1 overflow-y-auto custom-scrollbar">
            {pinnedMessages.slice(0, 4).map((pm) => (
              <button
                key={pm.id}
                type="button"
                onClick={() => onJumpToPinnedMessage(pm)}
                className="block w-full cursor-pointer truncate rounded-lg bg-[var(--bg-surface)] px-2 py-1 text-left text-[11px] text-[var(--text-primary)] transition-colors hover:border-[#D96B38]/40 hover:bg-[#D96B38]/10"
              >
                {pm.content.replace(/\s+/g, ' ').trim()}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Slim Unified Bottom Account + Plan + Upgrade Card */}
      <div className="border-t border-[var(--border-hairline)] p-2">
        <div
          data-attr="sidebar-profile-card"
          className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#D96B38] text-[11px] font-bold text-white">
                {userPhotoUrl ? (
                  <img src={userPhotoUrl} alt={userDisplayName} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                ) : (
                  <span>{userDisplayName.charAt(0).toUpperCase()}</span>
                )}
              </span>
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[11px] font-semibold text-[var(--text-primary)]">{userDisplayName}</div>
                <div className="truncate text-[10px] text-[var(--text-muted)]">
                  {user?.email || (lang === 'en' ? 'Local account' : lang === 'ja' ? 'ローカル' : 'Chưa đăng nhập')}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              {user ? (
                <button
                  type="button"
                  onClick={() => void logout()}
                  title={lang === 'en' ? 'Sign out' : lang === 'ja' ? 'ログアウト' : 'Đăng xuất'}
                  aria-label="Đăng xuất"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.8} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('pp:open-auth-modal'))}
                  title={lang === 'en' ? 'Sign in' : lang === 'ja' ? 'ログイン' : 'Đăng nhập'}
                  aria-label="Đăng nhập"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#D96B38] transition-colors hover:bg-[#D96B38]/12"
                >
                  <LogIn className="h-3.5 w-3.5" strokeWidth={1.8} />
                </button>
              )}
              <button
                type="button"
                data-attr="sidebar-settings-popover-btn"
                onClick={onToggleSettingsPopover}
                aria-label={sCopy.settingsAria}
                title={sCopy.settingsAria}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[#D96B38]"
              >
                <Settings className="h-3.5 w-3.5" strokeWidth={1.8} />
              </button>
            </div>
          </div>

          {onOpenPlanUpgrade && (
            <div className="flex items-center justify-between gap-1.5 border-t border-[var(--border-hairline)] pt-1.5">
              <PlanTierBadge
                plan={currentPlan}
                compact
                onClick={() => onOpenPlanUpgrade(currentPlan === 'FREE' ? 'PRO' : currentPlan)}
              />
              {currentPlan !== 'ULTRA_PRO' && (
                <button
                  type="button"
                  data-attr="sidebar-upgrade-btn"
                  onClick={() => onOpenPlanUpgrade(currentPlan === 'FREE' ? 'PRO' : 'ULTRA_PRO')}
                  className="cursor-pointer rounded-full bg-[#C85A28] px-2.5 py-0.5 text-[10px] font-bold text-white transition-colors hover:bg-[#B24E20]"
                >
                  {lang === 'ja'
                    ? currentPlan === 'FREE' ? 'Proへ' : 'Ultraへ'
                    : lang === 'en'
                      ? currentPlan === 'FREE' ? 'Upgrade Pro' : 'Go Ultra'
                      : currentPlan === 'FREE' ? 'Nâng cấp Pro' : 'Lên Ultra'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
