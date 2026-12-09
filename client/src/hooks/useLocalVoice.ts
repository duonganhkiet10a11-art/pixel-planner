import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function useLocalVoice({ onTranscript }: { onTranscript?: (text: string) => void } = {}) {
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const sttSupported = Boolean(getSpeechCtor());
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      try { recognitionRef.current?.abort(); } catch { /* noop */ }
      if (ttsSupported) window.speechSynthesis.cancel();
    };
  }, [ttsSupported]);

  const stopListening = useCallback(() => {
    try { recognitionRef.current?.stop(); } catch { /* noop */ }
    setIsListening(false);
  }, []);

  const toggleListening = useCallback(() => {
    setVoiceError(null);
    if (isListening) {
      stopListening();
      return;
    }
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setVoiceError('Trình duyệt này chưa bật Web Speech STT. Hãy dùng Chrome/Edge hoặc nhập lệnh trực tiếp.');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = 'vi-VN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.continuous = false;
      rec.onresult = (e) => {
        const transcript = Array.from(e.results)
          .map((r) => r[0]?.transcript || '')
          .join(' ')
          .trim();
        if (transcript) onTranscriptRef.current?.(transcript);
      };
      rec.onerror = (ev) => {
        setIsListening(false);
        if (ev.error === 'not-allowed') {
          setVoiceError('Bạn chưa cấp quyền Micro cho trình duyệt.');
        } else if (ev.error !== 'aborted' && ev.error !== 'no-speech') {
          setVoiceError('Không nhận diện được giọng nói, hãy thử nói rõ hơn.');
        }
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setVoiceError('Không khởi động được Micro cục bộ.');
    }
  }, [isListening, stopListening]);

  const stopSpeaking = useCallback(() => {
    if (ttsSupported) window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, [ttsSupported]);

  const speak = useCallback(
    (rawText: string, itemId = 'brief') => {
      if (!ttsSupported) {
        setVoiceError('Thiết bị chưa hỗ trợ đọc giọng nói SpeechSynthesis.');
        return;
      }
      if (speakingId === itemId) {
        stopSpeaking();
        return;
      }
      window.speechSynthesis.cancel();
      const text = stripMarkdownForSpeech(rawText);
      if (!text) return;

      const utterance = new SpeechSynthesisUtterance(text.slice(0, 1800));
      const voices = window.speechSynthesis.getVoices();
      const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
      if (viVoice) utterance.voice = viVoice;
      utterance.lang = viVoice?.lang || 'vi-VN';
      utterance.rate = 1.02;
      utterance.onend = () => setSpeakingId((curr) => (curr === itemId ? null : curr));
      utterance.onerror = () => setSpeakingId((curr) => (curr === itemId ? null : curr));
      setSpeakingId(itemId);
      window.speechSynthesis.speak(utterance);
    },
    [speakingId, stopSpeaking, ttsSupported]
  );

  return {
    sttSupported,
    ttsSupported,
    isListening,
    isSpeaking: speakingId !== null,
    speakingId,
    voiceError,
    clearVoiceError: () => setVoiceError(null),
    toggleListening,
    speak,
    stopSpeaking,
  };
}
