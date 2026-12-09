import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Lock, Paperclip, Send, Square } from 'lucide-react';
import { useLocalVoice } from '../../hooks/useLocalVoice';
import type { ParsedAttachment } from '../../types/models';
import { LuxuryButton } from '../ui';
import { AttachmentChip } from './AttachmentChip';
import { VoiceDailyBriefButton, VoiceMicButton } from './VoiceControlBar';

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
  isSpeakingBrief = false,
  onToggleSpeakBrief,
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
  isSpeakingBrief?: boolean;
  onToggleSpeakBrief?: () => void;
}) {
  const [draft, setDraft] = useState('');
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

      <textarea
        ref={textareaRef}
        rows={1}
        disabled={disabled}
        value={draft}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onFocus={() => {
          window.setTimeout(() => {
            textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }, 180);
        }}
        onChange={(e) => handleDraftChange(e.target.value)}
        placeholder={
          disabled
            ? `${companionName} đang phản hồi...`
            : pendingAttachment
              ? `Hỏi về ${pendingAttachment.fileName} hoặc gửi...`
              : `Nhắn cho ${companionName}, dán ảnh hoặc thả file...`
        }
        className="max-h-[132px] min-h-[48px] w-full resize-none bg-transparent px-2 py-2.5 text-sm leading-[1.55] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 sm:min-h-[40px] sm:py-1.5"
      />
      <div className="flex items-center justify-between gap-2 px-1 pt-1">
        <div className="flex min-w-0 items-center gap-2 text-[11px] text-[var(--text-muted)]">
          {onPickFile && (
            <LuxuryButton
              variant="secondary"
              size="icon"
              disabled={disabled || isParsingFile}
              onClick={() => fileInputRef.current?.click()}
              title="Đính kèm Word (.docx), Excel/CSV hoặc ảnh lịch (.png, .jpg)"
              aria-label="Đính kèm tài liệu hoặc ảnh"
            >
              <Paperclip className="h-4 w-4" strokeWidth={1.7} />
            </LuxuryButton>
          )}
          <VoiceMicButton
            isListening={isListening}
            sttSupported={sttSupported}
            disabled={disabled}
            onToggle={toggleListening}
          />
          {onToggleSpeakBrief && (
            <VoiceDailyBriefButton
              isSpeakingBrief={isSpeakingBrief}
              disabled={disabled}
              onToggleBrief={onToggleSpeakBrief}
            />
          )}
          {disabled ? (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)]">
              <Lock className="h-3 w-3 shrink-0" />
              <span className="truncate">Execution Lock đang bật</span>
            </span>
          ) : (
            <span className="hidden truncate sm:inline">Word · Excel · Ảnh · Giọng nói</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {disabled && onAbort ? (
            <LuxuryButton
              variant="danger"
              dangerProminent
              size="sm"
              onClick={onAbort}
              leftIcon={<Square className="h-3 w-3 fill-current" />}
            >
              Dừng
            </LuxuryButton>
          ) : (
            <LuxuryButton
              type="submit"
              variant="primary"
              size="sm"
              disabled={!canSubmit}
              className="!min-w-[44px] sm:!min-w-[40px]"
              aria-label="Gửi lệnh cho AI Agent"
            >
              <Send className="h-3.5 w-3.5" />
            </LuxuryButton>
          )}
        </div>
      </div>
    </form>
  );
}
