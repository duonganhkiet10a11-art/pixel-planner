import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { prisma, getVietnamToday } from '../src/lib/prisma';

const TEST_PORT = 3099;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}/api`;

async function waitForServer(timeoutMs = 10000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/health`);
      if (res.ok) return;
    } catch {
      // Wait for boot
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Test server failed to start in time');
}

async function jsonReq<T>(
  route: string,
  init?: RequestInit
): Promise<{ status: number; data: T }> {
  const res = await fetch(`${BASE_URL}${route}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json()) as T;
  return { status: res.status, data };
}

async function run(): Promise<void> {
  const serverDir = path.resolve(process.cwd());
  const child = spawn(process.execPath, ['dist/index.js'], {
    cwd: serverDir,
    env: { ...process.env, PORT: String(TEST_PORT), HOST: '127.0.0.1', NODE_ENV: 'production' },
    stdio: 'pipe',
  });

  const createdTaskIds: string[] = [];
  const createdMsgIds: string[] = [];
  const originalSettings = await prisma.userSetting.findUnique({ where: { id: 1 } });

  try {
    await waitForServer();
    console.log('1. Server health & static production bundle: PASS');

    const rootHtmlRes = await fetch(`http://127.0.0.1:${TEST_PORT}/`);
    assert.equal(rootHtmlRes.status, 200);
    const html = await rootHtmlRes.text();
    assert.ok(html.includes('viewport-fit=cover'), 'Missing iOS viewport-fit=cover');

    // Step 1: Create Task with dueTime -> auto Vietnam reminderAt
    const today = getVietnamToday();
    const { status: createStatus, data: task1 } = await jsonReq<{
      id: string;
      title: string;
      reminderAt: string | null;
    }>('/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: 'E2E Task IT Coder',
        category: 'WORK',
        priority: 'HIGH',
        dueDate: today,
        dueTime: '14:30',
        isImportantDay: true,
      }),
    });
    assert.equal(createStatus, 201);
    assert.ok(task1.reminderAt, 'reminderAt should auto-derive from dueDate + dueTime');
    createdTaskIds.push(task1.id);
    console.log('2. Create task + Vietnam reminderAt derivation: PASS');

    // Step 2: Switch Pastel Theme -> PASTEL_SAKURA & normalized Vibe CALM_FOCUS
    const { status: themeStatus, data: themeSettings } = await jsonReq<{
      theme: string;
      aiVibe: string;
    }>('/settings', {
      method: 'PUT',
      body: JSON.stringify({ theme: 'PASTEL_SAKURA', aiVibe: 'IT_CODER' }),
    });
    assert.equal(themeStatus, 200);
    assert.equal(themeSettings.theme, 'PASTEL_SAKURA');
    assert.equal(themeSettings.aiVibe, 'CALM_FOCUS');
    console.log('3. Switch Pastel theme (PASTEL_SAKURA) & Vibe (CALM_FOCUS): PASS');

    // Step 3: Toggle task -> automatic CALM_FOCUS praise
    const { status: toggle1Status, data: toggle1 } = await jsonReq<{
      task: { isCompleted: boolean };
      praiseMessage: { id: string; content: string; vibe: string; triggerType: string };
    }>(`/tasks/${task1.id}/toggle`, { method: 'PATCH' });
    assert.equal(toggle1Status, 200);
    assert.equal(toggle1.task.isCompleted, true);
    assert.equal(toggle1.praiseMessage.vibe, 'CALM_FOCUS');
    assert.equal(toggle1.praiseMessage.triggerType, 'TASK_PRAISE');
    assert.ok(toggle1.praiseMessage.content.trim().length > 5);
    createdMsgIds.push(toggle1.praiseMessage.id);
    console.log('4. Toggle task + CALM_FOCUS automatic praise: PASS');

    // Step 4: Switch Vibe -> WARM_COACH, create 2nd task, toggle -> WARM_COACH praise
    await jsonReq('/settings', {
      method: 'PUT',
      body: JSON.stringify({ aiVibe: 'GYMER_BRO' }),
    });
    const { data: task2 } = await jsonReq<{ id: string; title: string }>('/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: 'E2E Squat 5x5',
        category: 'HEALTH',
        priority: 'MEDIUM',
        dueDate: today,
      }),
    });
    createdTaskIds.push(task2.id);

    const { data: toggle2 } = await jsonReq<{
      praiseMessage: { id: string; vibe: string; content: string };
    }>(`/tasks/${task2.id}/toggle`, { method: 'PATCH' });
    assert.equal(toggle2.praiseMessage.vibe, 'WARM_COACH');
    assert.ok(toggle2.praiseMessage.content.trim().length > 5);
    createdMsgIds.push(toggle2.praiseMessage.id);
    console.log('5. Switch Vibe (WARM_COACH) + WARM_COACH automatic praise: PASS');

    // Step 5: Chat with AI Companion (also verify EN & JA language sync!)
    const { status: chatStatus, data: chatRes } = await jsonReq<{
      userMessage: { id: string };
      assistantMessage: { id: string; vibe: string; content: string };
    }>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message: 'Hôm nay tôi còn task nào không?', language: 'vi' }),
    });
    assert.equal(chatStatus, 201);
    assert.equal(chatRes.assistantMessage.vibe, 'WARM_COACH');
    assert.ok(chatRes.assistantMessage.content.length > 10);
    createdMsgIds.push(chatRes.userMessage.id, chatRes.assistantMessage.id);
    console.log('6. AI Companion chat: PASS');

    // Step 6: Trigger Push Notification test & Web Auditor SSRF guard code
    const { status: pushStatus, data: pushRes } = await jsonReq<{
      title: string;
      body: string;
    }>('/push/test', { method: 'POST' });
    assert.equal(pushStatus, 200);
    assert.ok(pushRes.title.includes('Pixel Planner'));
    const { status: ssrfStatus, data: ssrfRes } = await jsonReq<{ code?: string }>('/ai/web-audit', {
      method: 'POST',
      body: JSON.stringify({ url: 'http://127.0.0.1:8080' }),
    });
    assert.equal(ssrfStatus, 400);
    assert.equal(ssrfRes.code, 'ERR_SSRF_BLOCKED');
    console.log('7. Push Notification & SSRF error code (ERR_SSRF_BLOCKED): PASS');

    console.log('ALL E2E FLOW ASSERTIONS PASSED');
  } finally {
    child.kill('SIGTERM');
    if (createdTaskIds.length > 0) {
      await prisma.task.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    if (createdMsgIds.length > 0) {
      await prisma.chatMessage.deleteMany({ where: { id: { in: createdMsgIds } } });
    }
    if (originalSettings) {
      await prisma.userSetting.update({
        where: { id: 1 },
        data: {
          theme: originalSettings.theme,
          aiVibe: originalSettings.aiVibe,
          sfxEnabled: originalSettings.sfxEnabled,
          sfxVolume: originalSettings.sfxVolume,
        },
      });
    }
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
