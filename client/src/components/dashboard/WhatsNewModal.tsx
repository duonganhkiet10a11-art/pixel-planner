import { AudioLines, MoonStar, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { BottomSheetModal, LuxuryButton } from '../ui';

const RELEASE_GROUPS = [
  {
    title: 'Hermès Workspace & Nhịp Ca Ngày / Ca Đêm',
    Icon: MoonStar,
    items: [
      'Điều hướng 1-Mục-1-Trang gọn gàng giữa Trợ lý AI, Lịch trình, Deep Work, Dọn ổ đĩa và Web Auditor.',
      'Trục giờ & Lịch tuần Ca Đêm (18:00–06:00) nối liền qua mốc 00:00 · Ngày kế tiếp.',
      'Chuyển cảnh GPU 60fps & tương thích 100% Web, PC Electron, iPhone iOS và Android.',
    ],
  },
  {
    title: 'J.A.R.V.I.S. Voice HUD & Công cụ điều hành',
    Icon: AudioLines,
    items: [
      'J.A.R.V.I.S. Live Voice HUD 3 vòng quỹ đạo phản hồi biên độ giọng nói thực & Barge-In.',
      'Shift Briefing đầu ca, Brain Dump tách việc thông minh, Deep Work tập trung 1 mục tiêu.',
      'Disk Organizer Dry-Run/Undo và AI Web Auditor quét SEO, bảo mật header & lỗi API.',
    ],
  },
  {
    title: 'Bảo mật 3 lớp & Xác thực Email thật',
    Icon: ShieldCheck,
    items: [
      'Kiểm tra DNS MX & chặn email rác dùng một lần khi đăng ký tài khoản.',
      'Xác thực OTP 6 chữ số (autocomplete iOS, đếm ngược 10 phút) & Quên mật khẩu qua Email.',
      'Khiên chống bot Cloudflare Turnstile & Rate Limit bảo vệ đăng ký, đăng nhập và liên hệ.',
    ],
  },
] as const;

export function WhatsNewModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={`Có gì mới · Pixel Planner v${__APP_VERSION__}`}
      subtitle="Phiên bản J.A.R.V.I.S. Executive Co-Pilot toàn diện trên đa nền tảng"
    >
      <div className="space-y-3 text-xs text-[var(--text-secondary)]" data-testid="whats-new-modal">
        <div className="flex items-center gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2.5 text-[var(--text-primary)]">
          <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
          <span className="font-medium">
            Mọi nâng cấp đã được đồng bộ cho Web Studio, Windows .exe, iPhone Web Clip và Android PWA.
          </span>
        </div>

        {RELEASE_GROUPS.map(({ title, Icon, items }) => (
          <div
            key={title}
            className="space-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
          >
            <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <Icon className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
              <span>{title}</span>
            </div>
            <ul className="space-y-1.5 pl-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
              {items.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Wrench className="mt-0.5 h-3 w-3 shrink-0 text-[var(--accent-primary)] opacity-80" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="flex justify-end pt-1">
          <LuxuryButton variant="primary" size="sm" onClick={onClose} data-attr="whats-new-close-btn">
            Đã hiểu
          </LuxuryButton>
        </div>
      </div>
    </BottomSheetModal>
  );
}
