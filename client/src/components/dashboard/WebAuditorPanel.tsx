import { useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Globe, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { ShimmerButton, LuxuryButton } from '../ui';

interface WebAuditReport {
  url: string;
  finalUrl: string;
  status: number;
  latencyMs: number;
  seoAndLinks: {
    title: string | null;
    description: string | null;
    h1Count: number;
    imagesTotal: number;
    imagesMissingAlt: number;
    brokenLinksSampled: string[];
  };
  apiAndNetwork: {
    httpOk: boolean;
    corsHeader: string | null;
    mixedContentCount: number;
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

function validatePublicAuditUrlClient(raw: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return 'URL không hợp lệ. Vui lòng nhập đầy đủ http:// hoặc https://';
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return 'Chỉ hỗ trợ giao thức HTTP hoặc HTTPS công khai.';
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '').toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^::ffff:(?:127\.|10\.|192\.168\.|169\.254\.|0\.)/i.test(host)
  ) {
    return 'SSRF_BLOCKED: Đã chặn URL nội bộ / loopback / metadata riêng tư.';
  }
  return null;
}

export function WebAuditorPanel({
  onSendAuditPrompt,
  onClose,
}: {
  onSendAuditPrompt: (prompt: string) => Promise<void>;
  onClose: () => void;
}) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<WebAuditReport | null>(null);

  const handleRunAudit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = url.trim();
    if (!clean || busy) return;
    const preflightError = validatePublicAuditUrlClient(clean);
    if (preflightError) {
      setError(preflightError);
      setReport(null);
      return;
    }
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      const res = await apiFetch('/api/ai/web-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: clean }),
      });
      const raw = await res.text();
      let data: (WebAuditReport & { error?: string }) | null = null;
      try {
        data = raw ? (JSON.parse(raw) as WebAuditReport & { error?: string }) : null;
      } catch {
        data = null;
      }
      if (!res.ok || !data) throw new Error(data?.error || `HTTP ${res.status}: Không thể quét URL này.`);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kiểm tra URL này.');
    } finally {
      setBusy(false);
    }
  };

  const handleAskAiDeepDive = async () => {
    if (!report) return;
    onClose();
    await onSendAuditPrompt(
      `Hãy audit chuyên sâu URL ${report.finalUrl} và đề xuất code sửa cụ thể cho các vấn đề sau:\n${report.developerFixes.map((f) => `- ${f}`).join('\n')}`
    );
  };

  return (
    <div className="space-y-4 text-xs" data-testid="web-auditor-panel">
      <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--accent-primary)]">
        WEB AUDITOR SCAN · 4 GROUPS
      </div>
      <form onSubmit={(e) => void handleRunAudit(e)} className="space-y-2.5">
        <p className="text-[11px] text-[var(--text-muted)]">
          Quét 4 nhóm: SEO &amp; Link/Ảnh vỡ · API/Network (4xx/5xx, CORS) · Header bảo mật (CSP, HSTS, XFO) · Trải nghiệm Mobile (có chống SSRF).
        </p>
        <div className="flex gap-2">
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            data-testid="web-audit-url-input"
            placeholder="https://example.com"
            className="min-h-[42px] min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <ShimmerButton type="submit" disabled={busy || !url.trim()} data-attr="web-audit-run-btn" className="px-4 text-xs">
            <Globe className="h-3.5 w-3.5" />
            <span>{busy ? 'Đang quét...' : 'Quét'}</span>
          </ShimmerButton>
        </div>
      </form>

      {error && (
        <div data-testid="web-audit-error" className="flex items-start gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs font-medium text-rose-600">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {report && (
        <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1" data-testid="web-audit-report">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
              <div className="font-bold text-[var(--text-primary)]">1. SEO &amp; Link/Ảnh</div>
              <div className="mt-1 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                <div>Title: {report.seoAndLinks.title ? '✓ Có' : '✗ Thiếu'}</div>
                <div>Ảnh thiếu alt: {report.seoAndLinks.imagesMissingAlt}/{report.seoAndLinks.imagesTotal}</div>
                <div>Link lỗi mẫu: {report.seoAndLinks.brokenLinksSampled.length}</div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
              <div className="font-bold text-[var(--text-primary)]">2. API &amp; Network</div>
              <div className="mt-1 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                <div>HTTP {report.status} · {report.latencyMs}ms</div>
                <div>CORS: {report.apiAndNetwork.corsHeader ?? 'Không mở'}</div>
                <div>Mixed HTTP: {report.apiAndNetwork.mixedContentCount}</div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
              <div className="flex items-center gap-1 font-bold text-[var(--text-primary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span>3. Security Headers</span>
              </div>
              <div className="mt-1 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                <div>CSP: {report.securityHeaders.csp ? '✓' : '✗'} · HSTS: {report.securityHeaders.hsts ? '✓' : '✗'}</div>
                <div>X-Frame: {report.securityHeaders.xFrameOptions ? '✓' : '✗'} · Nosniff: {report.securityHeaders.xContentTypeOptions ? '✓' : '✗'}</div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
              <div className="flex items-center gap-1 font-bold text-[var(--text-primary)]">
                <Smartphone className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span>4. Trải nghiệm Mobile</span>
              </div>
              <div className="mt-1 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                <div>Viewport: {report.mobileExperience.hasViewport && report.mobileExperience.hasDeviceWidth ? '✓ Chuẩn' : '✗ Thiếu'}</div>
                <div>Khóa zoom: {report.mobileExperience.blocksZoom ? '⚠ Có' : '✓ Không'}</div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-[var(--accent-primary)]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Gợi ý sửa lỗi cho lập trình viên</span>
            </div>
            <ul className="space-y-1 text-[11px] text-[var(--text-primary)]">
              {report.developerFixes.map((fix) => (
                <li key={fix}>• {fix}</li>
              ))}
            </ul>
          </div>

          <LuxuryButton
            variant="secondary"
            size="sm"
            fullWidth
            onClick={() => void handleAskAiDeepDive()}
            leftIcon={<Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
          >
            Phân tích &amp; sinh gợi ý sửa cùng AI trong Chat
          </LuxuryButton>
        </div>
      )}
    </div>
  );
}
