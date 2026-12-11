/** Convert any API error payload / thrown value into natural Vietnamese. Never exposes raw JSON. */

const FIELD_VI: Record<string, string> = {
  code: 'Mã xác thực', email: 'Email', password: 'Mật khẩu', title: 'Tiêu đề', message: 'Nội dung tin nhắn',
};

interface RawIssue { code?: string; minimum?: number; maximum?: number; origin?: string; path?: unknown[]; message?: string }

function issueToVi(issue: RawIssue): string {
  const key = [...(issue.path ?? [])].reverse().find((p) => typeof p === 'string') as string | undefined;
  const label = key ? FIELD_VI[key] ?? `Trường "${key}"` : 'Dữ liệu';
  switch (issue.code) {
    case 'too_small':
      return issue.minimum && issue.minimum > 1 ? `${label} phải có ít nhất ${issue.minimum} ký tự.` : `${label} không được để trống.`;
    case 'too_big':
      return `${label} không được vượt quá ${issue.maximum} ký tự.`;
    case 'invalid_type': return `Thiếu hoặc sai định dạng: ${label}.`;
    case 'invalid_format': case 'invalid_string': return `${label} không đúng định dạng.`;
    default:
      return issue.message && /[à-ỹ]/i.test(issue.message) ? issue.message : `${label} không hợp lệ. Vui lòng kiểm tra lại.`;
  }
}

function looksLikeJson(s: string): boolean {
  return /^\s*[\[{]/.test(s);
}

function fromUnknown(value: unknown): string | null {
  if (typeof value === 'string') {
    const text = value.trim();
    if (!text) return null;
    if (looksLikeJson(text)) {
      try { return fromUnknown(JSON.parse(text)); } catch { return null; }
    }
    return /^validation error$/i.test(text) ? null : text;
  }
  if (Array.isArray(value)) {
    const lines = value.map((v) => (v && typeof v === 'object' && 'message' in (v as object) && 'code' in (v as object)
      ? issueToVi(v as RawIssue)
      : fromUnknown(v))).filter((x): x is string => Boolean(x));
    return lines.length ? Array.from(new Set(lines)).join(' ') : null;
  }
  if (value && typeof value === 'object') {
    const o = value as { error?: unknown; message?: unknown; details?: unknown };
    if (Array.isArray(o.details) && o.details.length) {
      const first = o.details[0] as { message?: unknown } | undefined;
      // Server already returns Vietnamese `message` per detail; fall back to translating raw issues.
      if (first && typeof first.message === 'string' && 'field' in (first as object)) {
        return Array.from(new Set((o.details as Array<{ message: string }>).map((d) => d.message))).join(' ');
      }
      const fromDetails = fromUnknown(o.details);
      if (fromDetails) return fromDetails;
    }
    return fromUnknown(o.error) ?? fromUnknown(o.message);
  }
  return null;
}

export function toVietnameseError(value: unknown, fallback = 'Có lỗi xảy ra. Vui lòng thử lại.'): string {
  if (value instanceof Error) return fromUnknown(value.message) ?? fallback;
  return fromUnknown(value) ?? fallback;
}

/** Read an error body from a failed Response safely. */
export async function readApiError(res: Response, fallback?: string): Promise<string> {
  let body: unknown = null;
  try { body = await res.clone().json(); } catch { /* non-JSON body */ }
  const statusFallback =
    fallback ??
    (res.status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.'
      : res.status >= 500 ? 'Máy chủ đang bận. Vui lòng thử lại sau.'
      : 'Yêu cầu không hợp lệ. Vui lòng kiểm tra lại thông tin.');
  return toVietnameseError(body, statusFallback);
}
