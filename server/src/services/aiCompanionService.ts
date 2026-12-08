import { GoogleGenAI } from '@google/genai';
import type { ChatMessage, Task } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { AIVibe } from '../schemas/apiSchemas';
import {
  buildDynamicSystemPrompt,
  buildOfflineTimeBlockPlan,
  getProfessionMeta,
  type UserProfileContext,
} from './aiPersonas';

const MODEL_NAME = 'gemini-2.5-flash';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function normalizeVibe(vibe?: string): AIVibe {
  return vibe === 'GYMER_BRO' ? 'GYMER_BRO' : 'IT_CODER';
}

async function pickFallbackQuote(vibe: AIVibe, context: string): Promise<string> {
  const quotes = await prisma.motivationQuote.findMany({ where: { vibe, context } });
  if (quotes.length > 0) {
    return quotes[Math.floor(Math.random() * quotes.length)].content;
  }
  const anyVibeQuotes = await prisma.motivationQuote.findMany({ where: { vibe } });
  if (anyVibeQuotes.length > 0) {
    return anyVibeQuotes[Math.floor(Math.random() * anyVibeQuotes.length)].content;
  }
  return vibe === 'GYMER_BRO'
    ? 'Quá cháy chiến hữu ơi! Giữ vững kỷ luật và chinh phục thêm 1 rep cuối nào!'
    : 'Compile thành công rồi bro! Giữ nhịp độ này để bứt phá mục tiêu hôm nay nhé!';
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
        `Người dùng vừa hoàn thành công việc: "${task.title}" (nhóm: ${task.category}, ưu tiên: ${task.priority}).`,
        remainingCount > 0
          ? `Còn ${remainingCount} việc chưa xong trong ngày. Viết đúng 1-2 câu khen ngợi đúng chất nghề nghiệp và cổ vũ làm tiếp.`
          : `Đây là việc cuối cùng trong ngày! Viết 1-2 câu chúc mừng bùng nổ đúng chất nghề nghiệp.`,
      ].join('\n');

      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: buildDynamicSystemPrompt(vibe, profile),
          temperature: 0.85,
          maxOutputTokens: 200,
        },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (error) {
      console.warn('[aiCompanionService] Gemini praise fallback:', (error as Error).message);
    }
  }

  const context = remainingCount === 0 ? 'ALL_DONE' : 'TASK_COMPLETED';
  const quote = await pickFallbackQuote(vibe, context);
  const meta = getProfessionMeta(profile);
  const tail =
    remainingCount > 0
      ? `Còn ${remainingCount} đầu việc nữa trong khung giờ [${meta.label}], chiến tiếp nhé!`
      : `Toàn bộ backlog hôm nay đã hoàn tất gọn gàng, nghỉ ngơi thôi!`;
  return `Xử lý xong "${task.title}"! ${quote} ${tail}`;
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
            ? `Việc chưa xong: ${pendingTasks
                .map((t) => `"${t.title}" [${t.category}, ${t.priority}${t.dueTime ? `, ${t.dueTime}` : ''}]`)
                .join('; ')}.`
            : 'Tất cả công việc hôm nay đều đã hoàn thành!',
          completedTasks.length > 0
            ? `Việc đã xong: ${completedTasks.map((t) => `"${t.title}"`).join('; ')}.`
            : '',
        ]
          .filter(Boolean)
          .join('\n');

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
          systemInstruction: `${buildDynamicSystemPrompt(vibe, profile)}\n\nNgữ cảnh công việc hôm nay:\n${taskSummary}\nTrả lời súc tích, sát thực tế (dưới 150 từ).`,
          temperature: 0.75,
          maxOutputTokens: 420,
        },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (error) {
      console.warn('[aiCompanionService] Gemini chat fallback:', (error as Error).message);
    }
  }

  const lower = userMessage.toLowerCase();
  const wantsSchedule =
    /lịch|khung giờ|time.?block|ưu tiên|sắp xếp|sprint|pomodoro|srs|concept|blocker|chia/.test(
      lower
    );

  if (wantsSchedule) {
    return buildOfflineTimeBlockPlan(
      pendingTasks,
      completedTasks.length,
      todayTasks.length,
      profile
    );
  }

  const context =
    todayTasks.length > 0 && pendingTasks.length === 0 ? 'ALL_DONE' : 'MORNING_BOOST';
  const quote = await pickFallbackQuote(vibe, context);
  const meta = getProfessionMeta(profile);
  const nextTask =
    pendingTasks.find((t) => t.priority === 'HIGH') ?? pendingTasks[0] ?? null;

  if (!nextTask) {
    return `${quote} [${meta.label}] Bạn đã hoàn tất ${completedTasks.length}/${todayTasks.length} việc hôm nay. Muốn lên kế hoạch thêm đầu việc mới không?`;
  }
  return `${quote} [${meta.label}] Tiến độ ${completedTasks.length}/${todayTasks.length} việc. Gợi ý ưu tiên "${nextTask.title}" (${nextTask.priority}) trước hoặc hỏi mình "chia khung giờ hôm nay" để lên Time-blocking nhé!`;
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
        contents: `Viết 1 câu ngắn (tối đa 25 từ) nhắc bắt đầu việc "${task.title}" (${task.category}, ưu tiên ${task.priority}).`,
        config: {
          systemInstruction: buildDynamicSystemPrompt(vibe, profile),
          temperature: 0.85,
          maxOutputTokens: 120,
        },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (err) {
      console.warn('[aiCompanionService] Reminder fallback:', (err as Error).message);
    }
  }
  return pickFallbackQuote(vibe, 'TASK_REMINDER');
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
        contents: `Chào buổi sáng! Hôm nay có ${todayCount} công việc và ${upcomingImportantCount} sự kiện quan trọng sắp tới. Viết 1-2 câu khởi động đúng chất nghề nghiệp.`,
        config: {
          systemInstruction: buildDynamicSystemPrompt(vibe, profile),
          temperature: 0.85,
          maxOutputTokens: 150,
        },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (err) {
      console.warn('[aiCompanionService] Morning brief fallback:', (err as Error).message);
    }
  }
  const quote = await pickFallbackQuote(vibe, 'MORNING_BOOST');
  return `${quote} (Hôm nay: ${todayCount} việc · Sắp tới: ${upcomingImportantCount} ngày quan trọng)`;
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
        contents: `Cuối ngày: hoàn thành ${completedCount}/${totalCount} công việc. Viết 1-2 câu tổng kết và động viên nghỉ ngơi.`,
        config: {
          systemInstruction: buildDynamicSystemPrompt(vibe, profile),
          temperature: 0.85,
          maxOutputTokens: 150,
        },
      });
      const text = response.text?.trim();
      if (text) return text;
    } catch (err) {
      console.warn('[aiCompanionService] Evening wrapup fallback:', (err as Error).message);
    }
  }
  const quote = await pickFallbackQuote(vibe, 'ALL_DONE');
  return `${quote} (Tổng kết hôm nay: ${completedCount}/${totalCount} công việc)`;
}
