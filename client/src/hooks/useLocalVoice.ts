import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from '../i18n/I18nContext';
import {
  sanitizeTextForSpeech,
  speakConciseText,
  unlockSpeechAndAudio,
} from '../utils/voiceSpeechUtils';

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

export const stripMarkdownForSpeech = sanitizeTextForSpeech;

export function useLocalVoice({ onTranscript }: { onTranscript?: (text: string) => void } = {}) {
  const { lang, speechLocale, t } = useTranslation();
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const cancelSpeakRef = useRef<(() => void) | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const sttSupported = Boolean(getSpeechCtor());
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      try { recognitionRef.current?.abort(); } catch { /* noop */ }
      cancelSpeakRef.current?.();
    };
  }, []);

  const stopListening = useCallback(() => {
    try { recognitionRef.current?.stop(); } catch { /* noop */ }
    setIsListening(false);
  }, []);

  const toggleListening = useCallback(() => {
    setVoiceError(null);
    unlockSpeechAndAudio();
    if (isListening) {
      stopListening();
      return;
    }
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setVoiceError(t.workspace.voice.sttUnsupported);
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = speechLocale;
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
          setVoiceError(t.workspace.voice.micDenied);
        } else if (ev.error !== 'aborted' && ev.error !== 'no-speech') {
          setVoiceError(t.workspace.voice.voiceFailed);
        }
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setVoiceError(t.workspace.voice.micDenied);
    }
  }, [isListening, speechLocale, stopListening, t.workspace.voice]);

  const stopSpeaking = useCallback(() => {
    cancelSpeakRef.current?.();
    cancelSpeakRef.current = null;
    if (ttsSupported) window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, [ttsSupported]);

  const speak = useCallback(
    (rawText: string, itemId = 'brief') => {
      unlockSpeechAndAudio();
      if (!ttsSupported) {
        setVoiceError(t.workspace.voice.sttUnsupported);
        return;
      }
      if (speakingId === itemId) {
        stopSpeaking();
        return;
      }
      const text = sanitizeTextForSpeech(rawText);
      if (!text) return;

      setSpeakingId(itemId);
      cancelSpeakRef.current = speakConciseText({
        text,
        lang,
        rate: 1.25,
        onEnd: () => setSpeakingId((curr) => (curr === itemId ? null : curr)),
      });
    },
    [lang, speakingId, stopSpeaking, t.workspace.voice.sttUnsupported, ttsSupported]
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
