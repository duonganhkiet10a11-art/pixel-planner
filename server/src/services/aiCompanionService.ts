import { GoogleGenAI } from '@google/genai';
import type { ChatMessage, Task } from '@prisma/client';
import type { AIVibe } from '../schemas/apiSchemas';
import { UNTRUSTED_DATA_SYSTEM_RULE, wrapUntrustedDocument } from './promptDefenseGuard';
import {
  buildDynamicSystemPrompt,
  getProfessionMeta,
  type UserProfileContext,
} from './aiPersonas';

const MODEL_NAME = 'gemini-3.1-flash-lite';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function normalizeVibe(vibe?: string): AIVibe {
  return vibe === 'WARM_COACH' ? 'WARM_COACH' : 'CALM_FOCUS';
}

function parseAddressingParts(profile?: UserProfileContext): { self: string; user: string } {
  const raw = profile?.userAddressing?.trim() || 'Mình – Bạn';
  const parts = raw.split(/[–-]/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { self: parts[0], user: parts[1].toLowerCase() === 'bạn' ? 'bạn' : parts[1] };
  }
  return { self: 'Mình', user: 'bạn' };
}

function buildDynamicCompletionMessage(
  taskTitle: string,
  remainingCount: number,
  profile?: UserProfileContext
): string {
  const meta = getProfessionMeta(profile);
  const { self, user } = parseAddressingParts(profile);
  const persona = (profile?.companionPersona || '').toLowerCase();

  if (remainingCount === 0) {
    if (persona.includes('ngắn')) {
      return `${self} đã ghi nhận hoàn thành "${taskTitle}". Hôm nay ${user} đã xong toàn bộ kế hoạch rồi.`;
    }
    return `${self} đã ghi nhận hoàn thành "${taskTitle}". Toàn bộ lịch trình hôm nay của ${user} đã khép lại trọn vẹn, hãy dành thời gian nghỉ ngơi nhẹ nhàng nhé.`;
  }

  if (persona.includes('ngắn')) {
    return `${self} đã ghi nhận "${taskTitle}". Còn ${remainingCount} mục trong kế hoạch [${meta.label}].`;
  }
  if (persona.includes('ấm áp')) {
    return `${self} đã ghi nhận hoàn thành "${taskTitle}". ${user.charAt(0).toUpperCase() + user.slice(1)} đang giữ nhịp rất tốt — chỉ còn ${remainingCount} mục nữa trong hôm nay thôi.`;
  }
  return `${self} đã ghi nhận hoàn thành "${taskTitle}", tiến độ hôm nay của ${user} đang đi rất đúng nhịp (còn ${remainingCount} mục cho [${meta.label}]).`;
}

function buildDynamicFallbackLine(
  context: 'TASK_REMINDER' | 'MORNING_BOOST' | 'ALL_DONE',
  profile?: UserProfileContext
): string {
  const { self, user } = parseAddressingParts(profile);
  const meta = getProfessionMeta(profile);
  const ai = profile?.companionName?.trim() || 'Claude';

  if (context === 'MORNING_BOOST') {
    return `${self} (${ai}) chào buổi sáng! Chúc ${user} một ngày làm việc rõ ràng và bình tĩnh trong vai trò [${meta.label}].`;
  }
  if (context === 'ALL_DONE') {
    return `${self} thấy ${user} đã hoàn thành trọn vẹn kế hoạch hôm nay rồi. Nghỉ ngơi sớm giữ sức nhé.`;
  }
  return `${self} nhắc nhẹ: đã đến khung giờ dự kiến cho đầu việc này, ${user} bắt đầu từ bước nhỏ nhất nhé.`;
}

export async function generateTaskPraise(
  task: Pick<Task, 'title' | 'category' | 'priority'>,
  remainingCount: number,
  aiVibe: string,
  profile?: UserProfileContext
): Promise<string> {
  const vibe = normalizeVibe(aiVibe);
  const client = getGeminiClient();

  if (client) {
    try {
      const prompt = [
        UNTRUSTED_DATA_SYSTEM_RULE,
        `Người dùng vừa hoàn thành công việc (nhóm: ${task.category}, ưu tiên: ${task.priority}):`,
        wrapUntrustedDocument('completed_task', task.title),
        remainingCount > 0
          ? `Còn ${remainingCount} việc chưa xong trong ngày. Viết đúng 1-2 câu phản hồi tinh tế, đúng lĩnh vực và đúng cách xưng hô, tuyệt đối không dùng tiếng lóng hay từ ngữ không liên quan.`
          : `Đây là việc cuối cùng trong ngày! Viết 1-2 câu ghi nhận trọn vẹn, nhẹ nhàng và khích lệ nghỉ ngơi đúng phong cách.`,
      ].join('\n');

      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: buildDynamicSystemPrompt(vibe, profile),
          temperature: 0.7,
          maxOutputTokens: 180,
        },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (error) {
      console.warn('[aiCompanionService] Gemini praise fallback:', (error as Error).message);
    }
  }

  return buildDynamicCompletionMessage(task.title, remainingCount, profile);
}

