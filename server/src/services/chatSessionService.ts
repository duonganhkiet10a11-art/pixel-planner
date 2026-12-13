import type { Task, UserSetting } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { UserProfileContext } from './professionRegistry';

const DEFAULT_TITLE = 'Cuộc trò chuyện mới';

export async function ensureDefaultChatSession(preferredId?: string | null, ownerUid = 'local-guest') {
  const isOwner = (uid?: string | null) => uid === ownerUid || (ownerUid === 'local-guest' && uid === null);
  if (preferredId?.trim()) {
    const found = await prisma.chatSession.findUnique({
      where: { id: preferredId.trim() },
    });
    if (found && isOwner(found.userId)) return found;
  }

  const latest = await prisma.chatSession.findFirst({
    where: ownerUid === 'local-guest' ? { OR: [{ userId: ownerUid }, { userId: null }] } : { userId: ownerUid },
    orderBy: { updatedAt: 'desc' },
  });
  if (latest) return latest;

  const created = await prisma.chatSession.create({
    data: { title: DEFAULT_TITLE, userId: ownerUid },
  });

  if (ownerUid === 'local-guest') {
    await prisma.chatMessage.updateMany({
      where: { sessionId: null },
      data: { sessionId: created.id },
    });
  }

  return created;
}

export async function autoTitleSessionFromMessage(
  sessionId: string,
  userMessage: string,
  forceReplace = false
): Promise<string | undefined> {
  const session = await prisma.chatSession.findUnique({ where: { id: sessionId } });
  if (!session || (!forceReplace && session.title !== DEFAULT_TITLE)) return session?.title;

  const normalized = userMessage.replace(/\s+/g, ' ').trim();
  if (!normalized) return session.title;

  const title = normalized.length > 48 ? `${normalized.slice(0, 45).trimEnd()}...` : normalized;
  const updated = await prisma.chatSession.update({
    where: { id: sessionId },
    data: { title },
  });
  return updated.title;
}

export function serializeActionReceipt(params: {
  id: string;
  intent?: 'general_chat' | 'schedule_action';
  proposedTasks?: unknown[];
  isApplied?: boolean;
  executedActions: unknown[];
  agentTrace: unknown[];
  executionSteps?: unknown[];
  undoAvailable: boolean;
  providerUsed: string;
  modelUsed: string;
  sources?: unknown[];
}): string | null {
  const hasPlans = Array.isArray(params.proposedTasks) && params.proposedTasks.length > 0;
  const hasSteps = Array.isArray(params.executionSteps) && params.executionSteps.length > 0;
  if (!params.executedActions.length && !params.sources?.length && !hasPlans && !hasSteps && !params.intent) return null;
  return JSON.stringify({
    ...params,
    proposedTasks: params.intent === 'general_chat' ? [] : params.proposedTasks ?? [],
    isApplied: Boolean(params.isApplied),
    timestamp: new Date().toISOString(),
  });
}

export function buildMergedProfile(
  setting: UserSetting,
  overrides: Partial<UserProfileContext>
): UserProfileContext {
  return {
    profession: overrides.profession ?? setting.profession,
    customRoleTitle: overrides.customRoleTitle !== undefined ? overrides.customRoleTitle : setting.customRoleTitle,
    companionName: overrides.companionName ?? setting.companionName,
    companionPersona: overrides.companionPersona ?? setting.companionPersona,
    userAddressing: overrides.userAddressing ?? setting.userAddressing,
    energyPeak: overrides.energyPeak ?? setting.energyPeak,
    breakPreference: overrides.breakPreference ?? setting.breakPreference,
    planningStyle: overrides.planningStyle ?? setting.planningStyle,
    topPriorities: overrides.topPriorities ?? setting.topPriorities,
    dailyBriefingNote: overrides.dailyBriefingNote ?? setting.dailyBriefingNote,
    workStartHour: overrides.workStartHour ?? setting.workStartHour,
    workEndHour: overrides.workEndHour ?? setting.workEndHour,
    dailyFocusGoal: overrides.dailyFocusGoal ?? setting.dailyFocusGoal,
    styleProfile: overrides.styleProfile ?? null,
  };
}

export function mapTasksSnapshot(
  snapshot: Array<{ title: string; category: string; priority: string; isCompleted: boolean; dueTime?: string | null }> | undefined,
  fallbackTasks: Task[],
  today: string,
  ownerUid = 'local-guest'
): Task[] {
  if (!snapshot?.length) return fallbackTasks;
  return snapshot.map((t, idx) => ({
    id: `snap-${idx}`,
    ownerUid,
    title: t.title,
    description: null,
    category: t.category,
    priority: t.priority,
    dueDate: today,
    dueTime: t.dueTime ?? null,
    reminderAt: null,
    isNotified: false,
    isCompleted: t.isCompleted,
    completedAt: null,
    isImportantDay: false,
    repeatType: 'NONE',
    orderIndex: idx,
    createdAt: new Date(),
    updatedAt: new Date(),
  }));
}
