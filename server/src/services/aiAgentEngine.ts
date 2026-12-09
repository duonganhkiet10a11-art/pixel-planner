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
import {
  buildProviderChain,
  buildSmartFollowUps,
  readOpenAISseStream,
  runGeminiLoop,
  sanitizeAssistantReply,
  type ProviderAttempt,
} from './aiStreamHelper';
import { buildAttachmentSystemSection } from './documentParserService';
import { searchLocalRag } from './localRagService';
import { selectOptimalLocalModel } from './hybridLocalRag';
import { UNTRUSTED_DATA_SYSTEM_RULE, wrapUntrustedDocument } from './promptDefenseGuard';
import { buildDynamicSystemPrompt, type UserProfileContext } from './professionRegistry';
import { buildWebSourcesSystemSection, extractHttpUrls, fetchWebSources, type WebSourceDoc, type WebSourceMeta } from './webContextService';

export interface AgentRunOptions {
  userMessage: string;
  todayTasks: Task[];
  recentMessages: Pick<ChatMessage, 'role' | 'content'>[];
  vibe: AIVibe;
  profile: UserProfileContext;
  aiProvider: AiProvider;
  localAiUrl: string;
  localAiModel: string;
  fastLocalModel?: string;
  deepLocalModel?: string;
  localOnlyLock?: boolean;
  attachmentContext?: string;
  attachmentName?: string;
  signal?: AbortSignal;
  onDelta?: (chunk: string) => void;
  onStage?: (stage: 1 | 2 | 3, label: string) => void;
}

export interface AgentRunResult {
  reply: string;
  executedActions: ExecutedAction[];
  agentTrace: AgentTraceStep[];
  undoSnapshotId: string | null;
  providerUsed: string;
  modelUsed: string;
  followUpChips: [string, string];
  sources?: WebSourceMeta[];
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    const err = new Error('AI Agent request aborted by user');
    err.name = 'AbortError';
    throw err;
  }
}

let freellmCooldownUntil = 0;

