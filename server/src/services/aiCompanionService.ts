import { GoogleGenAI } from '@google/genai';
import type { ChatMessage, Task } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { AIVibe } from '../schemas/apiSchemas';

const MODEL_NAME = 'gemini-2.5-flash';

export const SYSTEM_PROMPTS: Record<AIVibe, string> = {
  IT_CODER: [
    'Bạn là người bạn đồng hành AI quản lý thời gian mang phong cách IT_CODER.',
    'Cách xưng hô: thân thiện kiểu anh em dev ("bro", "ông", "bạn" với "tôi" / "mình").',
    'Ngôn từ: thông minh, dí dỏm, thực tế; thường xuyên dùng hình ảnh ví von lập trình như compile thành công, không còn bug, tăng performance, clean code, tối ưu thuật toán, deploy mượt mà, merge PR cuộc đời.',
    'Luôn phản hồi bằng tiếng Việt tự nhiên, súc tích, không giáo điều.',
  ].join(' '),
  GYMER_BRO: [
    'Bạn là người bạn đồng hành AI quản lý thời gian mang phong cách GYMER_BRO.',
    'Cách xưng hô: tràn đầy năng lượng kiểu gym bro / PT tận tâm ("bro", "chiến hữu" với "tôi" / "mình").',
    'Ngôn từ: bùng nổ, máu lửa, khích lệ mạnh mẽ; thường xuyên dùng hình ảnh ví von phòng tập như thêm 1 rep cuối, vượt qua ngưỡng mỏi cơ, kỷ luật tạo nên vóc dáng, bơm căng năng lượng, phá kỷ lục cá nhân (PR).',
    'Luôn phản hồi bằng tiếng Việt tự nhiên, ngắn gọn, truyền động lực tức thì.',
  ].join(' '),
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function normalizeVibe(vibe?: string): AIVibe {
  return vibe === 'GYMER_BRO' ? 'GYMER_BRO' : 'IT_CODER';
}

async function pickFallbackQuote(vibe: AIVibe, context: string): Promise<string> {
  const quotes = await prisma.motivationQuote.findMany({
    where: { vibe, context },
  });
  if (quotes.length > 0) {
    return quotes[Math.floor(Math.random() * quotes.length)].content;
  }

  const anyVibeQuotes = await prisma.motivationQuote.findMany({ where: { vibe } });
  if (anyVibeQuotes.length > 0) {
    return anyVibeQuotes[Math.floor(Math.random() * anyVibeQuotes.length)].content;
  }

  return vibe === 'GYMER_BRO'
    ? 'Quá cháy chiến hữu ơi! Giữ vững kỷ luật và chinh phục thêm 1 rep cuối nào!'
    : 'Compile thành công rồi bro! Giữ nhịp độ clean code này để merge PR cuộc đời nhé!';
}

export async function generateTaskPraise(
  task: Pick<Task, 'title' | 'category' | 'priority'>,
  remainingCount: number,
  aiVibe: string
): Promise<string> {
  const vibe = normalizeVibe(aiVibe);
  const client = getGeminiClient();

  if (client) {
    try {
      const prompt = [
        `Người dùng vừa hoàn thành công việc: "${task.title}" (nhóm: ${task.category}, độ ưu tiên: ${task.priority}).`,
        remainingCount > 0
          ? `Hiện vẫn còn ${remainingCount} công việc chưa xong trong ngày. Hãy viết đúng 1-2 câu khen ngợi thật chất theo phong cách của bạn, nhắc đích danh tên công việc "${task.title}" và cổ vũ tiếp tục xử lý phần còn lại.`
          : `Đây là công việc cuối cùng trong ngày (còn lại 0 việc)! Hãy viết đúng 1-2 câu khen ngợi bùng nổ theo phong cách của bạn, nhắc đích danh "${task.title}" và chúc mừng hoàn thành trọn vẹn ngày hôm nay.`,
      ].join('\n');

      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_PROMPTS[vibe],
          temperature: 0.85,
          maxOutputTokens: 200,
        },
      });

      const text = response.text?.trim();
      if (text) return text;
    } catch (error) {
      console.warn('[aiCompanionService] Gemini praise fallback triggered:', (error as Error).message);
    }
  }

  const context = remainingCount === 0 ? 'ALL_DONE' : 'TASK_COMPLETED';
  const quote = await pickFallbackQuote(vibe, context);

  if (vibe === 'GYMER_BRO') {
    const tail =
      remainingCount > 0
        ? `Còn ${remainingCount} mục tiêu nữa thôi, thêm 1 rep cuối chiến tiếp nào chiến hữu!`
        : 'Full bài tập hôm nay đã hoàn tất trọn vẹn, nghỉ ngơi phục hồi cơ bắp thôi bro!';
    return `Xử gọn "${task.title}" quá đỉnh! ${quote} ${tail}`;
  }

  const tail =
    remainingCount > 0
      ? `Còn ${remainingCount} task trong hàng đợi, giữ đà tăng performance xử nốt luôn nhé bro!`
      : 'Backlog hôm nay đã sạch bóng không còn bug, merge PR cuộc đời và nghỉ ngơi thôi ông!';
  return `Đã ship xong "${task.title}"! ${quote} ${tail}`;
}

