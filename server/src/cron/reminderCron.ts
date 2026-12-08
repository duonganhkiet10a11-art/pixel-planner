import cron from 'node-cron';
import { prisma, getVietnamToday } from '../lib/prisma';
import { emitNewAiMessage, emitTasksSync } from '../lib/socket';
import { sendPushToAll } from '../lib/vapid';
import {
  generateEveningWrapup,
  generateMorningBrief,
  generateReminderMessage,
} from '../services/aiCompanionService';
import { ensureDefaultChatSession } from '../services/chatSessionService';

const TIMEZONE = 'Asia/Ho_Chi_Minh';

let isProcessingReminders = false;

function getVietnamHHMM(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

async function getActiveSettings() {
  return prisma.userSetting.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });
}

async function processDueTaskReminders(): Promise<void> {
  if (isProcessingReminders) return;
  isProcessingReminders = true;

  try {
    const now = new Date();
    const dueTasks = await prisma.task.findMany({
      where: {
        isCompleted: false,
        isNotified: false,
        reminderAt: { lte: now },
      },
      orderBy: { reminderAt: 'asc' },
    });

    if (dueTasks.length === 0) return;

    const setting = await getActiveSettings();

    for (const task of dueTasks) {
      const body = await generateReminderMessage(task, setting.aiVibe, setting);
      await sendPushToAll({
        title: `⏰ Đến giờ: ${task.title}`,
        body,
        url: '/',
        tag: `task-reminder-${task.id}`,
      });

      await prisma.task.update({
        where: { id: task.id },
        data: { isNotified: true },
      });
      emitTasksSync('updated', task.id);
    }
  } finally {
    isProcessingReminders = false;
  }
}

async function processDailyBriefs(): Promise<void> {
  const setting = await getActiveSettings();
  if (!setting.motivationEnabled) return;

  const today = getVietnamToday();
  const currentHHMM = getVietnamHHMM();

  // Stream 2: Morning Boost (catch-up window: morningBriefTime <= now < 12:00)
  if (
    currentHHMM >= setting.morningBriefTime &&
    currentHHMM < '12:00' &&
    setting.lastMorningBriefDate !== today
  ) {
    await prisma.userSetting.update({
      where: { id: 1 },
      data: { lastMorningBriefDate: today },
    });

    const [todayCount, upcomingImportantCount] = await Promise.all([
      prisma.task.count({ where: { dueDate: today, isCompleted: false } }),
      prisma.task.count({
        where: {
          isImportantDay: true,
          isCompleted: false,
          dueDate: { gte: today },
        },
      }),
    ]);

    const body = await generateMorningBrief(
      todayCount,
      upcomingImportantCount,
      setting.aiVibe,
      setting
    );

    const companion = setting.companionName?.trim() || 'Claude';
    const title = `${companion} · Khởi động ngày mới · ${todayCount} việc đang chờ`;
    const morningSession = await ensureDefaultChatSession();

    const msg = await prisma.chatMessage.create({
      data: {
        sessionId: morningSession.id,
        role: 'assistant',
        content: body,
        vibe: setting.aiVibe,
        triggerType: 'DAILY_BRIEF',
      },
    });
    emitNewAiMessage(msg);

    await sendPushToAll({
      title,
      body,
      url: '/',
      tag: `morning-brief-${today}`,
    });
  }

  // Stream 3: Evening Review & Praise (catch-up window: eveningReviewTime <= now <= 23:59)
  if (
    currentHHMM >= setting.eveningReviewTime &&
    currentHHMM <= '23:59' &&
    setting.lastEveningReviewDate !== today
  ) {
    await prisma.userSetting.update({
      where: { id: 1 },
      data: { lastEveningReviewDate: today },
    });

    const [totalCount, completedCount] = await Promise.all([
      prisma.task.count({ where: { dueDate: today } }),
      prisma.task.count({ where: { dueDate: today, isCompleted: true } }),
    ]);

    const body = await generateEveningWrapup(
      completedCount,
      totalCount,
      setting.aiVibe,
      setting
    );

    const companion = setting.companionName?.trim() || 'Claude';
    const title = `${companion} · Tổng kết cuối ngày · ${completedCount}/${totalCount} việc`;
    const eveningSession = await ensureDefaultChatSession();

    const msg = await prisma.chatMessage.create({
      data: {
        sessionId: eveningSession.id,
        role: 'assistant',
        content: body,
        vibe: setting.aiVibe,
        triggerType: 'DAILY_BRIEF',
      },
    });
    emitNewAiMessage(msg);

    await sendPushToAll({
      title,
      body,
      url: '/',
      tag: `evening-wrapup-${today}`,
    });
  }
}

export function startReminderCron(): void {
  // Stream 1: Task reminder check every 30 seconds
  cron.schedule(
    '*/30 * * * * *',
    () => {
      void processDueTaskReminders().catch((err) => {
        console.error('[cron] Task reminder error:', err);
      });
    },
    { timezone: TIMEZONE }
  );

  // Streams 2 & 3: Morning brief & evening wrapup check every minute
  cron.schedule(
    '* * * * *',
    () => {
      void processDailyBriefs().catch((err) => {
        console.error('[cron] Daily brief error:', err);
      });
    },
    { timezone: TIMEZONE }
  );

  console.log(`[cron] Reminder scheduler active (${TIMEZONE})`);
}
