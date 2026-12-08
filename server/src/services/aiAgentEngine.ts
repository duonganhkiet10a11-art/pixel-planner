import fs from 'node:fs';
import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';
import type { ChatMessage, Task } from '@prisma/client';
import type { AIVibe, AiProvider } from '../schemas/apiSchemas';
import { runOfflineAgentFallback } from './agentFallback';
import {
  AGENT_TOOL_DEFINITIONS,
  executeAgentTool,
  getTodayDate,
  type AgentExecutionContext,
  type AgentTraceStep,
  type ExecutedAction,
} from './agentTools';
import { buildDynamicSystemPrompt, type UserProfileContext } from './professionRegistry';

export interface AgentRunOptions {
  userMessage: string;
  todayTasks: Task[];
  recentMessages: Pick<ChatMessage, 'role' | 'content'>[];
  vibe: AIVibe;
  profile: UserProfileContext;
  aiProvider: AiProvider;
  localAiUrl: string;
  localAiModel: string;
  signal?: AbortSignal;
}

export interface AgentRunResult {
  reply: string;
  executedActions: ExecutedAction[];
  agentTrace: AgentTraceStep[];
  undoSnapshotId: string | null;
  providerUsed: string;
  modelUsed: string;
}

interface ProviderAttempt {
  provider: AiProvider;
  url: string;
  model: string;
}

function sanitizeAssistantReply(raw?: string | null): string {
  const cleaned = (raw ?? '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^(?:Here(?:'s| is) a )?Thinking Process:[\s\S]*?(?=\n{2,}[^\d\s*-])/i, '')
    .trim();
  if (/^(?:Here(?:'s| is) a )?Thinking Process:/i.test(cleaned)) {
    const paragraphs = cleaned.split(/\n{2,}/).filter((p) => !/^\d+\.|^[\s*-]|Thinking Process:/i.test(p.trim()));
    return paragraphs.join('\n\n').trim() || '';
  }
  return cleaned;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    const err = new Error('AI Agent request aborted by user');
    err.name = 'AbortError';
    throw err;
  }
}

function resolveLoopback(url: string): string {
  if (fs.existsSync('/.dockerenv')) {
    return url.replace(/^http:\/\/(127\.0\.0\.1|localhost)(?=[:/]|$)/i, 'http://host.docker.internal');
  }
  return url;
}

function buildProviderChain(aiProvider: AiProvider, localAiUrl: string, localAiModel: string): ProviderAttempt[] {
  const freellmUrl = resolveLoopback(aiProvider === 'freellmapi' ? localAiUrl : 'http://localhost:3002/v1');
  const ollamaUrl = resolveLoopback(aiProvider === 'ollama' ? localAiUrl : 'http://localhost:11434/v1');
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const chain: ProviderAttempt[] = [];

  if (aiProvider === 'freellmapi') {
    const primary = localAiModel || 'auto';
    chain.push({ provider: 'freellmapi', url: freellmUrl, model: primary });
    for (const alt of ['auto:reliable', 'auto:fast']) if (alt !== primary) chain.push({ provider: 'freellmapi', url: freellmUrl, model: alt });
    if (hasGemini) chain.push({ provider: 'gemini', url: 'gemini', model: 'gemini-2.5-flash' });
  } else if (aiProvider === 'ollama') {
    chain.push({ provider: 'ollama', url: ollamaUrl, model: localAiModel || 'llama3.1' });
    chain.push({ provider: 'freellmapi', url: freellmUrl, model: 'auto' });
    if (hasGemini) chain.push({ provider: 'gemini', url: 'gemini', model: 'gemini-2.5-flash' });
  } else {
    if (hasGemini) chain.push({ provider: 'gemini', url: 'gemini', model: 'gemini-2.5-flash' });
    chain.push({ provider: 'freellmapi', url: freellmUrl, model: localAiModel || 'auto' });
    chain.push({ provider: 'freellmapi', url: freellmUrl, model: 'auto:reliable' });
  }
  return chain;
}

function buildAgentInstruction(vibe: AIVibe, profile: UserProfileContext, tasks: Task[]): string {
  const taskLines = tasks.length === 0
    ? 'Chưa có công việc nào trong ngày.'
    : tasks.map((t) => `- [${t.id.slice(0, 8)}] "${t.title}" (${t.category}, ${t.priority}, ${t.dueTime ?? 'chưa xếp giờ'}, ${t.isCompleted ? 'ĐÃ XONG' : 'CHƯA XONG'})`).join('\n');
  return [
    buildDynamicSystemPrompt(vibe, profile),
    'Bạn có 5 công cụ thao tác lịch trực tiếp: create_tasks, reschedule_tasks, complete_tasks, delete_tasks, clear_completed.',
    'Khi người dùng nhờ tạo việc, dời giờ/time-block, đánh dấu xong, xóa hoặc dọn danh sách, hãy gọi tool trước rồi phản hồi ấm áp, trọn vẹn bối cảnh và giải thích ngắn gọn lý do sắp xếp theo nhịp năng lượng của họ.',
    'Nếu người dùng chỉ đang trò chuyện, hỏi lời khuyên hoặc chia sẻ cảm xúc, hãy lắng nghe và trả lời sâu sắc, tinh tế mà không ép buộc gọi tool.',
    'Tuyệt đối không xuất suy nghĩ nội bộ (thinking process) hay giải thích bằng tiếng Anh; chỉ xuất câu trả lời hoàn chỉnh bằng tiếng Việt.',
    `Ngày hôm nay (Asia/Ho_Chi_Minh): ${getTodayDate()}.`,
    `Danh sách công việc hiện tại:\n${taskLines}`,
  ].join('\n\n');
}

