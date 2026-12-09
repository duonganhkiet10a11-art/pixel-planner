import dns from 'node:dns/promises';
import net from 'node:net';

export interface WebSourceMeta {
  url: string;
  domain: string;
  title: string;
  via: 'firecrawl' | 'builtin' | 'local-rag' | 'error';
  snippet?: string;
}

export interface WebSourceDoc extends WebSourceMeta {
  markdown: string;
  error?: string;
}

const MAX_URLS_PER_TURN = 3;
const MAX_MARKDOWN_CHARS = 2600;
const MAX_HTML_BYTES = 1_200_000;

export function extractHttpUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"'`)\]]+/gi) ?? [];
  const unique: string[] = [];
  for (const raw of matches) {
    const clean = raw.replace(/[.,;:!?]+$/, '');
    if (clean && !unique.includes(clean)) unique.push(clean);
    if (unique.length >= MAX_URLS_PER_TURN) break;
  }
  return unique;
}

function isPrivateIpAddress(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '');
  if (net.isIPv4(clean)) {
    const [a, b] = clean.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    const lower = clean.toLowerCase();
    return lower === '::1' || lower === '::' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80');
  }
  return true;
}

export async function isSafePublicUrl(rawUrl: string): Promise<{ ok: true; url: URL } | { ok: false; reason: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: 'URL không hợp lệ' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Chỉ hỗ trợ HTTP/HTTPS' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Đã chặn URL chứa thông tin xác thực nhúng' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') || host === 'metadata.google.internal') {
    return { ok: false, reason: 'Đã chặn địa chỉ nội bộ (SSRF protection)' };
  }
  if (net.isIP(host)) {
    if (isPrivateIpAddress(host)) return { ok: false, reason: 'Đã chặn IP nội bộ (SSRF protection)' };
    return { ok: true, url: parsed };
  }
  try {
    const resolved = await dns.lookup(host, { all: true });
    if (resolved.length === 0 || resolved.some((r) => isPrivateIpAddress(r.address))) {
      return { ok: false, reason: 'Tên miền trỏ về IP nội bộ (SSRF protection)' };
    }
  } catch {
    return { ok: false, reason: 'Không phân giải được tên miền' };
  }
  return { ok: true, url: parsed };
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function htmlToCleanMarkdown(html: string): { title: string; markdown: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeHtmlEntities((titleMatch?.[1] ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());

  let body = html
    .replace(/<(script|style|noscript|svg|iframe|nav|footer|aside)[^>]*>[\s\S]*?<\/\1>/gi, '\n')
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<(?:p|div|section|article|tr|br)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  body = decodeHtmlEntities(body)
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { title, markdown: body.slice(0, MAX_MARKDOWN_CHARS) };
}

async function fetchViaFirecrawl(url: string, apiKey: string, signal?: AbortSignal): Promise<WebSourceDoc | null> {
  const reqSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000);
  const res = await fetch('https://api.firecrawl.dev/v1/scrape', {
    method: 'POST',
    signal: reqSignal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ url, formats: ['markdown'], onlyMainContent: true }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { success?: boolean; data?: { markdown?: string; metadata?: { title?: string } } };
  const md = json.data?.markdown?.trim();
  if (!json.success || !md) return null;
  const domain = new URL(url).hostname.replace(/^www\./, '');
  const title = json.data?.metadata?.title?.trim() || domain;
  return {
    url,
    domain,
    title,
    via: 'firecrawl',
    snippet: md.replace(/\s+/g, ' ').slice(0, 140),
    markdown: md.slice(0, MAX_MARKDOWN_CHARS),
  };
}

async function fetchWithSafeRedirects(startUrl: string, signal?: AbortSignal): Promise<Response> {
  let currentUrl = startUrl;
  const maxRedirects = 3;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const check = await isSafePublicUrl(currentUrl);
    if (!check.ok) {
      throw new Error(check.reason);
    }
    const reqSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(8_500)]) : AbortSignal.timeout(8_500);
    const res = await fetch(check.url.toString(), {
      signal: reqSignal,
      redirect: 'manual',
      headers: {
        'User-Agent': 'PixelPlanner-Research/1.0 (+https://pixelplanner.app)',
        Accept: 'text/html,text/plain,application/xhtml+xml',
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) throw new Error('Redirect thiếu Location header');
      currentUrl = new URL(loc, check.url).toString();
      continue;
    }
    return res;
  }
  throw new Error('Đã chặn chuỗi chuyển hướng (redirect) vượt quá giới hạn');
}

