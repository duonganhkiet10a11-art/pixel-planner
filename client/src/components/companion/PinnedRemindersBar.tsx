import { useState } from 'react';
import { CalendarPlus, ChevronDown, ChevronUp, Pin, PinOff } from 'lucide-react';
import type { PinnedMessageItem } from '../../types/models';

interface PinnedRemindersBarProps {
  pinnedMessages: PinnedMessageItem[];
  onJumpToMessage: (item: PinnedMessageItem) => void;
  onUnpinMessage: (messageId: string) => void;
  onConvertToTask?: (item: PinnedMessageItem) => void;
}

function stripMarkdownInline(raw: string): string {
  return raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Collapsible top bar showing pinned reminder messages with jump, task-create, and unpin actions.
 */
export function PinnedRemindersBar({
  pinnedMessages,
  onJumpToMessage,
  onUnpinMessage,
  onConvertToTask,
}: PinnedRemindersBarProps) {
  const [expanded, setExpanded] = useState(false);

  if (pinnedMessages.length === 0) return null;

  const latest = pinnedMessages[0];

  return (
    <div
      data-testid="pinned-reminders-bar"
      className="shrink-0 rounded-2xl border border-[#D96B38]/30 bg-[#FAF7F2] px-3 py-2 text-xs shadow-2xs transition-colors dark:border-[#F08A5D]/35 dark:bg-[#1D1916]"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          data-testid="pinned-reminders-toggle"
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#D96B38]/14 text-[#D96B38] dark:bg-[#F08A5D]/18 dark:text-[#F08A5D]">
            <Pin className="h-3.5 w-3.5" strokeWidth={1.85} />
          </span>
          <span className="shrink-0 font-bold text-[#1C1917] dark:text-[#FAF7F2]">
            Tin đã nhắc
          </span>
          <span className="rounded-full bg-[#D96B38]/14 px-2 py-0.5 text-[10px] font-bold text-[#D96B38] dark:bg-[#F08A5D]/18 dark:text-[#F08A5D]">
            {pinnedMessages.length}
          </span>
          {!expanded && (
            <span className="min-w-0 truncate text-[11px] text-[#6E655F] dark:text-[#A79B90]">
              · {stripMarkdownInline(latest.content)}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-label={expanded ? 'Thu gọn Tin đã nhắc' : 'Mở rộng Tin đã nhắc'}
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
        >
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {expanded && (
        <div
          data-lenis-prevent
          className="custom-scrollbar mt-2 max-h-44 space-y-1.5 overflow-y-auto border-t border-[var(--border-hairline)] pt-2"
        >
          {pinnedMessages.map((item) => (
            <div
              key={item.id}
              data-testid={`pinned-item-${item.id}`}
              className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2"
            >
              <button
                type="button"
                onClick={() => onJumpToMessage(item)}
                className="min-w-0 flex-1 cursor-pointer text-left"
              >
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#D96B38] dark:text-[#F08A5D]">
                  <span>{item.role === 'user' ? 'Câu hỏi của bạn' : 'Phản hồi AI'}</span>
                  {item.session?.title && (
                    <span className="truncate text-[var(--text-muted)]">· {item.session.title}</span>
                  )}
                </div>
                <div className="mt-0.5 line-clamp-2 break-words text-[11.5px] leading-snug text-[#1C1917] dark:text-[#FAF7F2]">
                  {item.content}
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1">
                {onConvertToTask && (
                  <button
                    type="button"
                    title="Chuyển thành công việc hôm nay"
                    aria-label="Chuyển thành công việc hôm nay"
                    onClick={() => onConvertToTask(item)}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[#D96B38]"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                )}
                <button
                  type="button"
                  title="Bỏ nhắc"
                  aria-label="Bỏ nhắc tin nhắn này"
                  onClick={() => onUnpinMessage(item.id)}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <PinOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
