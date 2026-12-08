import { useEffect, useState } from 'react';
import {
  Briefcase,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  GraduationCap,
  Laptop,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Trash,
} from 'lucide-react';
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
import {
  AgentActionReceipt,
  AgentStepperBanner,
  AiProviderQuickBar,
} from './companion/AgentConsoleBar';
import { ChatInputForm, ChatMessageStream } from './companion/ChatWidgets';
import { BentoCard } from './ui';

const PROFESSION_ICONS: Record<Profession, typeof Laptop> = {
  IT_DEV: Laptop,
  BUSINESS_BA: Briefcase,
  STUDENT: GraduationCap,
  CREATIVE: Palette,
  FITNESS_LIFESTYLE: Dumbbell,
  HEALTHCARE: Stethoscope,
  CUSTOM: Sparkles,
};

interface CompanionChatCardProps {
  vibe: AIVibe;
  companionName: string;
  companionPersona: string;
  userAddressing: string;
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
  vibe,
  companionName,
  companionPersona,
  userAddressing,
  profession,
  customRoleTitle,
  aiProvider,
  providerStatus,
  expandSignal = 0,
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
  const [mobileExpanded, setMobileExpanded] = useState(true);
  const professionMeta = getProfessionOption(profession, customRoleTitle);
  const RoleIcon = PROFESSION_ICONS[profession ?? 'IT_DEV'] ?? Sparkles;
  const displayName = companionName.trim() || 'Claude';

  useEffect(() => {
    if (expandSignal > 0) setMobileExpanded(true);
  }, [expandSignal]);

  const latestPreview =
    messages.length > 0
      ? messages[messages.length - 1].content
      : `${displayName}: ${professionMeta.greeting}`;

  const sendText = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isAgentExecuting) return;
    setIsChatTyping(false);
    await onSendMessage(trimmed);
  };

  return (
    <BentoCard hoverable={false} padding="none" className="flex flex-col gap-3 p-4">
      <button
        type="button"
        onClick={() => setMobileExpanded((v) => !v)}
        aria-expanded={mobileExpanded}
        className="flex min-h-[44px] w-full items-center justify-between gap-2.5 text-left md:hidden"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <RoleIcon className="h-4 w-4" strokeWidth={1.6} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <span className="truncate">{displayName} · {professionMeta.shortLabel}</span>
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  providerStatus[aiProvider]?.connected ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
              />
            </div>
            <p className="truncate text-[11px] text-[var(--text-muted)]">{latestPreview}</p>
          </div>
        </div>
        <span className="ceramic-surface inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
          {mobileExpanded ? 'Thu gọn' : 'Mở Console'}
          {mobileExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      <div className={`${mobileExpanded ? 'flex' : 'hidden'} flex-col gap-3 md:flex`}>
        <AiProviderQuickBar
          activeProvider={aiProvider}
          providerStatus={providerStatus}
          disabled={isAgentExecuting}
          onSelectProvider={(p) => void onChangeProvider(p)}
        />

        {/* Custom AI Companion Persona Strip */}
        <div className="ceramic-surface flex items-center justify-between gap-2 rounded-2xl px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <RoleIcon className="h-4 w-4" strokeWidth={1.6} />
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-[var(--text-primary)]">
                {displayName}
                <span className="ml-1.5 font-normal text-[var(--text-muted)]">({userAddressing})</span>
              </div>
              <div className="truncate text-[11px] text-[var(--text-muted)]">{companionPersona}</div>
            </div>
          </div>
          <button
            type="button"
            disabled={isAgentExecuting}
            onClick={onOpenStudio}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:opacity-45"
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>Tùy chỉnh</span>
          </button>
        </div>

        <AiCompanionStage
          vibe={vibe}
          companionName={displayName}
          professionLabel={professionMeta.shortLabel}
          welcomeGreeting={professionMeta.greeting}
          isUserTyping={isChatTyping || externalTyping}
          isAiThinking={isAgentExecuting}
          celebrateTrigger={celebrateTrigger}
          statusNote={
            isAgentExecuting
              ? `${displayName} đang thực thi...`
              : externalTyping
                ? 'Đang ghi chép công việc mới...'
                : undefined
          }
        />

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="editorial-label whitespace-nowrap">AI Agent Console</span>
            <span className="truncate rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
              {professionMeta.shortLabel}
            </span>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              disabled={isAgentExecuting}
              onClick={() => void onClearMessages()}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-end gap-1 text-xs text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-40 sm:min-h-0"
            >
              <Trash className="h-3 w-3" />
              Làm mới
            </button>
          )}
        </div>

        <ChatMessageStream messages={messages} />
        <AgentStepperBanner stage={agentStage} onAbort={() => void onAbortAgent()} />
        <AgentActionReceipt receipt={latestReceipt} disabled={isAgentExecuting} onUndo={() => void onUndoAgent()} />

        <div className="flex flex-wrap gap-1.5">
          {professionMeta.promptChips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isAgentExecuting}
              onClick={() => void sendText(chip)}
              className="min-h-[38px] rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 px-3 py-1 text-left text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0"
            >
              {chip}
            </button>
          ))}
        </div>

        <ChatInputForm
          companionName={displayName}
          disabled={isAgentExecuting}
          onTypingChange={setIsChatTyping}
          onSubmitText={sendText}
        />
      </div>
    </BentoCard>
  );
}