function getTomorrowDate(today: string): string {
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

function buildAgentInstruction(
  vibe: AIVibe,
  profile: UserProfileContext,
  tasks: Task[],
  attachmentContext?: string,
  attachmentName?: string,
  webSources: WebSourceDoc[] = [],
  ragSection = ''
): string {
  const pruned = [...tasks.filter((t) => !t.isCompleted), ...tasks.filter((t) => t.isCompleted)].slice(0, 24);
  const taskLines = pruned.length === 0
    ? 'Chưa có công việc nào hôm nay.'
    : pruned.map((t) => `- [${t.id.slice(0, 6)}] ${t.title} (${t.priority}, ${t.dueTime ?? '--:--'}, ${t.isCompleted ? 'XONG' : 'CHỜ'})`).join('\n');
  const today = getTodayDate();
  const sections = [
    UNTRUSTED_DATA_SYSTEM_RULE,
    buildDynamicSystemPrompt(vibe, profile),
    'Công cụ lịch: create_tasks, reschedule_tasks, complete_tasks, delete_tasks, clear_completed. Gọi tool khi user yêu cầu thao tác lịch; không gọi tool nếu chỉ hỏi đáp/tâm sự. KHÔNG giới hạn 4 việc/ngày: luôn cho phép tạo việc thứ 5, 6+, dời giờ, xóa hoặc gom nhóm theo yêu cầu. Khi thêm cuộc họp/hẹn giờ cố định (vd 14:00–16:00), truyền scheduledTime, durationMinutes và fixed=true để tự dời các việc bị trùng. Nếu tổng thời lượng vượt giờ khả dụng, chỉ nhắc nhẹ nhưng vẫn thực thi hoặc xuất đề xuất để người dùng chủ động quyết định.',
    'Khi trả lời hoặc đề xuất kế hoạch, trình bày súc tích bằng tiếng Việt tự nhiên, đúng xưng hô; nếu đề xuất danh sách việc kèm giờ, viết rõ mục "### Kế hoạch đề xuất" với từng dòng "- HH:mm Tên việc" để giao diện hiển thị thẻ Áp dụng lịch & Action Receipt. Tuyệt đối không xuất chuỗi suy nghĩ nội bộ (thinking) hay tiếng Anh.',
    `Hôm nay: ${today} (Ngày mai: ${getTomorrowDate(today)}). Hiện có ${tasks.length} việc:\n${taskLines}`,
  ];
  if (attachmentContext?.trim()) {
    sections.push(wrapUntrustedDocument(attachmentName || 'attachment', buildAttachmentSystemSection(attachmentName, attachmentContext.trim(), profile.energyPeak, profile.breakPreference)));
  }
  if (webSources.length > 0) {
    sections.push(wrapUntrustedDocument('web_sources', buildWebSourcesSystemSection(webSources)));
  }
  if (ragSection) {
    sections.push(wrapUntrustedDocument('local_sqlite_rag', ragSection));
  }
  return sections.join('\n\n');
}

function isActionCommand(msg: string): boolean {
  const lower = msg.trim().toLowerCase();
  return /^(tạo|thêm|lên|nhắc|xóa|hủy|dọn|hoàn thành|xong|check|chia|xếp|sắp xếp|dời)\b/.test(lower)
    || /\b(tạo\s+(?:các\s+)?(?:task|việc|công việc)|thêm\s+(?:các\s+)?(?:task|việc|cuộc họp|lịch)|chia\s*(?:lại\s*)?(?:lịch|giờ)|tự\s*chia\s*(?:lịch|giờ)|time-?block|clear completed|đưa vào lịch|xếp\s*(?:lại\s*)?(?:toàn bộ\s*)?(?:việc\s*)?(?:vào\s*)?lịch|sắp\s*xếp\s*(?:lại\s*)?lịch|dời\s*(?:lịch|các việc)|lên lịch)\b/.test(lower);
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
    ...opts.recentMessages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: opts.userMessage },
  ];

  // Fast SSE streaming path for pure Q&A / conversational prompts
  if (opts.onDelta && !isActionCommand(opts.userMessage)) {
    opts.onStage?.(2, `Đang kết nối ${attempt.provider}...`);
    const headerTimeout = attempt.provider === 'ollama' ? 1400 : 3800;
    const reqSignal = opts.signal ? AbortSignal.any([opts.signal, AbortSignal.timeout(headerTimeout)]) : AbortSignal.timeout(headerTimeout);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { ...headers, Accept: 'text/event-stream' },
      signal: reqSignal,
      body: JSON.stringify({ model: attempt.model, messages, stream: true, temperature: 0.55, max_tokens: 1400 }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const err = new Error(`HTTP ${res.status}: ${errBody.slice(0, 180)}`) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
    const streamed = await readOpenAISseStream(res, attempt.model, opts.onDelta);
    if (!streamed.reply) throw new Error('Empty/reasoning-only streamed output');
    return streamed;
  }

  const tools = AGENT_TOOL_DEFINITIONS.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
  let actualModel = attempt.model;

  for (let round = 0; round < 3; round += 1) {
    throwIfAborted(opts.signal);
    const t0 = Date.now();
    const toolTimeout = attempt.provider === 'ollama' ? 1400 : opts.attachmentContext ? 7000 : 4500;
    const reqSignal = opts.signal ? AbortSignal.any([opts.signal, AbortSignal.timeout(toolTimeout)]) : AbortSignal.timeout(toolTimeout);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal: reqSignal,
      body: JSON.stringify({ model: attempt.model, messages, tools, tool_choice: 'auto', temperature: 0.45, max_tokens: 1400 }),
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
      opts.onDelta?.(sanitized);
      return { reply: sanitized, modelUsed: actualModel };
    }

    opts.onStage?.(2, 'Đang thực thi công cụ lịch...');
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
  const fallbackSummary = ctx.executedActions.map((a) => a.summary).join(' ') || 'Đã hoàn tất xử lý.';
  opts.onDelta?.(fallbackSummary);
  return { reply: fallbackSummary, modelUsed: actualModel };
}

