import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Copy, ShieldCheck } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { BrandLogo } from '../common/BrandLogo';

interface CopyOtpCardProps {
  code: string;
}

const COPY_TEXT = {
  vi: {
    eyebrow: 'Xác minh bảo mật',
    title: 'Mã xác minh Pixel Planner',
    subtitle: 'Chạm nút bên dưới để sao chép nhanh mã 6 chữ số vào bộ nhớ tạm.',
    copyBtn: 'Sao chép mã',
    copiedBtn: 'Đã sao chép! Bạn có thể đóng tab này',
    autoCopiedHint: 'Đã tự động thử sao chép mã khi mở trang.',
    backHome: 'Quay về Pixel Planner',
  },
  en: {
    eyebrow: 'Security Verification',
    title: 'Your Pixel Planner Code',
    subtitle: 'Tap the button below to copy the 6-digit code to your clipboard.',
    copyBtn: 'Copy code',
    copiedBtn: 'Copied! You can close this tab',
    autoCopiedHint: 'Attempted automatic copy when this page opened.',
    backHome: 'Back to Pixel Planner',
  },
  ja: {
    eyebrow: 'セキュリティ認証',
    title: 'Pixel Planner 認証コード',
    subtitle: '下のボタンをタップして6桁のコードをクリップボードにコピーしてください。',
    copyBtn: 'コードをコピー',
    copiedBtn: 'コピーしました！このタブを閉じても大丈夫です',
    autoCopiedHint: 'ページを開いた際に自動コピーを試行しました。',
    backHome: 'Pixel Plannerに戻る',
  },
} as const;

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below when document lacks focus or permission
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function CopyOtpCard({ code }: CopyOtpCardProps) {
  const { lang } = useTranslation();
  const c = COPY_TEXT[lang] ?? COPY_TEXT.vi;
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    const ok = await copyTextSafely(code);
    if (ok) setCopied(true);
  }, [code]);

  useEffect(() => {
    void copyTextSafely(code).then((ok) => {
      if (ok) setCopied(true);
    });
  }, [code]);

  return (
    <main
      data-testid="copy-otp-card"
      className="flex min-h-dvh w-full items-center justify-center bg-[var(--bg-canvas)] px-4 py-8 text-[var(--text-primary)]"
    >
      <section className="w-full max-w-md space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center shadow-[0_24px_60px_-20px_rgba(31,27,24,0.16)] sm:p-8">
        <div className="flex flex-col items-center gap-2">
          <BrandLogo size="lg" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D96B38]/30 bg-[#D96B38]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#D96B38]">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>{c.eyebrow}</span>
          </span>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-editorial text-2xl font-semibold text-[var(--text-primary)]">{c.title}</h1>
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">{c.subtitle}</p>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-6">
          <span
            data-testid="copy-otp-value"
            className="font-mono-num select-all pl-2 text-4xl font-bold tracking-[0.28em] text-[#C85A28]"
          >
            {code}
          </span>
        </div>

        <button
          type="button"
          data-attr="copy-otp-btn"
          onClick={() => void handleCopy()}
          className={`flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-all ${
            copied
              ? 'border border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
              : 'bg-[#D97736] text-white shadow-sm hover:bg-[#C26224] active:scale-[0.985]'
          }`}
        >
          {copied ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
          ) : (
            <Copy className="h-4 w-4 shrink-0" strokeWidth={1.9} />
          )}
          <span>{copied ? c.copiedBtn : c.copyBtn}</span>
        </button>

        <p className="text-[11px] text-[var(--text-muted)]">{c.autoCopiedHint}</p>

        <a
          href="/?view=workspace"
          className="inline-flex min-h-[36px] items-center justify-center rounded-xl border border-[var(--border-hairline)] px-4 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[#D96B38] hover:text-[var(--text-primary)]"
        >
          {c.backHome}
        </a>
      </section>
    </main>
  );
}
