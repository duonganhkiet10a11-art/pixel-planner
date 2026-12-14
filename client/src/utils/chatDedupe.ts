import type { ChatMessage } from '../types/models';

const TEMP_ID_PREFIXES = ['stream-', 'streamed-', 'optimistic-', 'local-ai-'];

function isTempMessageId(id: string): boolean {
  return TEMP_ID_PREFIXES.some((prefix) => id.startsWith(prefix));
}

function toTimestampMs(iso?: string): number {
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function preferCanonicalMessage(a: ChatMessage, b: ChatMessage): ChatMessage {
  const aTemp = isTempMessageId(a.id);
  const bTemp = isTempMessageId(b.id);
  if (aTemp !== bTemp) return aTemp ? b : a;
  if (Boolean(a.actionReceiptJson) !== Boolean(b.actionReceiptJson)) {
    return a.actionReceiptJson ? a : b;
  }
  return b.content.length >= a.content.length ? b : a;
}

/**
 * Deduplicates chat messages by `id` and identical `(role, content)` within 5 seconds,
 * collapsing temporary stream/optimistic placeholders when canonical server records exist.
 */
export function deduplicateMessages(messages: ChatMessage[]): ChatMessage[] {
  if (messages.length <= 1) return messages;

  const result: ChatMessage[] = [];
  const idIndexMap = new Map<string, number>();

  for (const msg of messages) {
    if (!msg?.id) continue;
    const existingById = idIndexMap.get(msg.id);
    if (existingById !== undefined) {
      result[existingById] = preferCanonicalMessage(result[existingById], msg);
      continue;
    }

    const normContent = String(msg.content ?? '').trim();
    const role = String(msg.role || '').toLowerCase();
    const ts = toTimestampMs(msg.createdAt);

    let dupIdx = -1;
    for (let i = result.length - 1; i >= 0; i -= 1) {
      const candidate = result[i];
      if (String(candidate.role || '').toLowerCase() !== role) continue;
      const candNorm = String(candidate.content ?? '').trim();
      const dt = Math.abs(ts - toTimestampMs(candidate.createdAt));

      const bothCanonical = !isTempMessageId(candidate.id) && !isTempMessageId(msg.id);
      if (bothCanonical) continue;

      if (normContent && candNorm === normContent && dt <= 30_000) {
        dupIdx = i;
        break;
      }

      if (
        role === 'assistant' &&
        (isTempMessageId(candidate.id) !== isTempMessageId(msg.id)) &&
        dt <= 30_000 &&
        normContent &&
        candNorm &&
        (normContent.startsWith(candNorm) || candNorm.startsWith(normContent))
      ) {
        dupIdx = i;
        break;
      }
    }

    if (dupIdx !== -1) {
      const merged = preferCanonicalMessage(result[dupIdx], msg);
      if (merged.id !== result[dupIdx].id) {
        idIndexMap.delete(result[dupIdx].id);
        idIndexMap.set(merged.id, dupIdx);
      }
      result[dupIdx] = merged;
    } else {
      idIndexMap.set(msg.id, result.length);
      result.push(msg);
    }
  }

  return result;
}
