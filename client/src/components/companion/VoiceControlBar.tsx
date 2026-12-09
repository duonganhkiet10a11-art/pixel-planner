import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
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
  return (
    <LuxuryButton
      variant={isListening ? 'danger' : 'secondary'}
      dangerProminent={isListening}
      size="icon"
      disabled={disabled}
      onClick={onToggle}
      data-attr="voice-stt-mic"
      aria-label={isListening ? 'Dừng ghi âm giọng nói' : 'Nói bằng giọng nói tiếng Việt'}
      title={
        !sttSupported
          ? 'Trình duyệt chưa hỗ trợ Web Speech STT — bấm để xem hướng dẫn'
          : isListening
            ? 'Đang nghe... bấm để dừng'
            : 'Nhập bằng giọng nói (tiếng Việt ngoại tuyến)'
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
  return (
    <LuxuryButton
      variant="ghost"
      size="sm"
      disabled={disabled}
      onClick={onToggleBrief}
      data-attr="voice-tts-brief"
      aria-label={isSpeakingBrief ? 'Dừng đọc điểm tin' : 'Đọc điểm tin / phản hồi mới nhất'}
      title="Đọc phản hồi bằng giọng nói (SpeechSynthesis)"
      leftIcon={
        isSpeakingBrief ? (
          <VolumeX className="h-3.5 w-3.5 text-rose-500" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
        )
      }
      className="!min-w-[44px] !px-2 text-[11px] sm:!min-w-0"
    >
      <span className="hidden sm:inline">{isSpeakingBrief ? 'Dừng đọc' : 'Đọc điểm tin'}</span>
    </LuxuryButton>
  );
}
