import type { AgentTraceStep, ExecutedAction } from '../types/models';

export interface AgentSseResult {
  sessionId?: string;
  followUpChips?: string[];
  executedActions: ExecutedAction[];
  agentTrace: AgentTraceStep[];
  undoSnapshotId?: string | null;
  providerUsed?: string;
  modelUsed?: string;
  error?: string;
}

export async function consumeAgentSseStream(
  res: Response,
  handlers: {
    onStage: (stage: 1 | 2 | 3) => void;
    onDelta: (chunk: string) => void;
    onDone: (result: AgentSseResult) => void;
  }
): Promise<void> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let eventName = 'message';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('event:')) {
        eventName = trimmed.slice(6).trim();
        continue;
      }
      if (!trimmed.startsWith('data:')) continue;
      try {
        const payload = JSON.parse(trimmed.slice(5).trim()) as Record<string, unknown>;
        if (eventName === 'status' && typeof payload.stage === 'number') {
          handlers.onStage(payload.stage as 1 | 2 | 3);
        } else if (eventName === 'delta' && typeof payload.delta === 'string') {
          handlers.onDelta(payload.delta);
        } else if (eventName === 'done') {
          handlers.onDone({
            sessionId: payload.sessionId as string | undefined,
            followUpChips: Array.isArray(payload.followUpChips)
              ? payload.followUpChips.map(String).slice(0, 2)
              : undefined,
            executedActions: (payload.executedActions as ExecutedAction[]) ?? [],
            agentTrace: (payload.agentTrace as AgentTraceStep[]) ?? [],
            undoSnapshotId: payload.undoSnapshotId as string | null | undefined,
            providerUsed: payload.providerUsed as string | undefined,
            modelUsed: payload.modelUsed as string | undefined,
          });
        } else if (eventName === 'error' && typeof payload.error === 'string') {
          throw new Error(payload.error);
        }
      } catch (err) {
        if (eventName === 'error') throw err;
      }
    }
  }
}
