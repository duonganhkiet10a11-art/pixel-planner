import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { AudioLines, Plus, Send, Square } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { fmtCopy, getStudioCopy } from '../../i18n/studioCopy';
import { getStudioExtensionCopy, type SlashCommandDef } from '../../i18n/studioExtensionCopy';
import { useLocalVoice } from '../../hooks/useLocalVoice';
import type { AIProvider, AiUsageSnapshot, ParsedAttachment, PlanTier, ReasoningModeId } from '../../types/models';
import { AttachmentChip } from './AttachmentChip';
import { ModelUsagePopover } from './ModelUsagePopover';
import { filterSlashCommands, SlashCommandMenu } from './SlashCommandMenu';
import { VoiceMicButton } from './VoiceControlBar';

const MAX_VISIBLE_LINES = 4;

export function ChatInputForm({
  companionName,
  disabled,
  pendingAttachment = null,
  isParsingFile = false,
  parsingFileName,
  attachmentError = null,
  variant = 'default',
  aiProvider: _aiProvider,
  onChangeProvider: _onChangeProvider,
  onOpenLiveVoice,
  onPickFile,
  onRemoveAttachment,
  onAbort,
  onNewSession,
  onTypingChange,
  onSubmitText,
  autoFocusSignal = 0,
  prefillDraft = null,
  prefillSeq = 0,
  canWebScan = true,
  reasoningMode = 'MEDIUM',
  aiUsage,
  usageLoading = false,
  onSelectReasoningMode,
  onRefreshUsage,
  onOpenPlanUpgrade,
}: {
  companionName: string;
  disabled: boolean;
  pendingAttachment?: ParsedAttachment | null;
  isParsingFile?: boolean;
  parsingFileName?: string | null;
  attachmentError?: string | null;
  variant?: 'default' | 'centered-pill';
  aiProvider?: AIProvider;
  onChangeProvider?: (provider: AIProvider) => void;
  onOpenLiveVoice?: () => void;
  onPickFile?: (file: File) => void;
  onRemoveAttachment?: () => void;
  onAbort?: () => void;
  onNewSession?: () => void;
  onTypingChange: (typing: boolean) => void;
  onSubmitText: (text: string) => Promise<void>;
  autoFocusSignal?: number;
  prefillDraft?: string | null;
  prefillSeq?: number;
  canWebScan?: boolean;
  reasoningMode?: ReasoningModeId;
  aiUsage?: AiUsageSnapshot;
  usageLoading?: boolean;
  onSelectReasoningMode?: (mode: ReasoningModeId) => void;
  onRefreshUsage?: () => Promise<void> | void;
  onOpenPlanUpgrade?: (plan?: PlanTier) => void;
}) {
  const { lang } = useTranslation();
  const cCopy = getStudioCopy(lang).chat;
  const slashDefs = getStudioExtensionCopy(lang).slashMenu.commands;
  const [draft, setDraft] = useState('');
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashDismissed, setSlashDismissed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [liveVoiceHint, setLiveVoiceHint] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const wasTypingRef = useRef(false);
  const submitLockRef = useRef(false);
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
    setSlashDismissed(false);
    setSlashIndex(0);
    resizeTextarea();
    const hasText = val.trim().length > 0;
    setTypingState(hasText);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    if (hasText) typingTimeoutRef.current = window.setTimeout(() => setTypingState(false), 900);
  };

  const showSlashMenu =
    !disabled &&
    !slashDismissed &&
    draft.startsWith('/') &&
    !draft.includes('\n') &&
    !draft.slice(1).includes(' ');
  const matchingSlash = showSlashMenu ? filterSlashCommands(draft, slashDefs) : [];

  const applySlashCommand = (cmd: SlashCommandDef) => {
    setSlashDismissed(true);
    setSlashIndex(0);
    // Always insert the editable template into textarea and let user refine & press Enter manually
    setDraft(cmd.payload);
    setTypingState(true);
    window.requestAnimationFrame(() => {
      resizeTextarea();
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const phMatch = cmd.payload.match(/<[^>]+>/);
      if (phMatch && typeof phMatch.index === 'number') {
        el.setSelectionRange(phMatch.index, phMatch.index + phMatch[0].length);
      } else {
        el.setSelectionRange(cmd.payload.length, cmd.payload.length);
      }
    });
  };

  useEffect(() => {
    if (prefillSeq > 0 && prefillDraft && prefillDraft.trim()) {
      setDraft(prefillDraft);
      window.requestAnimationFrame(() => {
        resizeTextarea();
        textareaRef.current?.focus();
      });
    }
  }, [prefillSeq, prefillDraft]);

  useEffect(() => {
    if (autoFocusSignal > 0 && !disabled && !submitting) {
      window.requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }, [autoFocusSignal, disabled, submitting]);

  const hasContent = draft.trim().length > 0 || Boolean(pendingAttachment);
  const canSubmit = !disabled && !submitting && !isParsingFile && hasContent;

  const submitNow = async () => {
    if (submitLockRef.current || !canSubmit) return;
    const trimmed = draft.trim().replace(/(?:https?:\/\/){2,}/gi, (m) =>
      m.toLowerCase().startsWith('http://') ? 'http://' : 'https://'
    );
    submitLockRef.current = true;
    const textToSend = trimmed || `Phân tích tài liệu "${pendingAttachment?.fileName ?? 'đính kèm'}" và trích xuất đầu việc quan trọng.`;
    setDraft('');
    setTypingState(false);
    setSubmitting(true);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    try {
      await onSubmitText(textToSend);
    } finally {
      submitLockRef.current = false;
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
    if (matchingSlash.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((idx) => (idx + 1) % matchingSlash.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((idx) => (idx - 1 + matchingSlash.length) % matchingSlash.length);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashDismissed(true);
        return;
      }
      if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) {
        e.preventDefault();
        applySlashCommand(matchingSlash[Math.max(0, Math.min(slashIndex, matchingSlash.length - 1))]);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submitNow(); }
  };
  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
    if (file && onPickFile) {
      e.preventDefault();
      onPickFile(file);
    }
  };

  const handleLiveVoiceToggle = () => {
    if (onOpenLiveVoice) {
      onOpenLiveVoice();
      return;
    }
    setLiveVoiceHint(true);
    toggleListening();
    window.setTimeout(() => setLiveVoiceHint(false), 2200);
  };

  const isCentered = variant === 'centered-pill';

  return (
      <form
      onSubmit={(e) => void handleSubmit(e)}
      data-testid={isCentered ? 'centered-pill-composer' : 'pinned-pill-composer'}
      className={`relative border bg-[var(--surface-elevated)] transition-[border-color,box-shadow,background-color] duration-200 ${
        isCentered
          ? 'rounded-[28px] p-2 shadow-[0_18px_42px_-16px_rgba(31,27,24,0.16)]'
          : 'rounded-[28px] p-1.5 shadow-[0_8px_24px_-10px_rgba(31,27,24,0.12)] sm:rounded-3xl sm:p-2'
      } ${
        disabled
          ? 'border-[#D96B38]/40 bg-[var(--surface-elevated)]/85'
          : 'border-[var(--border-hairline)] focus-within:border-[#D96B38] focus-within:shadow-[0_0_0_3px_rgba(217,107,56,0.16)]'
      }`}
    >
      {matchingSlash.length > 0 && (
        <SlashCommandMenu
          query={draft}
          selectedIndex={slashIndex}
          canWebScan={canWebScan}
          onHoverIndex={setSlashIndex}
          onSelect={applySlashCommand}
          onRequestUpgradePro={() => {
            setSlashDismissed(true);
            onOpenPlanUpgrade?.('PRO');
          }}
        />
      )}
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
        <div className="px-2 pt-1">
          <AttachmentChip
            attachment={pendingAttachment}
            isParsing={isParsingFile}
            parsingLabel={parsingFileName ?? undefined}
            error={attachmentError || voiceError}
            onRemove={attachmentError ? onRemoveAttachment : voiceError ? clearVoiceError : onRemoveAttachment}
          />
        </div>
      )}

      <div className="flex items-end gap-1 px-0.5 sm:gap-1.5">
        {onPickFile && (
          <button
            type="button"
            disabled={disabled || isParsingFile}
            onClick={() => fileInputRef.current?.click()}
            title={cCopy.quickAttach}
            aria-label={cCopy.quickAttach}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-transform duration-150 hover:bg-[var(--accent-soft)] hover:text-[var(--accent-primary)] active:scale-[0.985] disabled:opacity-45"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
          </button>
        )}

        {aiUsage && onSelectReasoningMode && (
          <ModelUsagePopover
            selectedMode={reasoningMode}
            usage={aiUsage}
            usageLoading={usageLoading}
            disabled={disabled}
            onSelectMode={onSelectReasoningMode}
            onRefreshUsage={onRefreshUsage}
            onOpenPlanUpgrade={onOpenPlanUpgrade}
          />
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
              }, 160);
            }
          }}
          onChange={(e) => handleDraftChange(e.target.value)}
          placeholder={
            disabled
              ? fmtCopy(cCopy.thinkingPlaceholder, { name: companionName })
              : pendingAttachment
                ? fmtCopy(cCopy.filePlaceholder, { file: pendingAttachment.fileName })
                : fmtCopy(cCopy.askPlaceholder, { name: companionName })
          }
          className="min-h-[40px] min-w-0 flex-1 resize-none overflow-y-hidden whitespace-pre-wrap break-words bg-transparent px-1.5 py-2 text-[13px] leading-[1.45] text-[var(--text-primary)] placeholder:truncate placeholder:text-[var(--text-muted)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 sm:text-sm"
        />

        {disabled && onAbort ? (
          <button
            type="button"
            onClick={onAbort}
            aria-label={cCopy.stopResp}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-rose-600 text-white shadow-xs transition-colors hover:bg-rose-700"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : hasContent ? (
          <button
            type="submit"
            disabled={!canSubmit}
            aria-label={cCopy.sendAgent}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#D96B38] text-white shadow-xs transition-colors hover:bg-[#C25928] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Send className="h-4 w-4" />
          </button>
        ) : (
          <div className="flex shrink-0 items-center gap-1">
            <VoiceMicButton
              isListening={isListening}
              sttSupported={sttSupported}
              disabled={disabled}
              onToggle={toggleListening}
            />
            <button
              type="button"
              disabled={disabled}
              onClick={handleLiveVoiceToggle}
              aria-label="Live Voice"
              title={liveVoiceHint ? cCopy.liveVoiceListening : cCopy.liveVoiceHint}
              className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                isListening
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:text-[var(--accent-primary)]'
              }`}
            >
              <AudioLines className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