async function runOpenAICompatLoop(
  attempt: ProviderAttempt,
  systemPrompt: string,
  opts: AgentRunOptions,
  ctx: AgentExecutionContext,
  trace: AgentTraceStep[]
): Promise<{ reply: string; modelUsed: string }> {
  const base = attempt.url.replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const apiKey = attempt.provider === 'freellmapi' ? process.env.FREELLMAPI_API_KEY?.trim() || '' : 'ollama';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const messages: Array<Record<string, unknown>> = [
    { role: 'system', content: systemPrompt },
    ...opts.recentMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: opts.userMessage },
  ];
  const tools = AGENT_TOOL_DEFINITIONS.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));

  let actualModel = attempt.model;
  for (let round = 0; round < 4; round += 1) {
    throwIfAborted(opts.signal);
    const t0 = Date.now();
    const reqSignal = opts.signal
      ? AbortSignal.any([opts.signal, AbortSignal.timeout(25_000)])
      : AbortSignal.timeout(25_000);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal: reqSignal,
      body: JSON.stringify({ model: attempt.model, messages, tools, tool_choice: 'auto', temperature: 0.55, max_tokens: 1000 }),
    });
    const routedVia = res.headers.get('x-routed-via');
    if (routedVia) actualModel = routedVia;
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const err = new Error(`HTTP ${res.status}: ${errBody.slice(0, 180)}`) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }

    const data = (await res.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string | null; tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }> } }>;
    };
    if (!routedVia && data.model) actualModel = data.model;
    const msg = data.choices?.[0]?.message;
    trace.push({ step: trace.length + 1, phase: 'llm', detail: `${attempt.provider} (${actualModel}) round ${round + 1}`, durationMs: Date.now() - t0 });

    const calls = msg?.tool_calls ?? [];
    if (calls.length === 0) {
      const sanitized = sanitizeAssistantReply(msg?.content);
      if (!sanitized) throw new Error('Model emitted reasoning-only output; rotating fallback');
      return { reply: sanitized, modelUsed: actualModel };
    }

    messages.push({ role: 'assistant', content: msg?.content ?? null, tool_calls: calls });
    for (const call of calls) {
      throwIfAborted(opts.signal);
      let args: Record<string, unknown> = {};
      try { args = JSON.parse(call.function.arguments || '{}') as Record<string, unknown>; } catch { args = {}; }
      const outcome = await executeAgentTool(call.function.name, args, ctx);
      trace.push({ step: trace.length + 1, phase: 'tool', detail: `${call.function.name}: ${outcome.summary}` });
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(outcome) });
    }
  }
  return { reply: ctx.executedActions.map((a) => a.summary).join(' ') || 'Đã hoàn tất xử lý.', modelUsed: actualModel };
}

function toGeminiSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const typeMap: Record<string, Type> = { object: Type.OBJECT, array: Type.ARRAY, string: Type.STRING };
  const mapped: Record<string, unknown> = { ...schema };
  if (typeof schema.type === 'string' && typeMap[schema.type]) mapped.type = typeMap[schema.type];
  if (schema.properties && typeof schema.properties === 'object') {
    mapped.properties = Object.fromEntries(Object.entries(schema.properties as Record<string, Record<string, unknown>>).map(([k, v]) => [k, toGeminiSchema(v)]));
  }
  if (schema.items && typeof schema.items === 'object') mapped.items = toGeminiSchema(schema.items as Record<string, unknown>);
  return mapped;
}

