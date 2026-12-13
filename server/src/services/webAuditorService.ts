import { isSafePublicUrl, normalizePublicUrl, readResponseTextBounded } from './webContextService';

const CHROME_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export interface WebAuditReport {
  url: string;
  finalUrl: string;
  status: number;
  latencyMs: number;
  seoAndLinks: {
    title: string | null;
    description: string | null;
    h1Count: number;
    hasCanonical: boolean;
    hasOgTags: boolean;
    imagesTotal: number;
    imagesMissingAlt: number;
    brokenLinksSampled: string[];
  };
  apiAndNetwork: {
    httpOk: boolean;
    corsHeader: string | null;
    mixedContentCount: number;
    contentType: string | null;
  };
  securityHeaders: {
    csp: boolean;
    hsts: boolean;
    xFrameOptions: boolean;
    xContentTypeOptions: boolean;
    referrerPolicy: boolean;
  };
  mobileExperience: {
    hasViewport: boolean;
    hasDeviceWidth: boolean;
    blocksZoom: boolean;
    hasThemeColor: boolean;
    hasAppleTouchIcon: boolean;
  };
  developerFixes: string[];
}

async function probeHeadSafe(targetUrl: string, signal?: AbortSignal): Promise<number | null> {
  const check = await isSafePublicUrl(targetUrl);
  if (!check.ok) return null;
  try {
    const reqSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(3500)]) : AbortSignal.timeout(3500);
    const res = await fetch(check.url.toString(), { method: 'HEAD', redirect: 'manual', signal: reqSignal });
    return res.status;
  } catch {
    return 0;
  }
}

