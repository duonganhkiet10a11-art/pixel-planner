import fs from 'node:fs';
import { isRestrictedLocalAiTarget } from './webContextService';
import type { Task } from '@prisma/client';
import type { AiProvider } from '../schemas/apiSchemas';
import type { ExecutedAction } from './agentTools';
import { stripProposedTagsForStream } from './aiIntentHelper';
import type { UserProfileContext } from './professionRegistry';
export { runGeminiLoop } from './geminiLoopHelper';

/** Removes leaked <think> / CoT preambles and <proposed_tasks> blocks so only clean Vietnamese reaches UI. */
export function sanitizeAssistantReply(raw?: string | null): string {
  const cleaned = stripProposedTagsForStream(
    (raw ?? '')
      .replace(/<(?:think|thought|thinking)>[\s\S]*?<\/(?:think|thought|thinking)>/gi, '')
      .replace(/<(?:think|thought|thinking)>[\s\S]*$/gi, '')
      .replace(/^(?:\*\*|)?(?:Here(?:'s| is) a )?(?:Thinking Process|Reasoning|Thought|Analysis):(?:\*\*|)?[\s\S]*?(?=\n{2,}[^\d\s*-])/i, '')
      .replace(/^(?:Let's\s+(?:draft|write|respond|answer|think|analyze)\s*:?\s*\n+)/i, '')
      .trim()
  );
  if (/^Safety:\s*(?:Safe|Unsafe)\b/i.test(cleaned)) return '';
  if (/^(?:The user (?:wants|is asking|says|mentioned)|Let's (?:think|analyze|draft)|Thinking Process:|Reasoning:|Analysis:)/i.test(cleaned)
    && !/[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i.test(cleaned)) {
    return '';
  }
  if (/^(?:\*\*|)?(?:Here(?:'s| is) a )?(?:Thinking Process|Reasoning):/i.test(cleaned)) {
    const paragraphs = cleaned
      .split(/\n{2,}/)
      .filter((p) => !/^\d+\.|^[\s*-]|Thinking Process:|Reasoning:/i.test(p.trim()));
    return paragraphs.join('\n\n').trim() || '';
  }
  return cleaned;
}

export function isComplexPlanningQuery(msg: string): boolean {
  return /cả tuần|kế hoạch tuần|tái cấu trúc|phân tích sâu|chiến lược|nhiều ngày|tổng kết tuần|so sánh|research|nghiên cứu/i.test(msg);
}

export interface ProviderAttempt {
  provider: AiProvider;
  url: string;
  model: string;
}

function resolveLoopback(url: string): string {
  if (fs.existsSync('/.dockerenv')) {
    return url.replace(/^http:\/\/(127\.0\.0\.1|localhost)(?=[:/]|$)/i, 'http://host.docker.internal');
  }
  return url;
}

export interface DualModelRoutingOptions {
  fastLocalModel?: string;
  deepLocalModel?: string;
  localOnlyLock?: boolean;
}

function isLoopbackEndpoint(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.replace(/^\[|\]$/g, '').toLowerCase();
    return host === '127.0.0.1' || host === 'localhost' || host === 'host.docker.internal' || host === '::1';
  } catch {
    return false;
  }
}

export function buildProviderChain(
  aiProvider: AiProvider,
  localAiUrl: string,
  localAiModel: string,
  userMessage: string,
  hasRichContext = false,
  routingOpts?: DualModelRoutingOptions
): ProviderAttempt[] {
  const lock = Boolean(routingOpts?.localOnlyLock);
  const freellmUrl = resolveLoopback(aiProvider === 'freellmapi' ? localAiUrl : 'http://localhost:3002/v1');
  const ollamaUrl = resolveLoopback(aiProvider === 'ollama' ? localAiUrl : 'http://localhost:11434/v1');
  const lmStudioUrl = resolveLoopback('http://127.0.0.1:1234/v1');
  const hasGemini = !lock && Boolean(process.env.GEMINI_API_KEY?.trim());
  const complex = hasRichContext || isComplexPlanningQuery(userMessage);
  const chain: ProviderAttempt[] = [];

  const fastPref = routingOpts?.fastLocalModel?.trim();
  const deepPref = routingOpts?.deepLocalModel?.trim();
  const chosenFast = fastPref && fastPref !== 'auto' ? fastPref : localAiModel && localAiModel !== 'auto' ? localAiModel : 'auto:fast';
  const chosenDeep = deepPref && deepPref !== 'auto' ? deepPref : localAiModel && localAiModel !== 'auto' ? localAiModel : 'auto:balanced';
  const tierModel = complex ? chosenDeep : chosenFast;

  const pushLocalSafe = (attempt: ProviderAttempt) => {
    if (lock && !isLoopbackEndpoint(attempt.url)) return;
    if (isRestrictedLocalAiTarget(attempt.url)) return;
    if (process.env.RENDER === 'true' && isLoopbackEndpoint(attempt.url)) return;
    chain.push(attempt);
  };

  if (aiProvider === 'freellmapi') {
    pushLocalSafe({ provider: 'freellmapi', url: freellmUrl, model: tierModel });
    pushLocalSafe({ provider: 'ollama', url: ollamaUrl, model: tierModel.startsWith('auto') ? 'llama3.1' : tierModel });
    if (hasGemini) chain.push({ provider: 'gemini', url: 'gemini', model: 'gemini-3.1-flash-lite' });
  } else if (aiProvider === 'ollama') {
    const ollamaModel = !tierModel.startsWith('auto') ? tierModel : localAiModel && !localAiModel.startsWith('auto') ? localAiModel : 'llama3.1';
    pushLocalSafe({ provider: 'ollama', url: ollamaUrl, model: ollamaModel });
    pushLocalSafe({ provider: 'ollama', url: lmStudioUrl, model: ollamaModel });
    if (!lock) pushLocalSafe({ provider: 'freellmapi', url: freellmUrl, model: 'auto:fast' });
    if (hasGemini) chain.push({ provider: 'gemini', url: 'gemini', model: 'gemini-3.1-flash-lite' });
  } else {
    if (hasGemini) chain.push({ provider: 'gemini', url: 'gemini', model: 'gemini-3.1-flash-lite' });
    pushLocalSafe({ provider: 'freellmapi', url: freellmUrl, model: tierModel });
    pushLocalSafe({ provider: 'ollama', url: ollamaUrl, model: tierModel.startsWith('auto') ? 'llama3.1' : tierModel });
  }
  return chain;
}

export function buildSmartFollowUps(
  todayTasks: Task[],
  profile: UserProfileContext,
  executedActions: ExecutedAction[],
  hasAttachment = false,
  language: 'vi' | 'en' | 'ja' = 'vi'
): [string, string] {
  const pending = todayTasks.filter((t) => !t.isCompleted);
  const isNightPeak = profile.energyPeak === 'EVENING' || profile.energyPeak === 'NIGHT_OWL';
  const hasScheduleMutation = executedActions.some(
    (a) => a.tool === 'create_tasks' || a.tool === 'reschedule_tasks'
  );

  if (language === 'en') {
    const peakEn = isNightPeak ? 'evening focus window' : 'morning peak window';
    if (hasAttachment) {
      return hasScheduleMutation
        ? [
            'Check if the schedule after importing this file looks overloaded',
            'Extract the top 3 highest-priority tasks from the attached doc',
          ]
        : [
            'Automatically schedule all action items from this file',
            'Filter out the top 3 highest-impact tasks from the doc',
          ];
    }
    if (hasScheduleMutation) {
      return [
        'Check if any time blocks today are overlapping or overloaded',
        `Suggest 1 top priority to start during my ${peakEn}`,
      ];
    }
    if (pending.length >= 3) {
      return [
        'Rebalance my schedule to prevent afternoon overload',
        'Batch quick tasks under 15 minutes into one clean block',
      ];
    }
    return [
      'Help me add 1 key focus task today',
      'Lock in my Top 3 lightest wins for today',
    ];
  }

  if (language === 'ja') {
    const peakJa = isNightPeak ? '夜の集中時間帯' : '午前のゴールデンタイム';
    if (hasAttachment) {
      return hasScheduleMutation
        ? [
            'ファイル追加後のスケジュールに過密な時間帯がないか確認する',
            '添付資料から最優先タスクを3件だけ抽出する',
          ]
        : [
            'このファイル内のタスクを自動でスケジュールに配置する',
            '資料から最優先アクション3件を絞り込む',
          ];
    }
    if (hasScheduleMutation) {
      return [
        'スケジュールに負荷過多や重複した時間帯がないか確認する',
        `${peakJa}に最優先で着手すべき1件を提案する`,
      ];
    }
    if (pending.length >= 3) {
      return [
        '午後の過密を避けるため時間枠を再調整する',
        '15分以内の小タスクを1つの集中枠にまとめる',
      ];
    }
    return [
      '今日の重要タスクを1件追加してもらう',
      '今日無理なく達成できるトップ3の目標を確定する',
    ];
  }

  const peakHint = isNightPeak ? 'buổi tối' : 'giờ vàng sáng';
  if (hasAttachment) {
    if (executedActions.some((a) => a.tool === 'create_tasks' || a.tool === 'reschedule_tasks')) {
      return [
        'Kiểm tra xem lịch sau khi thêm từ file có bị quá tải không',
        'Lọc ra 3 việc ưu tiên cao nhất từ tài liệu vừa nạp',
      ];
    }
    return [
      'Tự động xếp toàn bộ việc trong file này vào lịch',
      'Lọc ra 3 việc ưu tiên cao nhất từ tài liệu',
    ];
  }
  if (executedActions.some((a) => a.tool === 'create_tasks' || a.tool === 'reschedule_tasks')) {
    return [
      'Kiểm tra xem có giờ nào bị quá tải không',
      `Gợi ý 1 việc ưu tiên làm ngay trong ${peakHint}`,
    ];
  }
  if (pending.length >= 3) {
    return [
      'Sắp xếp lại khung giờ tránh quá tải chiều nay',
      'Gom các việc nhỏ dưới 15 phút vào 1 khung gọn',
    ];
  }
  return [
    'Giúp mình thêm 1 việc trọng tâm hôm nay',
    'Chốt Top 3 mục tiêu nhẹ nhàng nhất hôm nay',
  ];
}

/** Streams OpenAI-compatible SSE chunks and returns the assembled reply + model header. */
export async function readOpenAISseStream(
  res: Response,
  fallbackModel: string,
  onDelta?: (chunk: string) => void
): Promise<{ reply: string; modelUsed: string }> {
  const routedVia = res.headers.get('x-routed-via') || fallbackModel;
  if (!res.body) return { reply: '', modelUsed: routedVia };

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let rawTotal = '';
  let emittedLen = 0;
  let modelUsed = routedVia;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const json = JSON.parse(payload) as {
          model?: string;
          choices?: Array<{ delta?: { content?: string } }>;
        };
        if (!res.headers.get('x-routed-via') && json.model) modelUsed = json.model;
        const chunk = json.choices?.[0]?.delta?.content ?? '';
        if (!chunk) continue;
        rawTotal += chunk;
        const insideThink = /<(?:think|thought|thinking)>/i.test(rawTotal) && !/<\/(?:think|thought|thinking)>/i.test(rawTotal);
        const insideProposed = /<proposed_tasks\b|<proposed_/i.test(rawTotal);
        const rawTrim = rawTotal.trimStart();
        const looksMetaCoT = /^(?:(?:Here(?:'s| is) a )?(?:Thinking Process|Reasoning|Thought):|The user (?:wants|is asking|says|mentioned)\b|Let's (?:think|draft|analyze))/i.test(rawTrim);
        if (!insideThink && !insideProposed && !looksMetaCoT) {
          const clean = sanitizeAssistantReply(rawTotal);
          if (clean.length > emittedLen) { onDelta?.(clean.slice(emittedLen)); emittedLen = clean.length; }
        }
      } catch { /* ignore partial SSE JSON lines */ }
    }
  }
  const finalClean = sanitizeAssistantReply(rawTotal);
  if (finalClean.length > emittedLen) onDelta?.(finalClean.slice(emittedLen));
  return { reply: rawTotal.trim() || finalClean, modelUsed };
}
