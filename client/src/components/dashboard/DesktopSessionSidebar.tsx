import { useState } from 'react';
import {
  CalendarDays,
  Check,
  MessageSquarePlus,
  PanelLeftClose,
  Pencil,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { fmtCopy, getPanelsCopy } from '../../i18n/panelsCopy';
import type { ChatSession } from '../../types/models';

interface DesktopSessionSidebarProps {
  open: boolean;
  sessions: ChatSession[];
  activeSessionId: string | null;
  pendingCount: number;
  completedCount: number;
  disabled?: boolean;
  userDisplayName?: string;
  userPhotoUrl?: string | null;
  accountTierLabel?: string;
  onCollapse: () => void;
  onCreateSession: () => Promise<void>;
  onSelectSession: (id: string) => Promise<void>;
  onRenameSession: (id: string, title: string) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
  onOpenCalendar: () => void;
  onToggleSettingsPopover: () => void;
}

export function DesktopSessionSidebar({
  open,
  sessions,
  activeSessionId,
  pendingCount,
  completedCount,
  disabled = false,
  userDisplayName = 'Bạn',
  userPhotoUrl = null,
  accountTierLabel = 'Local Mode',
  onCollapse,
  onCreateSession,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
  onOpenCalendar,
  onToggleSettingsPopover,
}: DesktopSessionSidebarProps) {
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
      className="hidden w-[256px] shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 backdrop-blur-md transition-all duration-200 lg:flex"
    >
      {/* Compact Header + Collapse */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3 py-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {sCopy.sessionsTitle}
        </span>

        <button
          type="button"
          onClick={onCollapse}
          title={sCopy.collapse}
          aria-label={sCopy.collapse}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {/* New Session Ctrl+N */}
      <div className="space-y-2 p-3">
        <button
          type="button"
          disabled={disabled}
          data-attr="sidebar-new-session"
          onClick={() => void onCreateSession()}
          className="flex min-h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)] disabled:opacity-50"
        >
          <span className="inline-flex items-center gap-1.5">
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>{sCopy.newSession}</span>
          </span>
          <kbd className="rounded-md bg-black/10 px-1.5 py-0.5 font-mono-num text-[10px]">Ctrl+N</kbd>
        </button>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={sCopy.searchPlaceholder}
            className="min-h-[34px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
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
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'hover:bg-[var(--bg-canvas)]'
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

      {/* Bottom Calendar Shortcut + Gemini Profile Card */}
      <div className="space-y-2 border-t border-[var(--border-hairline)] p-3">
        <button
          type="button"
          onClick={onOpenCalendar}
          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-left text-xs transition-colors hover:border-[var(--accent-border)]"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <CalendarDays className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>{sCopy.calendarTitle}</span>
          </span>
          <span className="font-mono-num text-[11px] font-semibold text-[var(--text-muted)]">
            {fmtCopy(sCopy.tasksCount, { done: completedCount, total: completedCount + pendingCount })}
          </span>
        </button>

        <div
          data-attr="sidebar-profile-card"
          className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 px-2.5 py-2"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent-primary)] text-xs font-bold text-[var(--accent-contrast)]">
              {userPhotoUrl ? (
                <img src={userPhotoUrl} alt={userDisplayName} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
              ) : (
                <span>{userDisplayName.charAt(0).toUpperCase()}</span>
              )}
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[var(--text-primary)]">{userDisplayName}</div>
              <div className="truncate text-[10px] font-medium text-[var(--accent-primary)]">{accountTierLabel}</div>
            </div>
          </div>

          <button
            type="button"
            data-attr="sidebar-settings-popover-btn"
            onClick={onToggleSettingsPopover}
            aria-label={sCopy.settingsAria}
            title={sCopy.settingsAria}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
          >
            <Settings className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </aside>
  );
}
