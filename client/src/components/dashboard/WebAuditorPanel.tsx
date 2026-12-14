import { useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Globe, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import { getActiveTranslations, useTranslation } from '../../i18n/I18nContext';
import { fmtCopy, getPanelsCopy } from '../../i18n/panelsCopy';
import { apiFetch } from '../../lib/api';
import { readApiError } from '../../lib/apiErrors';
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

function normalizeAuditUrlClient(raw: string): string {
  let clean = raw.trim().replace(/^[<("']+|[>,.;:!?"')\]`]+$/g, '');
  clean = clean.replace(/^(?:https?:\/\/)+/i, (m) =>
    m.toLowerCase().startsWith('http://') ? 'http://' : 'https://'
  );
  if (clean && !/^https?:\/\//i.test(clean) && /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?:[/:?#]|$)/i.test(clean)) {
    clean = `https://${clean}`;
  }
  return clean;
}

function validatePublicAuditUrlClient(raw: string): string | null {
  const errs = getActiveTranslations().common.errors;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return errs.ERR_INVALID_URL;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return errs.ERR_INVALID_URL;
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
    return errs.ERR_SSRF_BLOCKED;
  }
  return null;
}

export function WebAuditorPanel({
  canWebScan = true,
  onSendAuditPrompt,
  onClose,
}: {
  canWebScan?: boolean;
  onSendAuditPrompt: (prompt: string) => Promise<void>;
  onClose: () => void;
}) {
  const { lang, t } = useTranslation();
  const a = getPanelsCopy(lang).auditor;
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<WebAuditReport | null>(null);

  const handleRunAudit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = normalizeAuditUrlClient(url);
    if (!clean || busy) return;
    setUrl(clean);
    const preflightError = validatePublicAuditUrlClient(clean);
    if (preflightError) {
      setError(preflightError);
      setReport(null);
      return;
    }
    if (!canWebScan) {
      setError('Tính năng Quét web chuyên sâu yêu cầu gói Pro trở lên.');
      window.dispatchEvent(new CustomEvent('pp:open-upgrade-modal', { detail: { plan: 'PRO' } }));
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
      if (!res.ok) {
        if (res.status === 403) {
          window.dispatchEvent(new CustomEvent('pp:open-upgrade-modal', { detail: { plan: 'PRO' } }));
        }
        throw new Error(await readApiError(res, `HTTP ${res.status}`));
      }
      const data = (await res.json().catch(() => null)) as WebAuditReport | null;
      if (!data) throw new Error(t.common.errors.ERR_GENERIC);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errors.ERR_GENERIC);
    } finally {
      setBusy(false);
    }
  };

  const handleAskAiDeepDive = async () => {
    if (!report) return;
    onClose();
    await onSendAuditPrompt(
      `${fmtCopy(a.deepDivePrompt, { url: report.finalUrl })}\n${report.developerFixes.map((f) => `- ${f}`).join('\n')}`
    );
  };

  return (
    <div className="space-y-4 text-xs" data-testid="web-auditor-panel">
      <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--accent-primary)]">
        WEB AUDITOR SCAN · 4 GROUPS
      </div>
      <form onSubmit={(e) => void handleRunAudit(e)} className="space-y-2.5">
        <p className="text-[11px] text-[var(--text-muted)]">
          {a.subtitle}
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            inputMode="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            data-testid="web-audit-url-input"
            placeholder="https://example.com"
            className="min-h-[42px] min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <ShimmerButton type="submit" disabled={busy || !url.trim()} data-attr="web-audit-run-btn" className="px-4 text-xs">
            <Globe className="h-3.5 w-3.5" />
            <span>{busy ? a.scanningBtn : a.scanBtn}</span>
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
              <div className="font-bold text-[var(--text-primary)]">{a.seoGroup}</div>
              <div className="mt-1 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                <div>Title: {report.seoAndLinks.title ? a.seoHas : a.seoMissing}</div>
                <div>{a.seoMissingAlt}: {report.seoAndLinks.imagesMissingAlt}/{report.seoAndLinks.imagesTotal}</div>
                <div>{a.seoBroken}: {report.seoAndLinks.brokenLinksSampled.length}</div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
              <div className="font-bold text-[var(--text-primary)]">{a.netGroup}</div>
              <div className="mt-1 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                <div>HTTP {report.status} · {report.latencyMs}ms</div>
                <div>CORS: {report.apiAndNetwork.corsHeader ?? a.corsClosed}</div>
                <div>Mixed HTTP: {report.apiAndNetwork.mixedContentCount}</div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
              <div className="flex items-center gap-1 font-bold text-[var(--text-primary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span>{a.secGroup}</span>
              </div>
              <div className="mt-1 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                <div>CSP: {report.securityHeaders.csp ? a.seoHas : a.seoMissing} · HSTS: {report.securityHeaders.hsts ? a.seoHas : a.seoMissing}</div>
                <div>X-Frame: {report.securityHeaders.xFrameOptions ? a.seoHas : a.seoMissing} · Nosniff: {report.securityHeaders.xContentTypeOptions ? a.seoHas : a.seoMissing}</div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
              <div className="flex items-center gap-1 font-bold text-[var(--text-primary)]">
                <Smartphone className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span>{a.mobGroup}</span>
              </div>
              <div className="mt-1 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                <div>Viewport: {report.mobileExperience.hasViewport && report.mobileExperience.hasDeviceWidth ? a.mobOk : a.mobMissing}</div>
                <div>{a.zoomBlock}: {report.mobileExperience.blocksZoom ? a.zoomYes : a.zoomNo}</div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-[var(--accent-primary)]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{a.devFixes}</span>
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
            {a.askAiBtn}
          </LuxuryButton>
        </div>
      )}
    </div>
  );
}
