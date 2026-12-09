import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Lock, Paperclip, Send, Square } from 'lucide-react';
import type { ParsedAttachment } from '../../types/models';
import { ShimmerButton } from '../ui';
import { AttachmentChip } from './AttachmentChip';

export function ChatInputForm({
  companionName,
  disabled,
  pendingAttachment = null,
  isParsingFile = false,
  parsingFileName,
  attachmentError = null,
  onPickFile,
  onRemoveAttachment,
  onAbort,
  onNewSession,
  onTypingChange,
  onSubmitText,
}: {
  companionName: string;
  disabled: boolean;
  pendingAttachment?: ParsedAttachment | null;
  isParsingFile?: boolean;
  parsingFileName?: string | null;
  attachmentError?: string | null;
  onPickFile?: (file: File) => void;
  onRemoveAttachment?: () => void;
  onAbort?: () => void;
  onNewSession?: () => void;
  onTypingChange: (typing: boolean) => void;
  onSubmitText: (text: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const wasTypingRef = useRef(false);

  const resizeTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  };

  useEffect(() => {
    const onGlobalKeyDown = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        onNewSession?.();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        textareaRef.current?.focus();
      } else if (e.key === '/' && !inField) {
        e.preventDefault();
        textareaRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', onGlobalKeyDown);
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    };
  }, [onNewSession]);

  const setTypingState = (active: boolean) => {
    if (wasTypingRef.current !== active) {
      wasTypingRef.current = active;
      onTypingChange(active);
    }
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    resizeTextarea();
    const hasText = val.trim().length > 0;
    setTypingState(hasText);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    if (hasText) typingTimeoutRef.current = window.setTimeout(() => setTypingState(false), 900);
  };

  const canSubmit = !disabled && !isParsingFile && (draft.trim().length > 0 || Boolean(pendingAttachment));

  const submitNow = async () => {
    const trimmed = draft.trim();
    if (!canSubmit) return;
    const textToSend = trimmed || `Phân tích tài liệu "${pendingAttachment?.fileName ?? 'đính kèm'}" và trích xuất đầu việc quan trọng.`;
    setDraft('');
    setTypingState(false);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    await onSubmitText(textToSend);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file && onPickFile) {
      onPickFile(file);
    }
  };

  const handleSubmit = async (e: FormEvent) => { e.preventDefault(); await submitNow(); };
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submitNow(); }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={`rounded-2xl border bg-[var(--surface-elevated)] p-2.5 shadow-xs transition-colors ${
        disabled ? 'border-[var(--accent-primary)]/40 bg-[var(--surface-elevated)]/85' : 'border-[var(--border-hairline)] focus-within:border-[var(--accent-primary)]'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".docx,.xlsx,.xls,.csv"
        disabled={disabled || isParsingFile}
        onChange={handleFileChange}
        className="hidden"
        aria-label="Chọn tệp Word hoặc Excel đính kèm"
      />

      {(isParsingFile || pendingAttachment || attachmentError) && (
        <div className="px-1 pt-0.5">
          <AttachmentChip
            attachment={pendingAttachment}
            isParsing={isParsingFile}
            parsingLabel={parsingFileName ?? undefined}
            error={attachmentError}
            onRemove={onRemoveAttachment}
          />
        </div>
      )}

      <textarea
        ref={textareaRef}
        rows={1}
        disabled={disabled}
        value={draft}
        onKeyDown={handleKeyDown}
        onChange={(e) => handleDraftChange(e.target.value)}
        placeholder={
          disabled
            ? `${companionName} đang phản hồi...`
            : pendingAttachment
              ? `Hỏi về ${pendingAttachment.fileName} hoặc nhấn gửi...`
              : `Nhắn cho ${companionName} hoặc kéo thả .docx/.xlsx... (Ctrl+K)`
        }
        className="max-h-[132px] min-h-[44px] w-full resize-none bg-transparent px-2 py-2 text-sm leading-[1.6] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 sm:min-h-[40px] sm:py-1.5"
      />
      <div className="flex items-center justify-between gap-2 px-1 pt-1">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          {onPickFile && (
            <button
              type="button"
              disabled={disabled || isParsingFile}
              onClick={() => fileInputRef.current?.click()}
              title="Đính kèm Word (.docx) hoặc Excel/CSV (.xlsx, .xls, .csv)"
              aria-label="Đính kèm tệp Word hoặc Excel"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-soft)]/70 text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[38px] sm:min-w-[38px]"
            >
              <Paperclip className="h-4 w-4" strokeWidth={1.7} />
            </button>
          )}
          {disabled ? (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)]">
              <Lock className="h-3 w-3 shrink-0" />
              <span className="truncate">Execution Lock đang bật</span>
            </span>
          ) : (
            <span className="truncate">Word / Excel ≤ 5MB · Ctrl+K focus</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {disabled && onAbort ? (
            <button
              type="button"
              onClick={onAbort}
              className="inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-xl border border-rose-400/50 bg-rose-500/10 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500 hover:text-white sm:min-h-[38px]"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>Dừng</span>
            </button>
          ) : (
            <ShimmerButton
              type="submit"
              disabled={!canSubmit}
              className="min-h-[44px] min-w-[44px] rounded-xl px-3.5 text-xs sm:min-h-[38px]"
              aria-label="Gửi lệnh cho AI Agent"
            >
              <Send className="h-3.5 w-3.5" />
            </ShimmerButton>
          )}
        </div>
      </div>
    </form>
  );
}
