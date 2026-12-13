import { stripMarkdownForSpeech } from '../hooks/useLocalVoice';

export function summarizeForVoice(raw: string, maxSentences = 3): string {
  const cleaned = stripMarkdownForSpeech(raw)
    .replace(/https?:\/\/\S+/gi, 'liên kết web')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= maxSentences) {
    return cleaned.slice(0, 460);
  }
  return sentences.slice(0, maxSentences).join(' ').slice(0, 460);
}

export function pickVietnameseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === 'vi-vn') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ??
    null
  );
}