async function runGeminiLoop(
  systemPrompt: string,
  opts: AgentRunOptions,
  ctx: AgentExecutionContext,
  trace: AgentTraceStep[]
): Promise<{ reply: string; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error('GEMINI_API_KEY missing');
  const client = new GoogleGenAI({ apiKey });
  const functionDeclarations = AGENT_TOOL_DEFINITIONS.map((t) => ({
    name: t.name,
    description: t.description,
    parameters: toGeminiSchema(t.parameters as unknown as Record<string, unknown>),
  })) as unknown as FunctionDeclaration[];

  const contents: Array<Record<string, unknown>> = [
    ...opts.recentMessages.slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    { role: 'user', parts: [{ text: opts.userMessage }] },
  ];

  for (let round = 0; round < 4; round += 1) {
    throwIfAborted(opts.signal);
    const t0 = Date.now();
    const res = await client.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: contents as never,
      config: { systemInstruction: systemPrompt, tools: [{ functionDeclarations }], temperature: 0.4, abortSignal: opts.signal },
    });
    trace.push({ step: trace.length + 1, phase: 'llm', detail: `gemini (gemini-2.5-flash) round ${round + 1}`, durationMs: Date.now() - t0 });

    const calls = res.functionCalls ?? [];
    if (calls.length === 0) return { reply: res.text?.trim() || 'Đã xử lý xong yêu cầu của bạn.', modelUsed: 'gemini-2.5-flash' };
    contents.push({ role: 'model', parts: calls.map((c) => ({ functionCall: { name: c.name, args: c.args } })) });
    const responseParts: Array<Record<string, unknown>> = [];
    for (const c of calls) {
      throwIfAborted(opts.signal);
      const outcome = await executeAgentTool(c.name ?? '', (c.args ?? {}) as Record<string, unknown>, ctx);
      trace.push({ step: trace.length + 1, phase: 'tool', detail: `${c.name}: ${outcome.summary}` });
      responseParts.push({ functionResponse: { name: c.name, response: outcome } });
    }
    contents.push({ role: 'user', parts: responseParts });
  }
  return { reply: ctx.executedActions.map((a) => a.summary).join(' ') || 'Đã hoàn tất xử lý.', modelUsed: 'gemini-2.5-flash' };
}

function isActionCommand(msg: string): boolean {
  const lower = msg.trim().toLowerCase();
  return /^(tạo|thêm|lên|nhắc|xóa|hủy|dọn|hoàn thành|xong|check|chia lịch|xếp lịch|sắp xếp)\b/.test(lower)
    || /\b(tạo task|chia lịch|time-?block|clear completed)\b/.test(lower);
}

export async function runAiAgent(opts: AgentRunOptions): Promise<AgentRunResult> {
  const ctx: AgentExecutionContext = { today: getTodayDate(), profile: opts.profile, snapshotId: null, executedActions: [] };
  const trace: AgentTraceStep[] = [];
  const chain = buildProviderChain(opts.aiProvider, opts.localAiUrl, opts.localAiModel);
  const systemPrompt = buildAgentInstruction(opts.vibe, opts.profile, opts.todayTasks);

  for (const attempt of chain) {
    throwIfAborted(opts.signal);
    trace.push({ step: trace.length + 1, phase: 'route', detail: `Routing via ${attempt.provider} (${attempt.model})` });
    try {
      const out = attempt.provider === 'gemini'
        ? await runGeminiLoop(systemPrompt, opts, ctx, trace)
        : await runOpenAICompatLoop(attempt, systemPrompt, opts, ctx, trace);
      if (ctx.executedActions.length === 0 && isActionCommand(opts.userMessage)) {
        const syncedReply = await runOfflineAgentFallback(opts.userMessage, opts.todayTasks, opts.profile, ctx, trace);
        return { reply: `${syncedReply}\n\n${out.reply}`.trim(), executedActions: ctx.executedActions, agentTrace: trace, undoSnapshotId: ctx.snapshotId, providerUsed: attempt.provider, modelUsed: out.modelUsed };
      }
      return { reply: out.reply, executedActions: ctx.executedActions, agentTrace: trace, undoSnapshotId: ctx.snapshotId, providerUsed: attempt.provider, modelUsed: out.modelUsed };
    } catch (err) {
      if (opts.signal?.aborted) throw err;
      const status = (err as { status?: number }).status;
      const reason = status === 429 || status === 503 ? `HTTP ${status} overload/rate-limit -> rotating` : (err as Error).message;
      trace.push({ step: trace.length + 1, phase: 'fallback', detail: `${attempt.provider} (${attempt.model}) failed: ${reason}` });
      if (ctx.executedActions.length > 0) {
        return {
          reply: ctx.executedActions.map((a) => a.summary).join('\n'),
          executedActions: ctx.executedActions,
          agentTrace: trace,
          undoSnapshotId: ctx.snapshotId,
          providerUsed: attempt.provider,
          modelUsed: attempt.model,
        };
      }
    }
  }

  throwIfAborted(opts.signal);
  const fallbackReply = await runOfflineAgentFallback(opts.userMessage, opts.todayTasks, opts.profile, ctx, trace);
  return { reply: fallbackReply, executedActions: ctx.executedActions, agentTrace: trace, undoSnapshotId: ctx.snapshotId, providerUsed: 'offline', modelUsed: 'deterministic-agent' };
}