export async function auditPublicUrl(rawUrl: string, signal?: AbortSignal): Promise<WebAuditReport> {
  let currentUrl = normalizePublicUrl(rawUrl);
  const initialCheck = await isSafePublicUrl(currentUrl);
  if (!initialCheck.ok) {
    throw new Error(`SSRF_BLOCKED: ${initialCheck.reason}`);
  }

  const t0 = Date.now();
  let res: Response | null = null;
  for (let hop = 0; hop <= 5; hop += 1) {
    const check = await isSafePublicUrl(currentUrl);
    if (!check.ok) throw new Error(`SSRF_BLOCKED: ${check.reason}`);
    const reqSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(12_000)]) : AbortSignal.timeout(12_000);
    const attempt = await fetch(check.url.toString(), {
      redirect: 'manual',
      signal: reqSignal,
      headers: {
        'User-Agent': CHROME_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });
    if (attempt.status >= 300 && attempt.status < 400 && attempt.headers.get('location')) {
      currentUrl = new URL(attempt.headers.get('location')!, check.url).toString();
      continue;
    }
    res = attempt;
    break;
  }
  if (!res) throw new Error('Chuyển hướng vượt quá giới hạn cho phép.');

  const latencyMs = Date.now() - t0;
  const html = await readResponseTextBounded(res, 512 * 1024);
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)
    ?? html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  const h1Count = (html.match(/<h1\b/gi) ?? []).length;
  const hasCanonical = /<link[^>]+rel=["']canonical["']/i.test(html);
  const hasOgTags = /property=["']og:(?:title|image)["']/i.test(html);

  const imgTags = html.match(/<img\b[^>]*>/gi) ?? [];
  const imagesMissingAlt = imgTags.filter((tag) => !/\balt\s*=\s*["'][^"']+["']/i.test(tag)).length;

  const viewportMatch = html.match(/<meta[^>]+name=["']viewport["'][^>]+content=["']([^"']*)["']/i);
  const viewportVal = viewportMatch?.[1] ?? '';
  const hasViewport = Boolean(viewportMatch);
  const hasDeviceWidth = /width\s*=\s*device-width/i.test(viewportVal);
  const blocksZoom = /user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/i.test(viewportVal);
  const hasThemeColor = /<meta[^>]+name=["']theme-color["']/i.test(html);
  const hasAppleTouchIcon = /<link[^>]+rel=["']apple-touch-icon["']/i.test(html);

  const isHttps = currentUrl.startsWith('https://');
  const mixedContentCount = isHttps ? (html.match(/(?:src|href)\s*=\s*["']http:\/\//gi) ?? []).length : 0;

  // Sample up to 3 links for broken 4xx/5xx status
  const linkMatches = Array.from(html.matchAll(/<a[^>]+href=["'](https?:\/\/[^"']+)["']/gi)).map((m) => m[1]);
  const uniqueLinks = Array.from(new Set(linkMatches)).slice(0, 3);
  const brokenLinksSampled: string[] = [];
  for (const link of uniqueLinks) {
    const st = await probeHeadSafe(link, signal);
    if (st !== null && (st === 0 || st >= 400)) {
      brokenLinksSampled.push(`${link} (HTTP ${st || 'timeout'})`);
    }
  }

  const securityHeaders = {
    csp: Boolean(res.headers.get('content-security-policy')),
    hsts: Boolean(res.headers.get('strict-transport-security')),
    xFrameOptions: Boolean(res.headers.get('x-frame-options')),
    xContentTypeOptions: Boolean(res.headers.get('x-content-type-options')),
    referrerPolicy: Boolean(res.headers.get('referrer-policy')),
  };

  const developerFixes: string[] = [];
  if (!titleMatch?.[1]?.trim()) developerFixes.push('Thêm thẻ `<title>` súc tích (50–60 ký tự) cho SEO.');
  if (!descMatch?.[1]?.trim()) developerFixes.push('Bổ sung `<meta name="description" content="...">` để cải thiện tỷ lệ nhấp.');
  if (imagesMissingAlt > 0) developerFixes.push(`Bổ sung thuộc tính \`alt\` mô tả cho ${imagesMissingAlt} thẻ \`<img>\`.`);
  if (brokenLinksSampled.length > 0) developerFixes.push(`Kiểm tra ${brokenLinksSampled.length} liên kết trả lỗi 4xx/5xx.`);
  if (mixedContentCount > 0) developerFixes.push(`Nâng cấp ${mixedContentCount} tài nguyên \`http://\` sang \`https://\` để tránh lỗi Mixed Content.`);
  if (!securityHeaders.csp) developerFixes.push('Cấu hình header `Content-Security-Policy` để chống XSS.');
  if (!securityHeaders.hsts && isHttps) developerFixes.push('Bật `Strict-Transport-Security` (HSTS) ép kết nối HTTPS.');
  if (!securityHeaders.xFrameOptions) developerFixes.push('Thêm `X-Frame-Options: DENY` hoặc `SAMEORIGIN` chống clickjacking.');
  if (!hasViewport || !hasDeviceWidth) developerFixes.push('Thêm `<meta name="viewport" content="width=device-width, initial-scale=1.0">` chuẩn Mobile.');
  if (blocksZoom) developerFixes.push('Gỡ `user-scalable=no` khỏi viewport để đảm bảo khả năng thu phóng trên iOS/Android.');
  if (developerFixes.length === 0) developerFixes.push('Trang đạt chuẩn tốt trên cả 4 nhóm kiểm tra SEO, Network, Bảo mật và Mobile.');

  return {
    url: rawUrl,
    finalUrl: currentUrl,
    status: res.status,
    latencyMs,
    seoAndLinks: {
      title: titleMatch?.[1]?.trim() || null,
      description: descMatch?.[1]?.trim() || null,
      h1Count,
      hasCanonical,
      hasOgTags,
      imagesTotal: imgTags.length,
      imagesMissingAlt,
      brokenLinksSampled,
    },
    apiAndNetwork: {
      httpOk: res.ok,
      corsHeader: res.headers.get('access-control-allow-origin'),
      mixedContentCount,
      contentType: res.headers.get('content-type'),
    },
    securityHeaders,
    mobileExperience: {
      hasViewport,
      hasDeviceWidth,
      blocksZoom,
      hasThemeColor,
      hasAppleTouchIcon,
    },
    developerFixes,
  };
}