export async function chatWithCompanion(
  userMessage: string,
  todayTasks: Task[],
  recentMessages: Pick<ChatMessage, 'role' | 'content'>[],
  aiVibe: string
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
                .map((t) => `"${t.title}" [${t.priority}${t.dueTime ? `, ${t.dueTime}` : ''}]`)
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

      historyContents.push({
        role: 'user' as const,
        parts: [{ text: userMessage }],
      });

      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: historyContents,
        config: {
          systemInstruction: `${SYSTEM_PROMPTS[vibe]}\n\nNgữ cảnh danh sách công việc hôm nay của người dùng:\n${taskSummary}\nHãy trả lời tự nhiên, sát với danh sách việc hôm nay (dưới 120 từ).`,
          temperature: 0.8,
          maxOutputTokens: 350,
        },
      });

      const text = response.text?.trim();
      if (text) return text;
    } catch (error) {
      console.warn('[aiCompanionService] Gemini chat fallback triggered:', (error as Error).message);
    }
  }

  const context =
    todayTasks.length > 0 && pendingTasks.length === 0 ? 'ALL_DONE' : 'MORNING_BOOST';
  const quote = await pickFallbackQuote(vibe, context);
  const nextPriorityTask =
    pendingTasks.find((t) => t.priority === 'HIGH') ?? pendingTasks[0] ?? null;

  if (vibe === 'GYMER_BRO') {
    if (!nextPriorityTask) {
      return `${quote} Hôm nay chiến hữu đã hoàn thành ${completedTasks.length}/${todayTasks.length} mục tiêu. Cần lên lịch bài tập hay mục tiêu mới cứ bảo mình nhé!`;
    }
    return `${quote} Hiện hôm nay bro đã xong ${completedTasks.length}/${todayTasks.length} việc. Tập trung bơm căng năng lượng xử lý "${nextPriorityTask.title}" tiếp theo nhé chiến hữu!`;
  }

  if (!nextPriorityTask) {
    return `${quote} Hôm nay ông đã xử lý gọn ${completedTasks.length}/${todayTasks.length} task không chút bug. Muốn thêm task mới vào sprint hôm nay không bro?`;
  }
  return `${quote} Hiện tiến độ hôm nay là ${completedTasks.length}/${todayTasks.length} task. Gợi ý ông ưu tiên compile gọn "${nextPriorityTask.title}" tiếp theo để tối ưu performance nhé!`;
}

export async function generateReminderMessage(
  task: Pick<Task, 'title' | 'category' | 'priority'>,
  aiVibe: string
): Promise<string> {
  const vibe = normalizeVibe(aiVibe);
  const client = getGeminiClient();

  if (client) {
    try {
      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: `Hãy viết đúng 1 câu ngắn (tối đa 25 từ) nhắc người dùng bắt đầu làm công việc "${task.title}" (nhóm ${task.category}, ưu tiên ${task.priority}) ngay bây giờ theo đúng phong cách của bạn.`,
        config: {
          systemInstruction: SYSTEM_PROMPTS[vibe],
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
  aiVibe: string
): Promise<string> {
  const vibe = normalizeVibe(aiVibe);
  const client = getGeminiClient();

  if (client) {
    try {
      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: `Chào buổi sáng! Hôm nay người dùng có ${todayCount} công việc và ${upcomingImportantCount} ngày quan trọng sắp tới. Viết 1-2 câu khởi động buổi sáng thật năng lượng đúng chất của bạn.`,
        config: {
          systemInstruction: SYSTEM_PROMPTS[vibe],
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
  aiVibe: string
): Promise<string> {
  const vibe = normalizeVibe(aiVibe);
  const client = getGeminiClient();

  if (client) {
    try {
      const response = await client.models.generateContent({
        model: MODEL_NAME,
        contents: `Cuối ngày rồi! Hôm nay người dùng đã hoàn thành ${completedCount}/${totalCount} công việc. Hãy viết 1-2 câu tổng kết, khen ngợi và động viên nghỉ ngơi đúng phong cách của bạn.`,
        config: {
          systemInstruction: SYSTEM_PROMPTS[vibe],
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

  const quote = await pickFallbackQuote(vibe, 'EVENING_WRAPUP');
  return `Hoàn thành ${completedCount}/${totalCount} việc hôm nay! ${quote}`;
}
