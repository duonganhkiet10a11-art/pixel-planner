import { CheckCircle2, RefreshCw, Sparkles, X } from 'lucide-react';
import { useAppVersionCheck } from '../../hooks/useAppVersionCheck';

export function UpdateToastBanner() {
  const { pendingUpdate, justUpdatedVersion, applyUpdateNow, dismissUpdate, dismissUpdatedToast } = useAppVersionCheck();

  if (justUpdatedVersion && !pendingUpdate) {
    return (
      <div
        role="status"
        data-attr="update-applied-toast"
        className="fixed bottom-4 right-4 z-[90] flex max-w-sm items-start gap-2.5 rounded-2xl border border-emerald-500/30 bg-white px-4 py-3 text-xs shadow-[0_16px_40px_-12px_rgba(31,27,24,0.18)]"
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <div className="min-w-0 flex-1 text-[#1F1B18]">
          Pixel Planner đã tự động cập nhật lên phiên bản mới nhất (<span className="font-mono-num font-semibold">v{justUpdatedVersion}</span>) — Tận hưởng tính năng mới!
        </div>
        <button
          type="button"
          aria-label="Đóng thông báo cập nhật"
          onClick={dismissUpdatedToast}
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#6E655F] hover:bg-[#FAF8F5]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  if (!pendingUpdate) return null;

  const isDesktopReady = pendingUpdate.source === 'desktop';

  return (
    <aside
      role="status"
      aria-live="polite"
      data-attr="update-available-banner"
      className="fixed bottom-4 right-4 z-[95] w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-[#E8E2D9] bg-white p-4 shadow-[0_16px_40px_-12px_rgba(31,27,24,0.2)] sm:bottom-5 sm:right-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5EAE2] text-[#D96B43]">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <div>
            <div className="text-xs font-bold text-[#1F1B18]">
              {isDesktopReady ? 'Bản cập nhật mới đã sẵn sàng' : `Có phiên bản mới v${pendingUpdate.version}`}
            </div>
            <div className="text-[11px] text-[#6E655F]">
              {isDesktopReady ? 'Khởi động lại để áp dụng bản nâng cấp.' : 'Cập nhật nhanh với 1 chạm, không mất dữ liệu.'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={dismissUpdate}
          aria-label="Đóng thông báo phiên bản mới"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#6E655F] hover:bg-[#FAF8F5]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {pendingUpdate.highlights && pendingUpdate.highlights.length > 0 && (
        <ul className="mt-2.5 space-y-1 border-t border-[#EFE9E1] pt-2 text-[11px] text-[#6E655F]">
          {pendingUpdate.highlights.slice(0, 2).map((item) => (
            <li key={item} className="truncate">• {item}</li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={dismissUpdate}
          className="min-h-[38px] cursor-pointer rounded-xl px-3 text-xs font-medium text-[#6E655F] hover:bg-[#FAF8F5]"
        >
          Để sau
        </button>
        <button
          type="button"
          data-attr="update-apply-now-btn"
          onClick={applyUpdateNow}
          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#D96B43] px-3.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#C55B34]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{isDesktopReady ? 'Khởi động lại để áp dụng' : 'Cập nhật ngay'}</span>
        </button>
      </div>
    </aside>
  );
}
