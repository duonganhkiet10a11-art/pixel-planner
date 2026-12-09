import { FileSpreadsheet, FileText, Image, Loader2, AlertCircle, X } from 'lucide-react';
import type { AttachmentMetadata } from '../../types/models';

export function formatAttachmentBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function parseAttachmentMeta(json?: string | null): AttachmentMetadata | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as Partial<AttachmentMetadata>;
    if (!parsed || typeof parsed.fileName !== 'string' || !parsed.fileType) return null;
    return {
      fileName: parsed.fileName,
      fileType: parsed.fileType,
      fileSize: parsed.fileSize,
      sheetCount: parsed.sheetCount,
      previewSummary: parsed.previewSummary ?? '',
    };
  } catch {
    return null;
  }
}

export function AttachmentChip({
  attachment,
  isParsing = false,
  parsingLabel,
  error,
  variant = 'composer',
  onRemove,
}: {
  attachment?: AttachmentMetadata | null;
  isParsing?: boolean;
  parsingLabel?: string;
  error?: string | null;
  variant?: 'composer' | 'bubble';
  onRemove?: () => void;
}) {
  if (error) {
    return (
      <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/[0.08] px-3 py-2 text-xs text-rose-700">
        <span className="flex min-w-0 items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span className="truncate">{error}</span>
        </span>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Đóng thông báo lỗi tệp"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-rose-500/15"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  }

  if (isParsing) {
    return (
      <div className="mb-2 inline-flex max-w-full items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-soft)] px-3 py-2 text-xs text-[var(--text-secondary)]">
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent-primary)]" />
        <span className="truncate font-medium">
          {parsingLabel ? `Đang đọc ${parsingLabel}...` : 'Đang bóc tách nội dung tệp...'}
        </span>
      </div>
    );
  }

  if (!attachment) return null;

  const isWord = attachment.fileType === 'word';
  const isImage = attachment.fileType === 'image';
  const Icon = isImage ? Image : isWord ? FileText : FileSpreadsheet;
  const sizeLabel = formatAttachmentBytes(attachment.fileSize);
  const subParts = [sizeLabel, attachment.previewSummary].filter(Boolean).join(' · ');

  const toneClass =
    variant === 'bubble'
      ? 'border-[var(--accent-contrast)]/25 bg-[var(--accent-contrast)]/12 text-[var(--accent-contrast)]'
      : isImage
        ? 'border-violet-500/25 bg-violet-500/[0.08] text-violet-900 dark:text-violet-200'
        : isWord
          ? 'border-sky-500/25 bg-sky-500/[0.08] text-sky-900 dark:text-sky-200'
          : 'border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-900 dark:text-emerald-200';

  const iconTone =
    variant === 'bubble'
      ? 'bg-[var(--accent-contrast)]/15 text-[var(--accent-contrast)]'
      : isImage
        ? 'bg-violet-500/15 text-violet-600'
        : isWord
          ? 'bg-sky-500/15 text-sky-600'
          : 'bg-emerald-500/15 text-emerald-600';

  return (
    <div
      className={`inline-flex max-w-full items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left transition-all ${
        variant === 'composer' ? 'mb-2' : 'mb-1.5'
      } ${toneClass}`}
    >
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${iconTone}`}>
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold leading-tight">{attachment.fileName}</span>
        {subParts && (
          <span
            className={`mt-0.5 block truncate text-[10px] leading-tight ${
              variant === 'bubble' ? 'opacity-80' : 'text-[var(--text-muted)]'
            }`}
          >
            {subParts}
          </span>
        )}
      </span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Gỡ tệp ${attachment.fileName}`}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-black/5 hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
