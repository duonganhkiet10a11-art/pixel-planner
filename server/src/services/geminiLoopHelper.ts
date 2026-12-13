import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';
import type { ChatMessage } from '@prisma/client';
import { AGENT_TOOL_DEFINITIONS, executeAgentTool, type AgentExecutionContext, type AgentTraceStep } from './agentTools';
import { PROPOSE_SCHEDULE_TOOL, normalizeProposedTaskList, type ChatIntent, type ProposedTaskItem, type ScheduleSubType } from './aiIntentHelper';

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
  sanitizeReply: (raw?: string | null) => string,
  signal?: AbortSignal,
  onDelta?: (chunk: string) => void,
  onStage?: (stage: 1 | 2 | 3, label: string) => void,
  intent: ChatIntent = 'general_chat',
  subType: ScheduleSubType = 'plan_proposal'
): Promise<{ reply: string; modelUsed: string; proposedTasks: ProposedTaskItem[] }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error('GEMINI_API_KEY missing');
  const client = new GoogleGenAI({ apiKey });
  const geminiModels = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  const contents: Array<Record<string, unknown>> = [
    ...recentMessages.slice(-5).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.role === 'assistant' && m.content.length > 480 ? `${m.content.slice(0, 450)}...` : m.content }],
    })),
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  if (intent === 'general_chat') {
    for (const geminiModel of geminiModels) {
      try {
        const t0 = Date.now();
        const reqSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(9_500)]) : AbortSignal.timeout(9_500);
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
          const clean = sanitizeReply(full);
          if (clean.length > emitted) { onDelta?.(clean.slice(emitted)); emitted = clean.length; }
        }
        const finalVisible = sanitizeReply(full);
        if (!finalVisible) continue;
        if (finalVisible.length > emitted) onDelta?.(finalVisible.slice(emitted));
        trace.push({ step: trace.length + 1, phase: 'llm', detail: `gemini (${geminiModel}) stream`, durationMs: Date.now() - t0 });
        return { reply: finalVisible, modelUsed: geminiModel, proposedTasks: [] };
      } catch (err) {
        if (signal?.aborted) throw err;
        trace.push({ step: trace.length + 1, phase: 'fallback', detail: `${geminiModel} stream retry: ${(err as Error).message}` });
      }
    }
    throw new Error('Gemini stream exhausted');
  }

  if (subType === 'plan_proposal') {
    const proposeDecl = {
      name: PROPOSE_SCHEDULE_TOOL.name,
      description: PROPOSE_SCHEDULE_TOOL.description,
      parameters: toGeminiSchema(PROPOSE_SCHEDULE_TOOL.parameters as unknown as Record<string, unknown>),
    } as unknown as FunctionDeclaration;
    for (const geminiModel of geminiModels) {
      try {
        const t0 = Date.now();
        const reqSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(11_000)]) : AbortSignal.timeout(11_000);
        const res = await client.models.generateContent({
          model: geminiModel,
          contents: contents as never,
          config: {
            systemInstruction: systemPrompt,
            tools: [{ functionDeclarations: [proposeDecl] }],
            toolConfig: { functionCallingConfig: { mode: 'ANY' as never, allowedFunctionNames: ['propose_schedule'] } },
            temperature: 0.35,
            abortSignal: reqSignal,
          },
        });
        trace.push({ step: trace.length + 1, phase: 'llm', detail: `gemini (${geminiModel}) propose_schedule`, durationMs: Date.now() - t0 });
        const call = res.functionCalls?.[0];
        if (call?.name === 'propose_schedule') {
          const args = (call.args ?? {}) as { reply?: unknown; tasks?: unknown };
          const reply = sanitizeReply(typeof args.reply === 'string' ? args.reply : res.text) || 'Mình đã tổng hợp đề xuất lịch bên dưới.';
          const proposedTasks = normalizeProposedTaskList(args.tasks);
          onDelta?.(reply);
          return { reply, modelUsed: geminiModel, proposedTasks };
        }
      } catch (err) {
        if (signal?.aborted) throw err;
        trace.push({ step: trace.length + 1, phase: 'fallback', detail: `${geminiModel} propose retry: ${(err as Error).message}` });
      }
    }
    throw new Error('Gemini propose_schedule exhausted');
  }

  const geminiModel = geminiModels[0];
  const functionDeclarations = AGENT_TOOL_DEFINITIONS.map((t) => ({
    name: t.name, description: t.description, parameters: toGeminiSchema(t.parameters as unknown as Record<string, unknown>),
  })) as unknown as FunctionDeclaration[];

  for (let round = 0; round < 3; round += 1) {
    if (signal?.aborted) { const e = new Error('AI Agent request aborted by user'); e.name = 'AbortError'; throw e; }
    const t0 = Date.now();
    const reqSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(18_000)]) : AbortSignal.timeout(18_000);
    const res = await client.models.generateContent({
      model: geminiModel, contents: contents as never,
      config: { systemInstruction: systemPrompt, tools: [{ functionDeclarations }], temperature: 0.4, abortSignal: reqSignal },
    });
    trace.push({ step: trace.length + 1, phase: 'llm', detail: `gemini (${geminiModel}) round ${round + 1}`, durationMs: Date.now() - t0 });

    const calls = res.functionCalls ?? [];
    if (calls.length === 0) {
      const reply = sanitizeReply(res.text) || 'Đã xử lý xong yêu cầu của bạn.';
      onDelta?.(reply);
      return { reply, modelUsed: geminiModel, proposedTasks: [] };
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
  return { reply: summary, modelUsed: geminiModel, proposedTasks: [] };
}
