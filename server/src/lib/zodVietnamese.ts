import { ZodError, type ZodIssue } from 'zod';

const FIELD_LABELS: Record<string, string> = {
  code: 'Mã xác thực',
  confirmText: 'Nội dung xác nhận',
  title: 'Tiêu đề',
  description: 'Mô tả',
  dueDate: 'Ngày hạn',
  dueTime: 'Giờ hạn',
  email: 'Email',
  password: 'Mật khẩu',
  message: 'Nội dung tin nhắn',
  content: 'Nội dung',
  label: 'Nhãn',
  requestId: 'Mã yêu cầu',
  sessionId: 'Phiên trò chuyện',
  name: 'Tên',
  workStartHour: 'Giờ bắt đầu ca',
  workEndHour: 'Giờ kết thúc ca',
  scheduledTime: 'Khung giờ',
  durationMinutes: 'Thời lượng (phút)',
  localAiUrl: 'Địa chỉ AI Local',
  apiKey: 'API Key',
};

function fieldLabel(path: ReadonlyArray<PropertyKey>): string {
  const key = path.filter((p) => typeof p === 'string').pop() as string | undefined;
  if (!key) return 'Dữ liệu';
  return FIELD_LABELS[key] ?? `Trường "${key}"`;
}

/** Translate a single Zod issue to natural Vietnamese. */
export function issueToVietnamese(issue: ZodIssue): string {
  const label = fieldLabel(issue.path);
  const i = issue as unknown as Record<string, unknown>;
  switch (issue.code as string) {
    case 'too_small': {
      const min = Number(i.minimum);
      if (i.origin === 'string') return min <= 1 ? `${label} không được để trống.` : `${label} phải có ít nhất ${min} ký tự.`;
      if (i.origin === 'array') return `${label} cần có ít nhất ${min} mục.`;
      return `${label} phải lớn hơn hoặc bằng ${min}.`;
    }
    case 'too_big': {
      const max = Number(i.maximum);
      if (i.origin === 'string') return `${label} không được dài quá ${max} ký tự.`;
      if (i.origin === 'array') return `${label} chỉ được tối đa ${max} mục.`;
      return `${label} phải nhỏ hơn hoặc bằng ${max}.`;
    }
    case 'invalid_type':
      return i.input === undefined || /received undefined/i.test(issue.message)
        ? `Thiếu thông tin bắt buộc: ${label}.`
        : `${label} không đúng định dạng.`;
    case 'invalid_format':
      return `${label} không đúng định dạng.`;
    case 'invalid_value':
    case 'invalid_enum_value':
      return `${label} có giá trị không hợp lệ.`;
    case 'invalid_union':
      return `${label} không hợp lệ.`;
    case 'unrecognized_keys':
      return 'Yêu cầu chứa trường không được hỗ trợ.';
    case 'not_multiple_of':
    case 'invalid_string':
      return `${label} không đúng định dạng.`;
    default:
      // Custom messages written in Vietnamese pass through; English fallbacks get a generic sentence.
      return /[à-ỹ]/i.test(issue.message) ? issue.message : `${label} không hợp lệ. Vui lòng kiểm tra lại.`;
  }
}

export function zodErrorToVietnamese(err: ZodError): { message: string; details: Array<{ field: string; message: string }> } {
  const details = err.issues.map((issue) => ({
    field: issue.path.map(String).join('.'),
    message: issueToVietnamese(issue),
  }));
  const unique = Array.from(new Set(details.map((d) => d.message)));
  return { message: unique.join(' '), details };
}

/** Safe, user-facing message for any thrown value — never leaks raw JSON arrays. */
export function toUserMessage(err: unknown, fallback: string): string {
  if (err instanceof ZodError) return zodErrorToVietnamese(err).message;
  if (err instanceof Error) {
    const msg = err.message.trim();
    if (!msg || /^\s*[\[{]/.test(msg)) return fallback;
    return msg;
  }
  return fallback;
}
