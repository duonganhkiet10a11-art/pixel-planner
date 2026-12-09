import fs from 'node:fs';
import { probeLocalModels } from './localModelDiscovery';

export interface VisionSuggestedTask {
  title: string;
  startTime?: string;
  durationMinutes?: number;
  priority?: 'low' | 'medium' | 'high';
  note?: string;
}

export interface LocalVisionResult {
  ok: boolean;
  modelUsed: string | null;
  engine: 'ollama' | 'lmstudio' | null;
  markdown: string;
  suggestedTasks: VisionSuggestedTask[];
}

function rewriteLoopback(url: string): string {
  if (fs.existsSync('/.dockerenv')) {
    return url.replace(/^http:\/\/(127\.0\.0\.1|localhost)(?=[:/]|$)/i, 'http://host.docker.internal');
  }
  return url;
}

function parseSuggestedTasksFromVisionReply(text: string): VisionSuggestedTask[] {
  const tasks: VisionSuggestedTask[] = [];
  const jsonMatch = text.match(/```json\s*([\s\S]*?)```/i);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1]) as { tasks?: VisionSuggestedTask[] } | VisionSuggestedTask[];
      const arr = Array.isArray(parsed) ? parsed : parsed.tasks;
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (item?.title?.trim()) {
            tasks.push({
              title: item.title.trim(),
              startTime: item.startTime,
              durationMinutes: Number(item.durationMinutes) || 45,
              priority: item.priority === 'high' || item.priority === 'low' ? item.priority : 'medium',
              note: item.note,
            });
          }
        }
      }
    } catch {
      // fall through
    }
  }
  if (tasks.length > 0) return tasks;

  for (const line of text.split('\n')) {
    const bullet = line.trim().match(/^[-*\d.]+\s+\*{0,2}([^(*\n]+?)\*{0,2}(?:\s*\((\d{1,2}:\d{2})\s*[-–]?\s*(\d{1,2}:\d{2})?\))?$/);
    if (bullet && bullet[1]?.trim().length >= 3) {
      tasks.push({
        title: bullet[1].trim(),
        startTime: bullet[2] ? bullet[2].padStart(5, '0') : undefined,
        durationMinutes: 45,
        priority: 'medium',
      });
    }
  }
  return tasks.slice(0, 12);
}

export async function parseScheduleImageLocally(
  imageBuffer: Buffer,
  mimeType: string,
  userHint = '',
  customLocalUrl?: string
): Promise<LocalVisionResult> {
  const discovery = await probeLocalModels(customLocalUrl);
  const visionModel = discovery.visionModels.find((m) => m.provider === 'ollama' || m.provider === 'lmstudio');

  if (!visionModel) {
    return {
      ok: false,
      modelUsed: null,
      engine: null,
      suggestedTasks: [],
      markdown: [
        '### Chưa phát hiện model Vision nội bộ trên máy',
        'Ảnh của bạn **vẫn được giữ an toàn 100% cục bộ** (không gửi lên Cloud).',
        '',
        'Để đọc thời khóa biểu / ảnh chụp màn hình ngoại tuyến, hãy chạy một trong các lệnh sau trên máy:',
        '- `ollama pull qwen2.5-vl:7b` *(khuyên dùng cho tiếng Việt)*',
        '- `ollama pull minicpm-v` *(nhẹ, đọc chữ ảnh nét)*',
        '- `ollama pull llava`',
      ].join('\n'),
    };
  }

  const base64 = imageBuffer.toString('base64');
  const prompt = [
    'Bạn là trợ lý phân tích thời khóa biểu và ghi chú công việc từ ảnh chụp (chạy 100% cục bộ).',
    'Hãy đọc kỹ ảnh đính kèm, trích xuất mọi đầu việc, lịch học, cuộc họp hoặc deadline thành danh sách tiếng Việt rõ ràng:',
    '- Ghi dạng bullet `- **Tên việc** (HH:mm)` nếu có giờ.',
    '- Cuối câu trả lời, xuất thêm 1 khối JSON chuẩn ```json {"tasks":[{"title":"...","startTime":"HH:mm","durationMinutes":45,"priority":"medium"}]} ```.',
    userHint ? `Yêu cầu bổ sung của người dùng: ${userHint}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    if (visionModel.provider === 'ollama') {
      const origin = visionModel.endpoint.replace(/\/v1\/?$/, '');
      const res = await fetch(rewriteLoopback(`${origin}/api/chat`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: visionModel.id,
          stream: false,
          messages: [{ role: 'user', content: prompt, images: [base64] }],
        }),
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) throw new Error(`Ollama vision status ${res.status}`);
      const data = (await res.json()) as { message?: { content?: string } };
      const text = data.message?.content?.trim() || 'Đã đọc ảnh nhưng chưa trích xuất được đầu việc rõ ràng.';
      return {
        ok: true,
        modelUsed: visionModel.id,
        engine: 'ollama',
        markdown: text.replace(/```json[\s\S]*?```/i, '').trim() || text,
        suggestedTasks: parseSuggestedTasksFromVisionReply(text),
      };
    }

    const res = await fetch(rewriteLoopback(`${visionModel.endpoint}/chat/completions`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: visionModel.id,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(45000),
    });
    if (!res.ok) throw new Error(`LM Studio vision status ${res.status}`);
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = data.choices?.[0]?.message?.content?.trim() || 'Đã đọc ảnh nhưng chưa trích xuất được nội dung.';
    return {
      ok: true,
      modelUsed: visionModel.id,
      engine: 'lmstudio',
      markdown: text.replace(/```json[\s\S]*?```/i, '').trim() || text,
      suggestedTasks: parseSuggestedTasksFromVisionReply(text),
    };
  } catch (err) {
    return {
      ok: false,
      modelUsed: visionModel.id,
      engine: visionModel.provider === 'ollama' ? 'ollama' : 'lmstudio',
      suggestedTasks: [],
      markdown: `Không thể gọi model Vision nội bộ \`${visionModel.id}\` (${err instanceof Error ? err.message : 'timeout'}). Kiểm tra Ollama/LM Studio đang chạy trên máy.`,
    };
  }
}
