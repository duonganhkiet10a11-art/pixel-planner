import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, MessageSquarePlus, MessagesSquare, Pencil, Search, Trash2, X } from 'lucide-react';
import type { ChatSession } from '../../types/models';

export interface ChatHistoryDrawerProps {
  openDesktop: boolean;
  openMobile: boolean;
  sessions: ChatSession[];
  activeSessionId: string | null;
  disabled?: boolean;
  onCloseMobile: () => void;
  onSelectSession: (id: string) => Promise<void>;
  onCreateSession: () => Promise<void>;
  onRenameSession: (id: string, title: string) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
}

export function ChatHistoryDrawer({
  openDesktop,
  openMobile,
  sessions,
  activeSessionId,
  disabled = false,
  onCloseMobile,
  onSelectSession,
  onCreateSession,
  onRenameSession,
  onDeleteSession,
}: ChatHistoryDrawerProps) {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  useEffect(() => {
    if (!openMobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCloseMobile, openMobile]);

  const filtered = sessions.filter((s) =>
    !search.trim() ? true : s.title.toLowerCase().includes(search.trim().toLowerCase())
  );

  const commitRename = async (id: string) => {
    const trimmed = draftTitle.trim();
    setEditingId(null);
    if (trimmed) await onRenameSession(id, trimmed);
  };

  const listContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
          <MessagesSquare className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          <span>Lịch sử hội thoại</span>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng lịch sử"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          void onCreateSession();
          if (isMobile) onCloseMobile();
        }}
        className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)] disabled:opacity-50 sm:min-h-[36px]"
      >
        <MessageSquarePlus className="h-3.5 w-3.5" />
        <span>Cuộc trò chuyện mới</span>
      </button>

      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm cuộc trò chuyện..."
          className="min-h-[40px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] pl-8 pr-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none sm:min-h-[34px]"
        />
      </div>

      <div data-lenis-prevent className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
        {filtered.length === 0 ? (
          <div className="py-6 text-center text-[11px] text-[var(--text-muted)]">
            Chưa có cuộc trò chuyện khớp từ khóa.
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
                    : 'hover:bg-[var(--surface-elevated)]'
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
                      className="min-h-[34px] min-w-0 flex-1 rounded-lg border border-[var(--accent-primary)] bg-[var(--surface-elevated)] px-2 text-xs text-[var(--text-primary)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void commitRename(s.id)}
                      aria-label="Lưu tên"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-emerald-600 hover:bg-emerald-500/10"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        void onSelectSession(s.id);
                        if (isMobile) onCloseMobile();
                      }}
                      className="min-h-[40px] min-w-0 flex-1 text-left sm:min-h-[34px]"
                    >
                      <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {s.title}
                      </div>
                      <div className="truncate text-[10px] text-[var(--text-muted)]">
                        {s.messageCount ?? 0} tin nhắn
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setEditingId(s.id);
                          setDraftTitle(s.title);
                        }}
                        aria-label={`Đổi tên ${s.title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] sm:h-7 sm:w-7"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => void onDeleteSession(s.id)}
                        aria-label={`Xóa ${s.title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 sm:h-7 sm:w-7"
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
    </div>
  );

  return (
    <>
      {openDesktop && (
        <aside className="hidden w-56 shrink-0 border-r border-[var(--border-hairline)] pr-3 lg:block">
          {listContent(false)}
        </aside>
      )}

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {openMobile && (
              <div className="fixed inset-0 z-[150] flex lg:hidden">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={onCloseMobile}
                  className="fixed inset-0 bg-black/35 backdrop-blur-xs"
                />
                <motion.aside
                  initial={{ x: '-100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '-100%' }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="luxury-glass relative z-10 flex h-full w-72 max-w-[85vw] flex-col p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl"
                >
                  {listContent(true)}
                </motion.aside>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
