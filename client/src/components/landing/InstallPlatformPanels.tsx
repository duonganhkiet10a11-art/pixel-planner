import type { ReactNode } from 'react';
import { Bell, Compass, Download, MonitorDown, MoreVertical, PlusSquare, Share, Smartphone, Zap } from 'lucide-react';
import { ANDROID_APK_URL, IOS_MOBILECONFIG_PATH, WINDOWS_EXE_URL } from '../../config/appLinks';

const CARD = 'rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3.5';
const CTA =
  'flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90';

function StepRow({ n, icon, title, detail }: { n: number; icon: ReactNode; title: string; detail: ReactNode }) {
  return (
    <li className={`${CARD} flex items-start gap-3`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
        {icon}
      </span>
      <div className="min-w-0 text-xs leading-relaxed text-[var(--text-secondary)]">
        <div className="font-semibold text-[var(--text-primary)]">
          ({n}) {title}
        </div>
        <p className="mt-0.5">{detail}</p>
      </div>
    </li>
  );
}

export function WindowsPanel() {
  return (
    <div className="space-y-3" data-testid="install-panel-windows">
      <a href={WINDOWS_EXE_URL} download rel="noopener noreferrer" className={CTA} data-testid="download-exe">
        <Download className="h-4 w-4" />
        Tải bộ cài Windows (.exe)
      </a>
      <p className="text-center text-[11px] text-[var(--text-muted)]">~252 MB · Windows 10/11 64-bit · GitHub Releases</p>
      <div className={`${CARD} flex items-start gap-3 text-xs text-[var(--text-secondary)]`}>
        <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
        <span>
          Phím tắt nhanh: nhấn <kbd className="rounded border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono-num text-[11px]">Ctrl + K</kbd>{' '}
          ở bất cứ đâu để mở bảng lệnh (tạo việc, chuyển tab, đổi giao diện).
        </span>
      </div>
      <div className={`${CARD} flex items-start gap-3 text-xs text-[var(--text-secondary)]`}>
        <MonitorDown className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
        <span>Không muốn tải file lớn? Mở link bên dưới bằng Edge/Chrome và bấm biểu tượng Cài đặt ở thanh địa chỉ để dùng bản PWA nhẹ.</span>
      </div>
    </div>
  );
}

export function IphonePanel() {
  return (
    <div className="space-y-3" data-testid="install-panel-iphone">
      <ol className="space-y-2.5">
        <StepRow n={1} icon={<Compass className="h-4 w-4" />} title="Mở link bằng Safari" detail="Dán hoặc quét mã QR bên dưới và mở bằng trình duyệt Safari (không dùng Chrome)." />
        <StepRow n={2} icon={<Share className="h-4 w-4" />} title="Bấm nút Chia sẻ" detail="Chạm biểu tượng Chia sẻ (ô vuông có mũi tên hướng lên) ở thanh dưới màn hình." />
        <StepRow
          n={3}
          icon={<PlusSquare className="h-4 w-4" />}
          title="Chọn “Thêm vào MH chính”"
          detail={<>Chọn <b>Thêm vào MH chính</b> (Add to Home Screen) rồi bấm <b>Thêm</b>.</>}
        />
      </ol>
      <a href={IOS_MOBILECONFIG_PATH} download="Pixel-Planner-iOS.mobileconfig" className={CTA} data-testid="download-mobileconfig">
        <Download className="h-4 w-4" />
        Tải hồ sơ cài nhanh (.mobileconfig)
      </a>
      <div className="flex items-start gap-2 rounded-xl bg-[var(--accent-soft)] p-3 text-[11px] leading-relaxed text-[var(--text-secondary)]">
        <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
        <span>Mở ứng dụng từ icon ngoài màn hình chính để nhận thông báo nhắc việc.</span>
      </div>
    </div>
  );
}

export function AndroidPanel() {
  return (
    <div className="space-y-3" data-testid="install-panel-android">
      <section className={`${CARD} space-y-2 border-[var(--accent-primary)]`} data-testid="android-option-pwa">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold text-[var(--text-primary)]">Lựa chọn 1 · Cài nhanh 1 chạm</h4>
          <span className="rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-semibold text-white">Khuyên dùng</span>
        </div>
        <p className="flex flex-wrap items-center gap-1 text-xs leading-relaxed text-[var(--text-secondary)]">
          Mở bằng Chrome → bấm menu 3 chấm (<MoreVertical className="inline h-3.5 w-3.5" />) → chọn <b>“Cài đặt ứng dụng”</b>.
        </p>
        <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <Smartphone className="h-3.5 w-3.5" /> PWA nhẹ máy, tự động cập nhật.
        </p>
      </section>
      <section className={`${CARD} space-y-2`} data-testid="android-option-apk">
        <h4 className="text-xs font-bold text-[var(--text-primary)]">Lựa chọn 2 · Cài file APK trực tiếp</h4>
        <a href={ANDROID_APK_URL} download rel="noopener noreferrer" className={CTA} data-testid="download-apk">
          <Download className="h-4 w-4" />
          Tải file APK (~22 MB)
        </a>
        <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
          Nếu Chrome hỏi xác nhận, chọn “Vẫn tải xuống” và bật “Cho phép cài đặt từ nguồn này”.
        </p>
      </section>
    </div>
  );
}
