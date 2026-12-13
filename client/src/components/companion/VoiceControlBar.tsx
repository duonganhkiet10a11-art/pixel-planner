import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getStudioCopy } from '../../i18n/studioCopy';
import { LuxuryButton } from '../ui';

export function VoiceMicButton({
  isListening,
  sttSupported,
  disabled,
  onToggle,
}: {
  isListening: boolean;
  sttSupported: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  const { lang } = useTranslation();
  const c = getStudioCopy(lang).chat;
  return (
    <LuxuryButton
      variant={isListening ? 'danger' : 'secondary'}
      dangerProminent={isListening}
      size="icon"
      disabled={disabled}
      onClick={onToggle}
      data-attr="voice-stt-mic"
      aria-label={isListening ? c.micStop : c.micStart}
      title={
        !sttSupported
          ? c.micUnsupported
          : isListening
            ? c.micStop
            : c.micStart
      }
      className={isListening ? 'relative ring-2 ring-rose-500/35' : undefined}
    >
      {isListening ? (
        <span className="flex items-center gap-0.5" aria-hidden="true">
          <span className="h-3 w-0.5 animate-pulse rounded-full bg-current" />
          <MicOff className="h-3.5 w-3.5" strokeWidth={1.9} />
          <span className="h-3 w-0.5 animate-pulse rounded-full bg-current [animation-delay:150ms]" />
        </span>
      ) : (
        <Mic className="h-4 w-4" strokeWidth={1.7} />
      )}
    </LuxuryButton>
  );
}

export function VoiceDailyBriefButton({
  isSpeakingBrief,
  disabled,
  onToggleBrief,
}: {
  isSpeakingBrief: boolean;
  disabled?: boolean;
  onToggleBrief: () => void;
}) {
  const { lang } = useTranslation();
  const c = getStudioCopy(lang).chat;
  return (
    <LuxuryButton
      variant="ghost"
      size="sm"
      disabled={disabled}
      onClick={onToggleBrief}
      data-attr="voice-tts-brief"
      aria-label={isSpeakingBrief ? c.briefStop : c.briefRead}
      title={c.briefRead}
      leftIcon={
        isSpeakingBrief ? (
          <VolumeX className="h-3.5 w-3.5 text-rose-500" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
        )
      }
      className="!min-w-[44px] !px-2 text-[11px] sm:!min-w-0"
    >
      <span className="hidden sm:inline">{isSpeakingBrief ? c.briefStop : c.briefRead}</span>
    </LuxuryButton>
  );
}
