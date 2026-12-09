import { ArrowRight, BellRing, Cloud, Laptop, PlusSquare, Share, Smartphone } from 'lucide-react';
import { BentoCard, LuxuryButton } from '../ui';

interface CrossDevicePwaSectionProps {
  onStartNow: () => void;
  isSignedIn?: boolean;
}

export function CrossDevicePwaSection({
  onStartNow,
  isSignedIn = false,
}: CrossDevicePwaSectionProps) {
  return (
    <section id="cross-device-pwa" className="scroll-mt-24 grid grid-cols-1 gap-5 lg:grid-cols-12">
      <BentoCard hoverable={false} spotlight={false} className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-num inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Đồng bộ đa thiết bị theo thời gian thực
          </span>
          <span className="font-mono-num text-xs text-[var(--text-muted)]">
            Firestore · Socket.io
          </span>
        </div>

        <h3 className="font-display text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
          Lên lịch trên PC — Nhận nhắc việc tức thì trên iPhone
        </h3>
        <p className="max-w-[60ch] text-sm leading-[1.65] text-[var(--text-secondary)]">
          Đăng nhập bằng Google hoặc Email để đồng bộ toàn bộ công việc, ngày quan trọng và hồ sơ ngành nghề qua Cloud Firestore, kèm thông báo Web Push gốc ngay cả khi tắt Safari.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { Icon: Laptop, title: 'Desktop Studio', desc: 'Kéo thả ưu tiên & Time-blocking màn hình rộng' },
            { Icon: Cloud, title: 'Cloud Realtime', desc: 'Tự động cập nhật dưới 1 giây giữa mọi thiết bị' },
            { Icon: BellRing, title: 'Web Push VAPID', desc: 'Nhắc việc đúng giờ & tổng kết sáng/tối' },
          ].map(({ Icon, title, desc }) => (
            <div key={title} className="ceramic-surface space-y-1.5 rounded-2xl p-3.5">
              <Icon className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.7} />
              <div className="text-xs font-bold text-[var(--text-primary)]">{title}</div>
              <p className="text-[11px] leading-snug text-[var(--text-muted)]">{desc}</p>
            </div>
          ))}
        </div>
      </BentoCard>

      <BentoCard hoverable={false} spotlight={false} className="flex flex-col justify-between gap-4 lg:col-span-5">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-[var(--accent-primary)]" strokeWidth={1.7} />
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Cài đặt PWA trên iPhone Safari
            </h3>
          </div>

          <div className="space-y-2">
            <div className="ceramic-surface flex items-start gap-2.5 rounded-2xl p-3">
              <Share className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.7} />
              <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">Bước 1: </span>
                Mở link trên Safari iPhone và chạm biểu tượng <span className="font-semibold">Chia sẻ</span> ở thanh dưới cùng.
              </div>
            </div>

            <div className="ceramic-surface flex items-start gap-2.5 rounded-2xl p-3">
              <PlusSquare className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.7} />
              <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">Bước 2: </span>
                Chọn <span className="font-semibold">&ldquo;Thêm vào MH chính&rdquo;</span> để mở app toàn màn hình &amp; bật thông báo.
              </div>
            </div>
          </div>
        </div>

        <LuxuryButton
          variant="primary"
          size="lg"
          fullWidth
          onClick={onStartNow}
          rightIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.8} />}
        >
          {isSignedIn ? 'Mở Workspace trên thiết bị này' : 'Đăng nhập & Đồng bộ ngay'}
        </LuxuryButton>
      </BentoCard>
    </section>
  );
}
