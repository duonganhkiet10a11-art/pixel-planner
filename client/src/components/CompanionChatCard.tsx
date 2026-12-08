import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, Dumbbell, Laptop, Trash } from 'lucide-react';
import type { AIVibe, ChatMessage, Profession } from '../types/models';
import { getProfessionOption } from '../utils/professionPrompts';
import { AiCompanionStage } from './AiCompanionStage';
import { ChatInputForm, ChatMessageStream } from './companion/ChatWidgets';
import { BentoCard } from './ui';

interface CompanionChatCardProps {
  vibe: AIVibe;
  profession?: Profession;
  customRoleTitle?: string | null;
  expandSignal?: number;
  messages: ChatMessage[];
  celebrateTrigger: number;
  externalTyping?: boolean;
  onChangeVibe: (vibe: AIVibe) => Promise<void>;
  onSendMessage: (content: string) => Promise<void>;
  onClearMessages: () => Promise<void>;
}

export function CompanionChatCard({
  vibe,
  profession,
  customRoleTitle,
  expandSignal = 0,
  messages,
  celebrateTrigger,
  externalTyping = false,
  onChangeVibe,
  onSendMessage,
  onClearMessages,
}: CompanionChatCardProps) {
  const [isChatTyping, setIsChatTyping] = useState(false);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const professionMeta = getProfessionOption(profession, customRoleTitle);

  useEffect(() => {
    if (expandSignal > 0) setMobileExpanded(true);
  }, [expandSignal]);

  const latestPreview =
    messages.length > 0
      ? messages[messages.length - 1].content
      : 'Chạm để mở khung đồng hành & chat AI';

  const sendText = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isAiThinking) return;
    setIsChatTyping(false);
    setIsAiThinking(true);
    try {
      await onSendMessage(trimmed);
    } finally {
      setIsAiThinking(false);
    }
  };

  return (
    <BentoCard hoverable={false} padding="none" className="flex flex-col gap-3 p-4">
      {/* Mobile compact collapsible header */}
      <button
        type="button"
        onClick={() => setMobileExpanded((v) => !v)}
        aria-expanded={mobileExpanded}
        className="flex min-h-[44px] w-full items-center justify-between gap-2.5 text-left md:hidden"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            {vibe === 'GYMER_BRO' ? (
              <Dumbbell className="h-4 w-4" strokeWidth={1.6} />
            ) : (
              <Laptop className="h-4 w-4" strokeWidth={1.6} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <span>{vibe === 'GYMER_BRO' ? 'Gymer Bro PT' : 'IT Coder Dev'}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </div>
            <p className="truncate text-[11px] text-[var(--text-muted)]">
              {latestPreview}
            </p>
          </div>
        </div>
        <span className="ceramic-surface inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
          {mobileExpanded ? 'Thu gọn' : 'Chat AI'}
          {mobileExpanded ? (
            <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.6} />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.6} />
          )}
        </span>
      </button>

      <div className={`${mobileExpanded ? 'flex' : 'hidden'} flex-col gap-3 md:flex`}>
        <div className="ceramic-surface relative grid grid-cols-2 rounded-full p-1">
          {(
            [
              { id: 'IT_CODER', label: 'IT Coder', Icon: Laptop },
              { id: 'GYMER_BRO', label: 'Gymer', Icon: Dumbbell },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = vibe === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => void onChangeVibe(id)}
                className={`relative flex min-h-[40px] items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold transition-colors duration-150 sm:min-h-0 ${
                  active
                    ? 'text-[var(--accent-contrast)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="vibe-segmented-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--accent-primary)] shadow-sm"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" strokeWidth={1.6} />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        <AiCompanionStage
          vibe={vibe}
          professionLabel={professionMeta.shortLabel}
          welcomeGreeting={professionMeta.greeting}
          isUserTyping={isChatTyping || externalTyping}
          isAiThinking={isAiThinking}
          celebrateTrigger={celebrateTrigger}
          statusNote={
            externalTyping ? 'Đang ghi chép công việc mới...' : undefined
          }
        />

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="editorial-label whitespace-nowrap">
              <span className="sm:hidden">Chat AI</span>
              <span className="hidden sm:inline">Trò chuyện đồng hành</span>
            </span>
            <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
              {professionMeta.shortLabel}
            </span>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => void onClearMessages()}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-end gap-1 text-xs text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] sm:min-h-0"
            >
              <Trash className="h-3 w-3" />
              Làm mới
            </button>
          )}
        </div>

        <ChatMessageStream messages={messages} />

        <div className="flex flex-wrap gap-1.5">
          {professionMeta.promptChips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isAiThinking}
              onClick={() => void sendText(chip)}
              className="min-h-[36px] rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 px-3 py-1 text-left text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] disabled:opacity-50 sm:min-h-0"
            >
              {chip}
            </button>
          ))}
        </div>

        <ChatInputForm
          vibe={vibe}
          disabled={isAiThinking}
          onTypingChange={setIsChatTyping}
          onSubmitText={sendText}
        />
      </div>
    </BentoCard>
  );
}
