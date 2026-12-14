import type { AgentTraceStep, ChatMessage, ExecutedAction, ExecutionStepItem, Task, UserSetting, WebSourceMeta } from '../types/models';
import { apiFetch } from '../lib/api';
import { getCompactStyleProfile } from './userStyleLearning';

export function pickAiProfile(s: UserSetting) {
  return {
    profession: s.profession, customRoleTitle: s.customRoleTitle, companionName: s.companionName,
    companionPersona: s.companionPersona, userAddressing: s.userAddressing, energyPeak: s.energyPeak,
    breakPreference: s.breakPreference, planningStyle: s.planningStyle, topPriorities: s.topPriorities,
    dailyBriefingNote: s.dailyBriefingNote, aiProvider: s.aiProvider, localAiUrl: s.localAiUrl,
    localAiModel: s.localAiModel, fastLocalModel: s.fastLocalModel, deepLocalModel: s.deepLocalModel,
    localOnlyLock: Boolean(s.localOnlyLock), workStartHour: s.workStartHour, workEndHour: s.workEndHour,
    dailyFocusGoal: s.dailyFocusGoal, styleProfile: getCompactStyleProfile(s),
  };
}

export async function addPlanTasksViaApi(
  dueDate: string,
  tasks: Array<{ title: string; scheduledTime?: string; durationMinutes?: number; priority?: string; category?: string; fixed?: boolean; action?: 'create' | 'reschedule' }>,
  signal: AbortSignal
) {
  const res = await apiFetch('/api/ai/add-plan-tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({ dueDate, tasks }),
  });
  if (!res.ok) return null;
  return (await res.json()) as {
    tasks?: Task[];
    executedActions?: ExecutedAction[];
    agentTrace?: AgentTraceStep[];
    undoSnapshotId?: string | null;
  };
}

export async function markPlanMessageApplied(messageId: string): Promise<void> {
  if (!messageId) return;
  try {
    const raw = window.localStorage.getItem('pp_applied_plan_msgs_v1');
    const prev = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    window.localStorage.setItem('pp_applied_plan_msgs_v1', JSON.stringify({ ...prev, [messageId]: true }));
  } catch { /* ignore */ }
  await apiFetch(`/api/ai/messages/${encodeURIComponent(messageId)}/apply-plan`, { method: 'PATCH' }).catch(() => {});
}

export function readStoredAppliedPlanIds(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem('pp_applied_plan_msgs_v1');
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export interface AppliedActionsSummary {
  tasksAdded: number;
  createdTasks: Task[];
  shiftMode?: 'DAY' | 'NIGHT' | 'CUSTOM';
  workStartHour?: string;
  workEndHour?: string;
  energyPeak?: 'NIGHT_OWL' | 'MORNING';
  summaryLabel?: string;
}

export interface AgentSseResult {
  sessionId?: string;
  sessionTitle?: string;
  userMessage?: ChatMessage;
  assistantMessage?: ChatMessage;
  followUpChips?: string[];
  intent?: 'general_chat' | 'schedule_action';
  proposedTasks?: import('../types/models').ProposedPlanTask[];
  executedActions: ExecutedAction[];
  appliedActions?: AppliedActionsSummary;
  agentTrace: AgentTraceStep[];
  executionSteps?: ExecutionStepItem[];
  undoSnapshotId?: string | null;
  providerUsed?: string;
  modelUsed?: string;
  sources?: WebSourceMeta[];
  error?: string;
}

export async function consumeAgentSseStream(
  res: Response,
  handlers: {
    onStage: (stage: 1 | 2 | 3) => void;
    onStep?: (step: ExecutionStepItem) => void;
    onDelta: (chunk: string) => void;
    onDone: (result: AgentSseResult) => void;
  }
): Promise<void> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let eventName = 'message';

  const processLine = (rawLine: string) => {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('event:')) {
      eventName = trimmed.slice(6).trim();
      return;
    }
    if (!trimmed.startsWith('data:')) return;
    try {
      const payload = JSON.parse(trimmed.slice(5).trim()) as Record<string, unknown>;
      if (eventName === 'status' && typeof payload.stage === 'number') {
        handlers.onStage(payload.stage as 1 | 2 | 3);
      } else if (eventName === 'step' && typeof payload.key === 'string') {
        handlers.onStep?.(payload as unknown as ExecutionStepItem);
      } else if (eventName === 'delta' && typeof payload.delta === 'string') {
        handlers.onDelta(payload.delta);
      } else if (eventName === 'done') {
        handlers.onDone({
          sessionId: payload.sessionId as string | undefined,
          sessionTitle: payload.sessionTitle as string | undefined,
          userMessage: payload.userMessage as ChatMessage | undefined,
          assistantMessage: payload.assistantMessage as ChatMessage | undefined,
          followUpChips: Array.isArray(payload.followUpChips)
            ? payload.followUpChips.map(String).slice(0, 2)
            : undefined,
          intent: payload.intent === 'schedule_action' || payload.intent === 'general_chat' ? payload.intent : undefined,
          proposedTasks: Array.isArray(payload.proposedTasks) ? (payload.proposedTasks as AgentSseResult['proposedTasks']) : undefined,
          executedActions: (payload.executedActions as ExecutedAction[]) ?? [],
          appliedActions: (payload.appliedActions as AppliedActionsSummary | undefined),
          agentTrace: (payload.agentTrace as AgentTraceStep[]) ?? [],
          executionSteps: Array.isArray(payload.executionSteps)
            ? (payload.executionSteps as ExecutionStepItem[])
            : undefined,
          undoSnapshotId: payload.undoSnapshotId as string | null | undefined,
          providerUsed: payload.providerUsed as string | undefined,
          modelUsed: payload.modelUsed as string | undefined,
          sources: Array.isArray(payload.sources) ? (payload.sources as WebSourceMeta[]) : undefined,
        });
      } else if (eventName === 'error' && typeof payload.error === 'string') {
        const err = new Error(payload.error) as Error & { code?: string; requiredPlan?: string };
        if (typeof payload.code === 'string') err.code = payload.code;
        if (typeof payload.requiredPlan === 'string') err.requiredPlan = payload.requiredPlan;
        throw err;
      }
    } catch (err) {
      if (eventName === 'error') throw err;
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      const tail = decoder.decode();
      if (tail) buf += tail;
      break;
    }
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) processLine(line);
  }
  if (buf.trim()) {
    for (const line of buf.split('\n')) processLine(line);
  }
}
