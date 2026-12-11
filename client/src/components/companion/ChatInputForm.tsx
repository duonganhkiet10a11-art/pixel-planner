import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Paperclip, Send, Square } from 'lucide-react';
import { useLocalVoice } from '../../hooks/useLocalVoice';
import type { ParsedAttachment } from '../../types/models';
import { AttachmentChip } from './AttachmentChip';
import { VoiceMicButton } from './VoiceControlBar';

const MAX_VISIBLE_LINES = 4;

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
  autoFocusSignal = 0,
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
  autoFocusSignal?: number;
}) {
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const wasTypingRef = useRef(false);
  const { sttSupported, isListening, voiceError, clearVoiceError, toggleListening } = useLocalVoice({
    onTranscript: (spoken) => {
      setDraft((prev) => {
        const next = prev.trim() ? `${prev.trim()} ${spoken}` : spoken;
        window.requestAnimationFrame(resizeTextarea);
        return next;
      });
    },
  });

  const resizeTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    const cs = window.getComputedStyle(el);
    const lineHeight = parseFloat(cs.lineHeight) || 20;
    const pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const maxHeight = Math.round(lineHeight * MAX_VISIBLE_LINES + pad);
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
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

  useEffect(() => {
    if (autoFocusSignal > 0 && !disabled && !submitting) {
      window.requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }, [autoFocusSignal, disabled, submitting]);

  const canSubmit = !disabled && !submitting && !isParsingFile && (draft.trim().length > 0 || Boolean(pendingAttachment));

  const submitNow = async () => {
    const trimmed = draft.trim();
    if (!canSubmit) return;
    const textToSend = trimmed || `Phân tích tài liệu "${pendingAttachment?.fileName ?? 'đính kèm'}" và trích xuất đầu việc quan trọng.`;
    setDraft('');
    setTypingState(false);
    setSubmitting(true);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    try {
      await onSubmitText(textToSend);
    } finally {
      setSubmitting(false);
      window.requestAnimationFrame(() => textareaRef.current?.focus());
    }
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
  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
    if (file && onPickFile) {
      e.preventDefault();
      onPickFile(file);
    }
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
        accept=".docx,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.webp"
        disabled={disabled || isParsingFile}
        onChange={handleFileChange}
        className="hidden"
        aria-label="Chọn tệp Word, Excel hoặc ảnh thời khóa biểu"
      />

      {(isParsingFile || pendingAttachment || attachmentError || voiceError) && (
        <div className="px-1 pt-0.5">
          <AttachmentChip
            attachment={pendingAttachment}
            isParsing={isParsingFile}
            parsingLabel={parsingFileName ?? undefined}
            error={attachmentError || voiceError}
            onRemove={attachmentError ? onRemoveAttachment : voiceError ? clearVoiceError : onRemoveAttachment}
          />
        </div>
      )}

      <div className="flex items-end gap-1 px-0.5 sm:gap-1.5 sm:px-1">
        {onPickFile && (
          <button
            type="button"
            disabled={disabled || isParsingFile}
            onClick={() => fileInputRef.current?.click()}
            title="Đính kèm Word (.docx), Excel/CSV hoặc ảnh"
            aria-label="Đính kèm tài liệu hoặc ảnh"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)] disabled:opacity-45 sm:h-10 sm:w-10"
          >
            <Paperclip className="h-4 w-4" strokeWidth={1.8} />
          </button>
        )}

        <textarea
          ref={textareaRef}
          rows={1}
          disabled={disabled}
          value={draft}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onFocus={() => {
            if (window.innerWidth < 1024) {
              window.setTimeout(() => {
                textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }, 180);
            }
          }}
          onChange={(e) => handleDraftChange(e.target.value)}
          placeholder={
            disabled
              ? `${companionName} đang trả lời...`
              : pendingAttachment
                ? `Hỏi về ${pendingAttachment.fileName}...`
                : `Nhắn cho ${companionName}...`
          }
          className="min-h-[38px] min-w-0 flex-1 resize-none overflow-y-hidden whitespace-pre-wrap break-words bg-transparent py-2 text-[13px] leading-[1.45] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 sm:min-h-[40px] sm:text-sm"
        />

        <VoiceMicButton
          isListening={isListening}
          sttSupported={sttSupported}
          disabled={disabled}
          onToggle={toggleListening}
        />

        {disabled && onAbort ? (
          <button
            type="button"
            onClick={onAbort}
            aria-label="Dừng phản hồi"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-rose-600 text-white shadow-xs transition-colors hover:bg-rose-700 sm:h-10 sm:w-10"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSubmit}
            aria-label="Gửi lệnh cho AI Agent"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-45 sm:h-10 sm:w-10"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </div>
    </form>
  );
}