export async function chatWithCompanion(
  userMessage: string,
  todayTasks: Task[],
  recentMessages: Pick<ChatMessage, 'role' | 'content'>[],
  aiVibe: string,
  profile?: UserProfileContext
): Promise<string> {
  const vibe = normalizeVibe(aiVibe);
  const client = getGeminiClient();
  const completedTasks = todayTasks.filter((t) => t.isCompleted);
  const pendingTasks = todayTasks.filter((t) => !t.isCompleted);

  const taskSummary =
    todayTasks.length === 0
      ? 'Hôm nay người dùng chưa tạo công việc nào.'
      : [
          `Tổng số việc hôm nay: ${todayTasks.length} (Đã xong: ${completedTasks.length}, Chưa xong: ${pendingTasks.length}).`,
          pendingTasks.length > 0
            ? `Việc chưa xong: ${pendingTasks.map((t) => `"${t.title}" [${t.category}, ${t.priority}${t.dueTime ? `, ${t.dueTime}` : ''}]`).join('; ')}.`
            : 'Tất cả công việc hôm nay đều đã hoàn thành!',
          completedTasks.length > 0
            ? `Việc đã xong: ${completedTasks.map((t) => `"${t.title}"`).join('; ')}.`
            : '',
        ].filter(Boolean).join('\n');

  if (client) {
    try {
      const historyContents = recentMessages.slice(-10).map((msg) => ({
        role: msg.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: msg.content }],
      }));
      historyContents.push({ role: 'user' as const, parts: [{ text: userMessage }] });

      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: historyContents,
        config: {
          systemInstruction: `${buildDynamicSystemPrompt(vibe, profile)}\n${UNTRUSTED_DATA_SYSTEM_RULE}\n\n${wrapUntrustedDocument('tasks_summary', taskSummary)}\nTrả lời súc tích, tinh tế, sát thực tế (dưới 150 từ).`,
          temperature: 0.7,
          maxOutputTokens: 420,
        },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (error) {
      console.warn('[aiCompanionService] Gemini chat fallback:', (error as Error).message);
    }
  }

  const meta = getProfessionMeta(profile);
  const { self, user } = parseAddressingParts(profile);
  const nextTask = pendingTasks.find((t) => t.priority === 'HIGH') ?? pendingTasks[0] ?? null;

  if (!nextTask) {
    return `${self} ghi nhận ${user} đã hoàn tất ${completedTasks.length}/${todayTasks.length} việc hôm nay [${meta.label}]. Nếu muốn thêm kế hoạch mới cứ nhắn ${self} nhé.`;
  }
  return `${self} thấy tiến độ hôm nay đạt ${completedTasks.length}/${todayTasks.length} việc [${meta.label}]. Gợi ý ${user} ưu tiên "${nextTask.title}" trước hoặc nhắn "chia khung giờ hôm nay" để ${self} sắp xếp gọn nhé.`;
}

export async function generateReminderMessage(
  task: Pick<Task, 'title' | 'category' | 'priority'>,
  aiVibe: string,
  profile?: UserProfileContext
): Promise<string> {
  const vibe = normalizeVibe(aiVibe);
  const client = getGeminiClient();

  if (client) {
    try {
      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: `${UNTRUSTED_DATA_SYSTEM_RULE}\nViết 1 câu ngắn (tối đa 25 từ) nhắc bắt đầu việc (${task.category}, ưu tiên ${task.priority}):\n${wrapUntrustedDocument('reminder_task', task.title)}`,
        config: { systemInstruction: buildDynamicSystemPrompt(vibe, profile), temperature: 0.7, maxOutputTokens: 120 },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (err) {
      console.warn('[aiCompanionService] Reminder fallback:', (err as Error).message);
    }
  }
  return buildDynamicFallbackLine('TASK_REMINDER', profile);
}

export async function generateMorningBrief(
  todayCount: number,
  upcomingImportantCount: number,
  aiVibe: string,
  profile?: UserProfileContext
): Promise<string> {
  const vibe = normalizeVibe(aiVibe);
  const client = getGeminiClient();

  if (client) {
    try {
      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: `Chào buổi sáng! Hôm nay có ${todayCount} công việc và ${upcomingImportantCount} sự kiện quan trọng sắp tới. Viết 1-2 câu khởi động điềm tĩnh đúng vai trò người dùng.`,
        config: { systemInstruction: buildDynamicSystemPrompt(vibe, profile), temperature: 0.7, maxOutputTokens: 150 },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (err) {
      console.warn('[aiCompanionService] Morning brief fallback:', (err as Error).message);
    }
  }
  return `${buildDynamicFallbackLine('MORNING_BOOST', profile)} (Hôm nay: ${todayCount} việc · Sắp tới: ${upcomingImportantCount} ngày quan trọng)`;
}

export async function generateEveningWrapup(
  completedCount: number,
  totalCount: number,
  aiVibe: string,
  profile?: UserProfileContext
): Promise<string> {
  const vibe = normalizeVibe(aiVibe);
  const client = getGeminiClient();

  if (client) {
    try {
      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: `Cuối ngày: hoàn thành ${completedCount}/${totalCount} công việc. Viết 1-2 câu tổng kết điềm tĩnh và khuyên nghỉ ngơi.`,
        config: { systemInstruction: buildDynamicSystemPrompt(vibe, profile), temperature: 0.7, maxOutputTokens: 150 },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (err) {
      console.warn('[aiCompanionService] Evening wrapup fallback:', (err as Error).message);
    }
  }
  return `${buildDynamicFallbackLine('ALL_DONE', profile)} (Tổng kết hôm nay: ${completedCount}/${totalCount} việc)`;
}
