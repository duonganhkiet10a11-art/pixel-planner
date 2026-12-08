import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { AgentStage } from '../hooks/useWorkspaceActions';
import type {
  AIProvider,
  AIVibe,
  AgentReceipt,
  AiProviderStatusMap,
  ChatMessage,
  Profession,
} from '../types/models';
import { getProfessionOption } from '../utils/professionPrompts';
import { AiCompanionStage } from './AiCompanionStage';
import { AgentActionReceipt, AgentStepperBanner } from './companion/AgentConsoleBar';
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
  celebrateTrigger: number;
  externalTyping?: boolean;
  isAgentExecuting: boolean;
  agentStage: AgentStage;
  latestReceipt: AgentReceipt | null;
  onChangeProvider: (provider: AIProvider) => Promise<void>;
  onOpenStudio: () => void;
  onSendMessage: (content: string) => Promise<void>;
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
  celebrateTrigger,
  externalTyping = false,
  isAgentExecuting,
  agentStage,
  latestReceipt,
  onChangeProvider,
  onOpenStudio,
  onSendMessage,
  onAbortAgent,
  onUndoAgent,
  onClearMessages,
}: CompanionChatCardProps) {
  const [isChatTyping, setIsChatTyping] = useState(false);
  const [showChipsOverride, setShowChipsOverride] = useState(false);
  const professionMeta = getProfessionOption(profession, customRoleTitle);
  const displayName = companionName.trim() || 'Claude';
  const hasUserStarted = messages.some((m) => m.role === 'user');
  const showChips = !hasUserStarted || showChipsOverride;

  const sendText = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isAgentExecuting) return;
    setIsChatTyping(false);
    setShowChipsOverride(false);
    await onSendMessage(trimmed);
  };

  return (
    <BentoCard
      hoverable={false}
      padding="none"
      className="flex min-h-[520px] min-w-0 max-w-full flex-col gap-3 overflow-hidden p-3.5 sm:p-5 lg:h-[calc(100dvh-7rem)] lg:min-h-[600px]"
    >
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
        onChangeProvider={(p) => void onChangeProvider(p)}
        onOpenStudio={onOpenStudio}
        onClearMessages={() => void onClearMessages()}
      />

      <ChatMessageStream
        messages={messages}
        companionName={displayName}
        greeting={professionMeta.greeting}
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
                className="min-h-[38px] shrink-0 whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/85 px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[32px]"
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
              className="inline-flex min-h-[28px] items-center gap-1 rounded-full px-2 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent-primary)]"
            >
              <Sparkles className="h-3 w-3" />
              <span>Gợi ý lệnh nhanh</span>
            </button>
          </div>
        )}

        <ChatInputForm
          companionName={displayName}
          disabled={isAgentExecuting}
          onAbort={() => void onAbortAgent()}
          onTypingChange={setIsChatTyping}
          onSubmitText={sendText}
        />
      </div>
    </BentoCard>
  );
}
