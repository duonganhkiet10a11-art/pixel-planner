import { useState } from 'react';
import { Cloud, Sparkles, UploadCloud, User } from 'lucide-react';
import { useChatAttachment } from '../hooks/useChatAttachment';
import { useLocalVoice } from '../hooks/useLocalVoice';
import type { AgentStage } from '../hooks/useWorkspaceActions';
import type {
  AIProvider, AIVibe, AgentReceipt, AiProviderStatusMap, ChatMessage, ChatSession, ParsedAttachment, Profession,
} from '../types/models';
import { getProfessionOption } from '../utils/professionPrompts';
import { AiCompanionStage } from './AiCompanionStage';
import { AgentActionReceipt, AgentStepperBanner } from './companion/AgentConsoleBar';
import { ChatHistoryDrawer } from './companion/ChatHistoryDrawer';
import { ChatInputForm, ChatMessageStream } from './companion/ChatWidgets';
import type { PlanTaskCandidate } from './companion/ResearchSourceCard';
import { BentoCard, LuxuryButton } from './ui';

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
  onSelectCompanion?: (name: string) => void;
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
  onBatchAddTasks?: (tasks: PlanTaskCandidate[]) => Promise<void>;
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
  onSelectCompanion,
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
  onBatchAddTasks,
}: CompanionChatCardProps) {
  const [isChatTyping, setIsChatTyping] = useState(false);
  const [showChipsOverride, setShowChipsOverride] = useState(false);
  const [historyDesktopOpen, setHistoryDesktopOpen] = useState(false);
  const [historyMobileOpen, setHistoryMobileOpen] = useState(false);
  const professionMeta = getProfessionOption(profession, customRoleTitle);
  const displayName = companionName.trim() || 'Claude';
  const hasUserStarted = messages.some((m) => m.role === 'user');
  const showChips = !hasUserStarted || showChipsOverride;
  const { speakingId, speak } = useLocalVoice();
  const handleToggleBrief = () => {
    const latestReply = [...messages].reverse().find((m) => m.role === 'assistant');
    const textToRead = latestReply?.content || professionMeta.greeting;
    speak(textToRead, 'daily-brief');
  };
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
      spotlight={false}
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
            Thả tệp Word, Excel/CSV hoặc ảnh lịch vào đây
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {displayName} sẽ đọc dữ liệu hoặc dùng Local Vision phân tích ảnh hoàn toàn cục bộ.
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

      {onSelectCompanion && (
        <div className="space-y-2 border-b border-[var(--border-hairline)] pb-3">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#1F1B18] sm:text-2xl">AI Companion Studio</h2>
            <p className="text-xs text-[#6E655F]">Biến ý tưởng thành kế hoạch, nhẹ nhàng và thông minh hơn mỗi ngày.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Chọn người bạn AI">
            {([{ name: 'An', Icon: User }, { name: 'Claude', Icon: Sparkles }, { name: 'Mây', Icon: Cloud }] as const).map(({ name, Icon }) => {
              const active = displayName.toLowerCase() === name.toLowerCase();
              return (
                <button
                  key={name}
                  type="button"
                  disabled={isAgentExecuting}
                  data-attr={`companion-switch-${name.toLowerCase()}`}
                  onClick={() => onSelectCompanion(name)}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors sm:min-h-[34px] ${
                    active ? 'bg-[#D96B43] text-white shadow-xs' : 'border border-[#E8E2D9] bg-[#FAF8F5] text-[#1F1B18] hover:border-[#D96B43]/50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                  <span>{name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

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
            onBatchAddTasks={onBatchAddTasks}
            speakingId={speakingId}
            onToggleSpeak={(id, text) => speak(text, id)}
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
                    className="tactile-btn tactile-btn-secondary min-h-[44px] shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[36px]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex justify-end">
                <LuxuryButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowChipsOverride(true)}
                  leftIcon={<Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
                >
                  Gợi ý lệnh nhanh
                </LuxuryButton>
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
              isSpeakingBrief={speakingId === 'daily-brief'}
              onToggleSpeakBrief={handleToggleBrief}
            />
          </div>
        </div>
      </div>
    </BentoCard>
  );
}
