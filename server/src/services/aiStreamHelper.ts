import fs from 'node:fs';
import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';
import type { ChatMessage, Task } from '@prisma/client';
import type { AiProvider } from '../schemas/apiSchemas';
import {
  AGENT_TOOL_DEFINITIONS,
  executeAgentTool,
  type AgentExecutionContext,
  type AgentTraceStep,
  type ExecutedAction,
} from './agentTools';
import type { UserProfileContext } from './professionRegistry';

/** Removes leaked <think> / CoT preambles so only clean Vietnamese reaches the user. */
export function sanitizeAssistantReply(raw?: string | null): string {
  const cleaned = (raw ?? '')
    .replace(/<(?:think|thought|thinking)>[\s\S]*?<\/(?:think|thought|thinking)>/gi, '')
    .replace(/<(?:think|thought|thinking)>[\s\S]*$/gi, '')
    .replace(/^(?:\*\*|)?(?:Here(?:'s| is) a )?(?:Thinking Process|Reasoning|Thought|Analysis):(?:\*\*|)?[\s\S]*?(?=\n{2,}[^\d\s*-])/i, '')
    .replace(/^(?:Let's\s+(?:draft|write|respond|answer|think|analyze)\s*:?\s*\n+)/i, '')
    .trim();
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
    const host = new URL(rawUrl).hostname.toLowerCase();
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
    chain.push(attempt);
  };

  if (aiProvider === 'freellmapi') {
    pushLocalSafe({ provider: 'freellmapi', url: freellmUrl, model: tierModel });
    pushLocalSafe({ provider: 'ollama', url: ollamaUrl, model: tierModel.startsWith('auto') ? 'llama3.1' : tierModel });
    if (hasGemini) chain.push({ provider: 'gemini', url: 'gemini', model: 'gemini-3.5-flash-lite' });
  } else if (aiProvider === 'ollama') {
    const ollamaModel = !tierModel.startsWith('auto') ? tierModel : localAiModel && !localAiModel.startsWith('auto') ? localAiModel : 'llama3.1';
    pushLocalSafe({ provider: 'ollama', url: ollamaUrl, model: ollamaModel });
    pushLocalSafe({ provider: 'ollama', url: lmStudioUrl, model: ollamaModel });
    if (!lock) pushLocalSafe({ provider: 'freellmapi', url: freellmUrl, model: 'auto:fast' });
    if (hasGemini) chain.push({ provider: 'gemini', url: 'gemini', model: 'gemini-3.5-flash-lite' });
  } else {
    if (hasGemini) chain.push({ provider: 'gemini', url: 'gemini', model: 'gemini-3.5-flash-lite' });
    pushLocalSafe({ provider: 'freellmapi', url: freellmUrl, model: tierModel });
    pushLocalSafe({ provider: 'ollama', url: ollamaUrl, model: tierModel.startsWith('auto') ? 'llama3.1' : tierModel });
  }
  return chain;
}

export function buildSmartFollowUps(
  todayTasks: Task[],
  profile: UserProfileContext,
  executedActions: ExecutedAction[],
  hasAttachment = false
): [string, string] {
  const pending = todayTasks.filter((t) => !t.isCompleted);
  const peakHint = profile.energyPeak === 'EVENING' || profile.energyPeak === 'NIGHT_OWL' ? 'buổi tối' : 'giờ vàng sáng';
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
        const rawTrim = rawTotal.trimStart();
        const looksMetaCoT = /^(?:(?:Here(?:'s| is) a )?(?:Thinking Process|Reasoning|Thought):|The user (?:wants|is asking|says|mentioned)\b|Let's (?:think|draft|analyze))/i.test(rawTrim);
        if (!insideThink && !looksMetaCoT) {
          const clean = sanitizeAssistantReply(rawTotal);
          if (clean.length > emittedLen) { onDelta?.(clean.slice(emittedLen)); emittedLen = clean.length; }
        }
      } catch { /* ignore partial SSE JSON lines */ }
    }
  }
  const finalClean = sanitizeAssistantReply(rawTotal);
  if (finalClean.length > emittedLen) onDelta?.(finalClean.slice(emittedLen));
  return { reply: finalClean, modelUsed };
}

function toGeminiSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const typeMap: Record<string, Type> = { object: Type.OBJECT, array: Type.ARRAY, string: Type.STRING, number: Type.NUMBER, boolean: Type.BOOLEAN };
  const mapped: Record<string, unknown> = { ...schema };
  if (typeof schema.type === 'string' && typeMap[schema.type]) mapped.type = typeMap[schema.type];
  if (schema.properties && typeof schema.properties === 'object') {
    mapped.properties = Object.fromEntries(Object.entries(schema.properties as Record<string, Record<string, unknown>>).map(([k, v]) => [k, toGeminiSchema(v)]));
  }
  if (schema.items && typeof schema.items === 'object') mapped.items = toGeminiSchema(schema.items as Record<string, unknown>);
  return mapped;
}

export async function runGeminiLoop(
  systemPrompt: string,
  userMessage: string,
  recentMessages: Pick<ChatMessage, 'role' | 'content'>[],
  ctx: AgentExecutionContext,
  trace: AgentTraceStep[],
  signal?: AbortSignal,
  onDelta?: (chunk: string) => void,
  onStage?: (stage: 1 | 2 | 3, label: string) => void,
  streamOnly = false
): Promise<{ reply: string; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error('GEMINI_API_KEY missing');
  const client = new GoogleGenAI({ apiKey });
  const geminiModel = 'gemini-3.5-flash-lite';
  const functionDeclarations = AGENT_TOOL_DEFINITIONS.map((t) => ({
    name: t.name,
    description: t.description,
    parameters: toGeminiSchema(t.parameters as unknown as Record<string, unknown>),
  })) as unknown as FunctionDeclaration[];

  const contents: Array<Record<string, unknown>> = [
    ...recentMessages.slice(-6).map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  if (streamOnly && onDelta) {
    const t0 = Date.now();
    const reqSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000);
    const stream = await client.models.generateContentStream({
      model: geminiModel,
      contents: contents as never,
      config: { systemInstruction: systemPrompt, temperature: 0.55, abortSignal: reqSignal },
    });
    let full = '', emitted = 0;
    for await (const chunk of stream) {
      if (signal?.aborted) { const e = new Error('AI Agent request aborted by user'); e.name = 'AbortError'; throw e; }
      if (!chunk.text) continue;
      full += chunk.text;
      const clean = sanitizeAssistantReply(full);
      if (clean.length > emitted) { onDelta(clean.slice(emitted)); emitted = clean.length; }
    }
    const finalReply = sanitizeAssistantReply(full) || 'Đã xử lý xong yêu cầu của bạn.';
    if (finalReply.length > emitted) onDelta(finalReply.slice(emitted));
    trace.push({ step: trace.length + 1, phase: 'llm', detail: `gemini (${geminiModel}) stream`, durationMs: Date.now() - t0 });
    return { reply: finalReply, modelUsed: geminiModel };
  }

  for (let round = 0; round < 3; round += 1) {
    if (signal?.aborted) { const e = new Error('AI Agent request aborted by user'); e.name = 'AbortError'; throw e; }
    const t0 = Date.now();
    const reqSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(18_000)]) : AbortSignal.timeout(18_000);
    const res = await client.models.generateContent({
      model: geminiModel,
      contents: contents as never,
      config: { systemInstruction: systemPrompt, tools: [{ functionDeclarations }], temperature: 0.45, abortSignal: reqSignal },
    });
    trace.push({ step: trace.length + 1, phase: 'llm', detail: `gemini (${geminiModel}) round ${round + 1}`, durationMs: Date.now() - t0 });

    const calls = res.functionCalls ?? [];
    if (calls.length === 0) {
      const reply = sanitizeAssistantReply(res.text) || 'Đã xử lý xong yêu cầu của bạn.';
      onDelta?.(reply);
      return { reply, modelUsed: geminiModel };
    }
    onStage?.(2, 'Đang thực thi công cụ lịch...');
    contents.push({ role: 'model', parts: calls.map((c) => ({ functionCall: { name: c.name, args: c.args } })) });
    const responseParts: Array<Record<string, unknown>> = [];
    for (const c of calls) {
      if (signal?.aborted) { const e = new Error('AI Agent request aborted by user'); e.name = 'AbortError'; throw e; }
      const outcome = await executeAgentTool(c.name ?? '', (c.args ?? {}) as Record<string, unknown>, ctx);
      trace.push({ step: trace.length + 1, phase: 'tool', detail: `${c.name}: ${outcome.summary}` });
      responseParts.push({ functionResponse: { name: c.name, response: outcome } });
    }
    contents.push({ role: 'user', parts: responseParts });
  }
  const summary = ctx.executedActions.map((a) => a.summary).join(' ') || 'Đã hoàn tất xử lý.';
  onDelta?.(summary);
  return { reply: summary, modelUsed: geminiModel };
}
