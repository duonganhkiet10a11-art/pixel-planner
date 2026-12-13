import type { AppLanguage } from '../i18n/I18nContext';

const VOICE_PREFIX_MAP: Record<AppLanguage, string[]> = {
  vi: ['vi-vn', 'vi'],
  en: ['en-us', 'en-gb', 'en'],
  ja: ['ja-jp', 'ja'],
};

const LANG_BCP47: Record<AppLanguage, string> = {
  vi: 'vi-VN',
  en: 'en-US',
  ja: 'ja-JP',
};

let sharedAudioCtx: AudioContext | null = null;
let voicesCache: SpeechSynthesisVoice[] = [];
let voicesListenerBound = false;

function bindVoicesListener(): void {
  if (voicesListenerBound || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  voicesListenerBound = true;
  const refresh = () => {
    voicesCache = window.speechSynthesis.getVoices();
  };
  refresh();
  window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
}

/** Strip Markdown syntax, URLs, HTML tags, and decorative emojis before TTS playback. */
export function sanitizeTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/[*_~>]+/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function summarizeForVoice(raw: string, maxSentences = 2): string {
  const cleaned = sanitizeTextForSpeech(raw);
  if (!cleaned) return '';

  const sentences = cleaned
    .split(/(?<=[.!?。！？])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= maxSentences) {
    return cleaned.slice(0, 320);
  }
  return sentences.slice(0, maxSentences).join(' ').slice(0, 320);
}

export function pickVoiceForLanguage(lang: AppLanguage = 'vi'): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  bindVoicesListener();
  const list = window.speechSynthesis.getVoices();
  const voices = list.length > 0 ? list : voicesCache;
  const prefixes = VOICE_PREFIX_MAP[lang] ?? VOICE_PREFIX_MAP.vi;
  for (const prefix of prefixes) {
    const exact = voices.find((v) => v.lang.toLowerCase() === prefix);
    if (exact) return exact;
    const partial = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (partial) return partial;
  }
  return null;
}

export const pickVietnameseVoice = () => pickVoiceForLanguage('vi');

/**
 * Synchronously unlock AudioContext & Web SpeechSynthesis inside user tap/click handler
 * to bypass Chrome Desktop & iOS Safari autoplay restrictions.
 */
export function unlockSpeechAndAudio(): void {
  if (typeof window === 'undefined') return;
  bindVoicesListener();
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
      if (sharedAudioCtx.state === 'suspended') {
        void sharedAudioCtx.resume().catch(() => {});
      }
    }
  } catch {
    // ignore Web Audio unlock failure
  }

  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const primer = new SpeechSynthesisUtterance(' ');
      primer.volume = 0;
      primer.rate = 1.3;
      window.speechSynthesis.speak(primer);
    }
  } catch {
    // ignore speech primer failure
  }
}

export function speakConciseText({
  text,
  lang = 'vi',
  rate = 1.25,
  onStart,
  onEnd,
}: {
  text: string;
  lang?: AppLanguage;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
}): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return () => {};
  }
  const clean = sanitizeTextForSpeech(text);
  if (!clean) {
    onEnd?.();
    return () => {};
  }

  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(clean.slice(0, 600));
  const voice = pickVoiceForLanguage(lang);
  if (voice) utt.voice = voice;
  utt.lang = voice?.lang || LANG_BCP47[lang] || 'vi-VN';
  utt.rate = rate;
  utt.pitch = 1.02;
  utt.volume = 1.0;

  let keepAliveTimer: number | null = null;
  const cleanup = () => {
    if (keepAliveTimer) {
      window.clearInterval(keepAliveTimer);
      keepAliveTimer = null;
    }
  };

  utt.onstart = () => {
    onStart?.();
    // Prevent Chrome Desktop 15s speechSynthesis stall on longer phrases
    keepAliveTimer = window.setInterval(() => {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }
    }, 10_000);
  };
  utt.onend = () => {
    cleanup();
    onEnd?.();
  };
  utt.onerror = () => {
    cleanup();
    onEnd?.();
  };

  window.speechSynthesis.speak(utt);
  return () => {
    cleanup();
    window.speechSynthesis.cancel();
  };
}
