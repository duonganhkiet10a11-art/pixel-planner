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
const MAX_MARKDOWN_CHARS = 3200;
const MAX_HTML_BYTES = 1_200_000;
const CHROME_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export function normalizePublicUrl(raw: string): string {
  let clean = raw.trim().replace(/^[<("']+|[>,.;:!?"')\]`]+$/g, '');
  clean = clean.replace(/^(?:https?:\/\/)+/i, (m) =>
    m.toLowerCase().startsWith('http://') ? 'http://' : 'https://'
  );
  if (clean && !/^https?:\/\//i.test(clean) && /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?:[/:?#]|$)/i.test(clean)) {
    clean = `https://${clean}`;
  }
  return clean;
}

export function extractHttpUrls(text: string): string[] {
  const collapsed = text.replace(/(?:https?:\/\/){2,}/gi, (m) =>
    m.toLowerCase().startsWith('http://') ? 'http://' : 'https://'
  );
  const fullMatches = collapsed.match(/https?:\/\/[^\s<>"'`)\]]+/gi) ?? [];
  const bareMatches = collapsed.match(/(?:^|[\s:(])([a-z0-9][a-z0-9-]{0,62}(?:\.[a-z0-9-]{1,63})+\.[a-z]{2,}(?:\/[^\s<>"'`)\]]*)?)/gi) ?? [];
  const unique: string[] = [];
  for (const raw of fullMatches) {
    const clean = normalizePublicUrl(raw);
    if (clean && !unique.includes(clean)) unique.push(clean);
    if (unique.length >= MAX_URLS_PER_TURN) break;
  }
  if (unique.length < MAX_URLS_PER_TURN) {
    for (const rawBare of bareMatches) {
      const stripped = rawBare.replace(/^[\s:(]+/, '');
      if (stripped.includes('@')) continue;
      const clean = normalizePublicUrl(stripped);
      if (clean && !unique.includes(clean)) unique.push(clean);
      if (unique.length >= MAX_URLS_PER_TURN) break;
    }
  }
  return unique;
}

export function isPrivateIpAddress(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, '').replace(/^(?:(?:0+:){5}ffff:|::ffff:)/i, '');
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
    return (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      /^fe[89ab][0-9a-f]/i.test(lower)
    );
  }
  return true;
}

export function isRestrictedLocalAiTarget(rawUrl: string): boolean {
  if (process.env.RENDER !== 'true') {
    // On desktop/self-hosted dev, still block cloud metadata IPs like 169.254.169.254
    try {
      const h = new URL(rawUrl).hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '').toLowerCase();
      return h === '169.254.169.254' || h === 'metadata.google.internal';
    } catch {
      return true;
    }
  }
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return true;
    const h = u.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '').toLowerCase();
    if (!h || h === 'localhost' || h === 'host.docker.internal' || h.endsWith('.local') || h.endsWith('.internal') || h === 'metadata.google.internal') {
      return true;
    }
    if (net.isIP(h) && isPrivateIpAddress(h)) return true;
    return false;
  } catch {
    return true;
  }
}

export function isTrustedFreeLlmEndpoint(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    const h = u.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '').toLowerCase();
    const isDefaultLocal = (h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === 'host.docker.internal') && (u.port === '3002' || !u.port);
    if (isDefaultLocal) return true;
    const allowedOrigin = process.env.FREELLMAPI_ALLOWED_ORIGIN?.trim().toLowerCase();
    return Boolean(allowedOrigin && (u.origin.toLowerCase() === allowedOrigin || h === allowedOrigin));
  } catch {
    return false;
  }
}

export async function readResponseTextBounded(res: Response, maxBytes: number): Promise<string> {
  if (!res.body || typeof res.body.getReader !== 'function') {
    return (await res.text()).slice(0, maxBytes);
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = maxBytes - received;
      if (remaining <= 0) break;
      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining));
        received += remaining;
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
      received += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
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
  const host = parsed.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '').toLowerCase();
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

function extractMetaContent(html: string, attrName: string, attrValue: string): string {
  const re1 = new RegExp(`<meta[^>]+${attrName}=["']${attrValue}["'][^>]+content=["']([^"']*)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+${attrName}=["']${attrValue}["']`, 'i');
  return decodeHtmlEntities((html.match(re1)?.[1] ?? html.match(re2)?.[1] ?? '').trim());
}

function htmlToCleanMarkdown(html: string): { title: string; markdown: string } {
  const rawTitleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const metaDesc = extractMetaContent(html, 'name', 'description');
  const ogTitle = extractMetaContent(html, 'property', 'og:title');
  const ogDesc = extractMetaContent(html, 'property', 'og:description');
  const title = decodeHtmlEntities((rawTitleMatch?.[1] ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()) || ogTitle;

  let body = html
    .replace(/<(script|style|svg|iframe)[^>]*>[\s\S]*?<\/\1>/gi, '\n')
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<(?:p|div|section|article|tr|br|noscript)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  body = decodeHtmlEntities(body)
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const metaLines: string[] = [];
  if (title) metaLines.push(`# ${title}`);
  if (ogTitle && ogTitle !== title) metaLines.push(`OG Title: ${ogTitle}`);
  if (metaDesc) metaLines.push(`Description: ${metaDesc}`);
  if (ogDesc && ogDesc !== metaDesc) metaLines.push(`OG Description: ${ogDesc}`);

  const combined = [...metaLines, body].filter(Boolean).join('\n\n');
  return { title, markdown: combined.slice(0, MAX_MARKDOWN_CHARS) };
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
  let currentUrl = normalizePublicUrl(startUrl);
  const maxRedirects = 5;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const check = await isSafePublicUrl(currentUrl);
    if (!check.ok) {
      throw new Error(check.reason);
    }
    const reqSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(12_000)]) : AbortSignal.timeout(12_000);
    const res = await fetch(check.url.toString(), {
      signal: reqSignal,
      redirect: 'manual',
      headers: {
        'User-Agent': CHROME_USER_AGENT,
        Accept: 'text/html,text/plain,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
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
  const raw = await readResponseTextBounded(res, MAX_HTML_BYTES);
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