async function fetchViaBuiltin(url: string, signal?: AbortSignal): Promise<WebSourceDoc> {
  const parsed = new URL(url);
  const domain = parsed.hostname.replace(/^www\./, '');
  const res = await fetchWithSafeRedirects(url, signal);
  if (!res.ok) {
    return { url, domain, title: domain, via: 'error', markdown: '', error: `HTTP ${res.status}` };
  }
  const ctype = res.headers.get('content-type') || '';
  if (!/text\/html|text\/plain|application\/xhtml|markdown/i.test(ctype)) {
    return { url, domain, title: domain, via: 'error', markdown: '', error: `Định dạng không hỗ trợ (${ctype.split(';')[0]})` };
  }
  const raw = (await res.text()).slice(0, MAX_HTML_BYTES);
  const parsedDoc = /text\/plain|markdown/i.test(ctype)
    ? { title: domain, markdown: raw.slice(0, MAX_MARKDOWN_CHARS) }
    : htmlToCleanMarkdown(raw);
  const cleanTitle = parsedDoc.title || domain;
  return {
    url,
    domain,
    title: cleanTitle,
    via: 'builtin',
    snippet: parsedDoc.markdown.replace(/\s+/g, ' ').slice(0, 140),
    markdown: parsedDoc.markdown,
  };
}

export async function fetchWebSources(urls: string[], signal?: AbortSignal): Promise<WebSourceDoc[]> {
  const firecrawlKey = process.env.FIRECRAWL_API_KEY?.trim();
  return Promise.all(
    urls.slice(0, MAX_URLS_PER_TURN).map(async (rawUrl): Promise<WebSourceDoc> => {
      const check = await isSafePublicUrl(rawUrl);
      if (!check.ok) {
        return { url: rawUrl, domain: 'blocked', title: rawUrl, via: 'error', markdown: '', error: check.reason };
      }
      try {
        if (firecrawlKey) {
          const fc = await fetchViaFirecrawl(check.url.toString(), firecrawlKey, signal).catch(() => null);
          if (fc) return fc;
        }
        return await fetchViaBuiltin(check.url.toString(), signal);
      } catch (err) {
        return {
          url: rawUrl,
          domain: check.url.hostname.replace(/^www\./, ''),
          title: check.url.hostname,
          via: 'error',
          markdown: '',
          error: err instanceof Error ? err.message : 'Không đọc được trang web',
        };
      }
    })
  );
}

export function buildWebSourcesSystemSection(sources: WebSourceDoc[]): string {
  const blocks = sources.map((s, idx) =>
    s.via === 'error'
      ? `[Nguồn ${idx + 1}: ${s.url}] — Lỗi truy cập: ${s.error}`
      : `[Nguồn ${idx + 1}: ${s.title} (${s.url}) | via ${s.via}]\n${s.markdown}`
  );
  return [
    '=== NGUỒN WEB RESEARCH ĐÃ TRÍCH XUẤT ===',
    blocks.join('\n\n'),
    '=== QUY TẮC TRÌNH BÀY CHUẨN PERPLEXITY ===',
    '- Đi thẳng vào câu trả lời cốt lõi ngay câu đầu tiên (không rào đón).',
    '- Trình bày 3 phần rõ ràng: **### Tóm tắt cốt lõi**, **### Phân tích / So sánh**, **### Kế hoạch hành động**.',
    '- Trong mục **Kế hoạch hành động**, liệt kê các đầu việc bằng checklist `- [ ] <Tên việc ngắn gọn> (HH:mm)` để người dùng có thể bấm "Thêm tất cả vào lịch".',
  ].join('\n');
}

export function buildOfflineWebResearchReply(sources: WebSourceDoc[], companionName: string): string {
  const okSources = sources.filter((s) => s.via !== 'error' && s.markdown.trim().length > 0);
  if (okSources.length === 0) {
    return `${companionName} chưa thể đọc trực tiếp nội dung từ link vừa gửi (${sources.map((s) => s.error || s.domain).join(', ')}). Bạn có thể dán đoạn văn bản hoặc đính kèm file .docx/.xlsx để mình phân tích ngay.`;
  }
  const summaryBullets = okSources.map((s) => `- **${s.title}** (${s.domain}): ${s.snippet}...`);
  const actionBullets = okSources.slice(0, 3).map((s, idx) => `- [ ] Đọc sâu & chắt lọc ý chính từ ${s.domain} (${idx === 0 ? '09:00' : idx === 1 ? '10:30' : '14:30'})`);
  return [
    `### Tóm tắt cốt lõi từ ${okSources.length} nguồn web`,
    ...summaryBullets,
    '',
    '### Kế hoạch hành động',
    ...actionBullets,
  ].join('\n');
}
