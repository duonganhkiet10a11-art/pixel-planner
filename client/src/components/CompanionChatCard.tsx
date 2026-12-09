import { useState } from 'react';
import { Sparkles, UploadCloud } from 'lucide-react';
import { useChatAttachment } from '../hooks/useChatAttachment';
import type { AgentStage } from '../hooks/useWorkspaceActions';
import type {
  AIProvider,
  AIVibe,
  AgentReceipt,
  AiProviderStatusMap,
  ChatMessage,
  ChatSession,
  ParsedAttachment,
  Profession,
} from '../types/models';
import { getProfessionOption } from '../utils/professionPrompts';
import { AiCompanionStage } from './AiCompanionStage';
import { AgentActionReceipt, AgentStepperBanner } from './companion/AgentConsoleBar';
import { ChatHistoryDrawer } from './companion/ChatHistoryDrawer';
import { ChatInputForm, ChatMessageStream } from './companion/ChatWidgets';
import { BentoCard } from './ui';

interface CompanionChatCardProps {
  vibe?: AIVibe;
  companionName: string;
  companionPersona?: string;
  userAddressing?: string;
  profession?: Profession;
  customRoleTitle?: string | null;
  aiProvider: AIProvider;
  providerStatus: AiProviderStatusMap;
  expandSignal?: number;
  messages: ChatMessage[];
  streamingText?: string;
  followUpChips?: string[];
  sessions: ChatSession[];
  activeSessionId: string | null;
  celebrateTrigger: number;
  externalTyping?: boolean;
  isAgentExecuting: boolean;
  agentStage: AgentStage;
  latestReceipt: AgentReceipt | null;
  onChangeProvider: (provider: AIProvider) => Promise<void>;
  onOpenStudio: () => void;
  onSendMessage: (content: string, attachment?: ParsedAttachment | null) => Promise<void>;
  onRegenerateMessage: (assistantMessageId: string, promptContent: string) => Promise<void>;
  onEditAndResend: (userMessageId: string, nextContent: string) => Promise<void>;
  onSelectSession: (id: string) => Promise<void>;
  onCreateSession: () => Promise<void>;
  onRenameSession: (id: string, title: string) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
  onAbortAgent: () => Promise<void>;
  onUndoAgent: () => Promise<void>;
  onClearMessages: () => Promise<void>;
}