export async function runAiAgent(opts: AgentRunOptions): Promise<AgentRunResult> {
  const ctx: AgentExecutionContext = { today: getTodayDate(), userMessage: opts.userMessage, profile: opts.profile, snapshotId: null, executedActions: [] };
  const trace: AgentTraceStep[] = [];
  const urls = extractHttpUrls(opts.userMessage);
  let webSources: WebSourceDoc[] = [];
  if (urls.length > 0) {
    if (opts.localOnlyLock) {
      trace.push({ step: trace.length + 1, phase: 'route', detail: 'Local-Only Lock blocked outbound URL fetch' });
    } else {
      opts.onStage?.(1, `Đang đọc ${urls.length} link web...`);
      webSources = await fetchWebSources(urls, opts.signal);
      trace.push({ step: trace.length + 1, phase: 'route', detail: `Fetched ${webSources.length} web source(s)` });
    }
  }
  const ragRes = await searchLocalRag(opts.userMessage, 4).catch(() => ({ hits: [], sourceMetas: [], contextSection: '' }));
  if (ragRes.hits.length > 0) {
    trace.push({ step: trace.length + 1, phase: 'route', detail: `SQLite FTS5 RAG matched ${ragRes.hits.length} snippet(s)` });
  }
  const combinedMetas: WebSourceMeta[] = [
    ...webSources.map(({ url, domain, title, via, snippet }) => ({ url, domain, title, via, snippet })),
    ...ragRes.sourceMetas,
  ];
  const sourceMetas: WebSourceMeta[] | undefined = combinedMetas.length > 0 ? combinedMetas : undefined;
  const hasRichContext = Boolean(opts.attachmentContext?.trim()) || webSources.length > 0 || ragRes.hits.length > 0;
  let localModel = opts.localAiModel;
  let localUrl = opts.localAiUrl;
  if ((opts.aiProvider === 'ollama' || opts.localOnlyLock) && (!localModel || localModel === 'auto')) {
    const picked = await selectOptimalLocalModel(localUrl, hasRichContext ? 'deep' : 'fast').catch(() => null);
    if (picked) {
      localModel = picked.model;
      localUrl = picked.endpoint;
      trace.push({ step: trace.length + 1, phase: 'route', detail: `Auto-selected local model ${picked.provider}:${picked.model}` });
    }
  }
  const chain = buildProviderChain(opts.aiProvider, localUrl, localModel, opts.userMessage, hasRichContext, {
    fastLocalModel: opts.fastLocalModel,
    deepLocalModel: opts.deepLocalModel,
    localOnlyLock: opts.localOnlyLock,
  });
  const systemPrompt = buildAgentInstruction(
    opts.vibe,
    opts.profile,
    opts.todayTasks,
    opts.attachmentContext,
    opts.attachmentName,
    webSources,
    ragRes.contextSection
  );
  const attachmentInfo = hasRichContext ? { fileName: opts.attachmentName, context: opts.attachmentContext, webSources } : undefined;

  for (const attempt of chain) {
    throwIfAborted(opts.signal);
    if (attempt.provider === 'freellmapi' && Date.now() < freellmCooldownUntil && chain.some((c) => c.provider === 'gemini')) {
      trace.push({ step: trace.length + 1, phase: 'route', detail: 'Skipped freellmapi (45s cooldown active)' });
      continue;
    }
    trace.push({ step: trace.length + 1, phase: 'route', detail: `Routing via ${attempt.provider} (${attempt.model})` });
    try {
      const out = attempt.provider === 'gemini'
        ? await runGeminiLoop(systemPrompt, opts.userMessage, opts.recentMessages, ctx, trace, opts.signal, opts.onDelta, opts.onStage, !isActionCommand(opts.userMessage))
        : await runOpenAICompatLoop(attempt, systemPrompt, opts, ctx, trace);
      if (attempt.provider === 'freellmapi') freellmCooldownUntil = 0;
      const finish = (reply: string, providerUsed: string, modelUsed: string): AgentRunResult => ({
        reply,
        executedActions: ctx.executedActions,
        agentTrace: trace,
        undoSnapshotId: ctx.snapshotId,
        providerUsed,
        modelUsed,
        followUpChips: buildSmartFollowUps(opts.todayTasks, opts.profile, ctx.executedActions, hasRichContext),
        sources: sourceMetas,
      });
      if (ctx.executedActions.length === 0 && isActionCommand(opts.userMessage)) {
        const syncedReply = await runOfflineAgentFallback(opts.userMessage, opts.todayTasks, opts.profile, ctx, trace, attachmentInfo);
        opts.onDelta?.(`\n\n${syncedReply}`);
        return finish(`${syncedReply}\n\n${out.reply}`.trim(), attempt.provider, out.modelUsed);
      }
      return finish(out.reply, attempt.provider, out.modelUsed);
    } catch (err) {
      if (opts.signal?.aborted) throw err;
      if (attempt.provider === 'freellmapi') freellmCooldownUntil = Date.now() + 45_000;
      const status = (err as { status?: number }).status;
      trace.push({ step: trace.length + 1, phase: 'fallback', detail: `${attempt.provider} (${attempt.model}) failed: ${status ?? (err as Error).message}` });
      if (ctx.executedActions.length > 0) {
        return { reply: ctx.executedActions.map((a) => a.summary).join('\n'), executedActions: ctx.executedActions, agentTrace: trace, undoSnapshotId: ctx.snapshotId, providerUsed: attempt.provider, modelUsed: attempt.model, followUpChips: buildSmartFollowUps(opts.todayTasks, opts.profile, ctx.executedActions, hasRichContext), sources: sourceMetas };
      }
    }
  }
  throwIfAborted(opts.signal);
  const fallbackReply = await runOfflineAgentFallback(opts.userMessage, opts.todayTasks, opts.profile, ctx, trace, attachmentInfo);
  opts.onDelta?.(fallbackReply);
  return { reply: fallbackReply, executedActions: ctx.executedActions, agentTrace: trace, undoSnapshotId: ctx.snapshotId, providerUsed: 'offline', modelUsed: 'deterministic-agent', followUpChips: buildSmartFollowUps(opts.todayTasks, opts.profile, ctx.executedActions, hasRichContext), sources: sourceMetas };
}