export function CompanionChatCard({
  companionName,
  profession,
  customRoleTitle,
  aiProvider,
  providerStatus,
  messages,
  streamingText = '',
  followUpChips = [],
  sessions,
  activeSessionId,
  celebrateTrigger,
  externalTyping = false,
  isAgentExecuting,
  agentStage,
  latestReceipt,
  onChangeProvider,
  onOpenStudio,
  onSendMessage,
  onRegenerateMessage,
  onEditAndResend,
  onSelectSession,
  onCreateSession,
  onRenameSession,
  onDeleteSession,
  onAbortAgent,
  onUndoAgent,
  onClearMessages,
}: CompanionChatCardProps) {
  const [isChatTyping, setIsChatTyping] = useState(false);
  const [showChipsOverride, setShowChipsOverride] = useState(false);
  const [historyDesktopOpen, setHistoryDesktopOpen] = useState(false);
  const [historyMobileOpen, setHistoryMobileOpen] = useState(false);
  const professionMeta = getProfessionOption(profession, customRoleTitle);
  const displayName = companionName.trim() || 'Claude';
  const hasUserStarted = messages.some((m) => m.role === 'user');
  const showChips = !hasUserStarted || showChipsOverride;
  const {
    pendingAttachment,
    isParsingFile,
    parsingFileName,
    attachmentError,
    isDragActive,
    processSelectedFile,
    clearAttachment,
    dragHandlers,
  } = useChatAttachment({ activeSessionId, disabled: isAgentExecuting });

  const sendText = async (text: string) => {
    const trimmed = text.trim();
    if ((!trimmed && !pendingAttachment) || isAgentExecuting) return;
    const attachmentToSend = pendingAttachment;
    clearAttachment();
    setIsChatTyping(false);
    setShowChipsOverride(false);
    await onSendMessage(trimmed, attachmentToSend);
  };

  const handleToggleHistory = () => {
    const isDesktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;
    if (isDesktop) setHistoryDesktopOpen((v) => !v);
    else setHistoryMobileOpen((v) => !v);
  };

  const handleRegenerate = (assistantMessageId: string) => {
    if (isAgentExecuting) return;
    const idx = messages.findIndex((m) => m.id === assistantMessageId);
    let promptText = '';
    for (let i = idx - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user') {
        promptText = messages[i].content;
        break;
      }
    }
    if (!promptText && messages[idx]) {
      promptText = messages[idx].content;
    }
    if (promptText) {
      void onRegenerateMessage(assistantMessageId, promptText);
    }
  };

  return (
    <BentoCard
      hoverable={false}
      padding="none"
      {...dragHandlers}
      className="relative flex min-h-[520px] min-w-0 max-w-full flex-col gap-3 overflow-hidden p-3.5 sm:p-5 lg:h-[calc(100dvh-7rem)] lg:min-h-[600px]"
    >
      {isDragActive && (
        <div className="pointer-events-none absolute inset-2 z-30 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--accent-primary)] bg-[var(--accent-soft)]/90 px-6 text-center backdrop-blur-xs">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm">
            <UploadCloud className="h-6 w-6" />
          </span>
          <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
            Thả tệp Word (.docx) hoặc Excel/CSV (.xlsx, .csv) vào đây
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {displayName} sẽ đọc dữ liệu và tóm tắt / trích xuất việc giúp bạn (tối đa 5MB).
          </p>
        </div>
      )}
      <AiCompanionStage
        companionName={displayName}
        profession={profession}
        professionLabel={professionMeta.shortLabel}
        aiProvider={aiProvider}
        providerStatus={providerStatus}
        isUserTyping={isChatTyping || externalTyping}
        isAiThinking={isAgentExecuting}
        celebrateTrigger={celebrateTrigger}
        hasMessages={messages.length > 0}
        onToggleHistory={handleToggleHistory}
        onChangeProvider={(p) => void onChangeProvider(p)}
        onOpenStudio={onOpenStudio}
        onClearMessages={() => void onClearMessages()}
      />

      <div className="flex min-h-0 flex-1 gap-3">
        <ChatHistoryDrawer
          openDesktop={historyDesktopOpen}
          openMobile={historyMobileOpen}
          sessions={sessions}
          activeSessionId={activeSessionId}
          disabled={isAgentExecuting}
          onCloseMobile={() => setHistoryMobileOpen(false)}
          onSelectSession={onSelectSession}
          onCreateSession={onCreateSession}
          onRenameSession={onRenameSession}
          onDeleteSession={onDeleteSession}
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          <ChatMessageStream
            messages={messages}
            streamingText={streamingText}
            followUpChips={followUpChips}
            companionName={displayName}
            greeting={professionMeta.greeting}
            disabled={isAgentExecuting}
            onRegenerate={handleRegenerate}
            onEditResend={(uid, txt) => void onEditAndResend(uid, txt)}
            onQuickPrompt={(txt) => void sendText(txt)}
          />

          <AgentStepperBanner stage={agentStage} onAbort={() => void onAbortAgent()} />
          <AgentActionReceipt
            receipt={latestReceipt}
            disabled={isAgentExecuting}
            onUndo={() => void onUndoAgent()}
          />

          <div className="space-y-2 pt-0.5">
            {showChips ? (
              <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
                {professionMeta.promptChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={isAgentExecuting}
                    onClick={() => void sendText(chip)}
                    className="min-h-[44px] shrink-0 whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/85 px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[32px]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowChipsOverride(true)}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent-primary)] sm:min-h-[28px] sm:px-2"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Gợi ý lệnh nhanh</span>
                </button>
              </div>
            )}

            <ChatInputForm
              companionName={displayName}
              disabled={isAgentExecuting}
              pendingAttachment={pendingAttachment}
              isParsingFile={isParsingFile}
              parsingFileName={parsingFileName}
              attachmentError={attachmentError}
              onPickFile={(f) => void processSelectedFile(f)}
              onRemoveAttachment={clearAttachment}
              onAbort={() => void onAbortAgent()}
              onNewSession={() => void onCreateSession()}
              onTypingChange={setIsChatTyping}
              onSubmitText={sendText}
            />
          </div>
        </div>
      </div>
    </BentoCard>
  );
}
