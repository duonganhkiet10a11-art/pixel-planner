import { BellRing, Cloud, Laptop, PlusSquare, Share, Smartphone } from 'lucide-react';
import { BentoCard, ShimmerButton, SpotlightBadge } from '../ui';

interface CrossDevicePwaSectionProps {
  onStartNow: () => void;
}

export function CrossDevicePwaSection({ onStartNow }: CrossDevicePwaSectionProps) {
  return (
    <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <BentoCard hoverable={false} className="space-y-4 lg:col-span-7">
        <div className="flex items-center justify-between gap-2">
          <SpotlightBadge tone="success" dot>
            Realtime Multi-Device Sync
          </SpotlightBadge>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Firestore + Socket.io
          </span>
        </div>

        <h3 className="font-display text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
          Lên lịch trên PC — Nhận nhắc việc tức thì trên iPhone
        </h3>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          Đăng nhập bằng Google hoặc Email để đồng bộ toàn bộ công việc, ngày quan trọng và hồ sơ
          ngành nghề theo thời gian thực qua Cloud Firestore, kèm Web Push Notification gốc ngay cả khi tắt Safari.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { Icon: Laptop, title: 'Desktop Studio', desc: 'Kéo thả ưu tiên & Time-blocking màn hình rộng' },
            { Icon: Cloud, title: 'Cloud Realtime', desc: 'Tự động cập nhật dưới 1 giây giữa mọi thiết bị' },
            { Icon: BellRing, title: 'Web Push VAPID', desc: 'Nhắc việc đúng giờ & tổng kết sáng/tối' },
          ].map(({ Icon, title, desc }) => (
            <div
              key={title}
              className="ceramic-surface space-y-1.5 rounded-2xl p-3.5"
            >
              <Icon className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <div className="text-xs font-bold text-[var(--text-primary)]">{title}</div>
              <p className="text-[11px] leading-snug text-[var(--text-muted)]">{desc}</p>
            </div>
          ))}
        </div>
      </BentoCard>

      <BentoCard hoverable={false} className="flex flex-col justify-between gap-4 lg:col-span-5">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-[var(--accent-primary)]" strokeWidth={1.6} />
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Cài đặt PWA trên iPhone Safari
            </h3>
          </div>

          <div className="space-y-2">
            <div className="ceramic-surface flex items-start gap-2.5 rounded-2xl p-3">
              <Share className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">Bước 1: </span>
                Mở link trên Safari iPhone và chạm biểu tượng <span className="font-semibold">Chia sẻ</span> ở thanh dưới cùng.
              </div>
            </div>

            <div className="ceramic-surface flex items-start gap-2.5 rounded-2xl p-3">
              <PlusSquare className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">Bước 2: </span>
                Chọn <span className="font-semibold">&ldquo;Thêm vào MH chính&rdquo;</span> để mở app toàn màn hình &amp; bật thông báo.
              </div>
            </div>
          </div>
        </div>

        <ShimmerButton
          type="button"
          onClick={onStartNow}
          className="min-h-[44px] w-full text-xs font-semibold"
        >
          Trải nghiệm ngay trên thiết bị này
        </ShimmerButton>
      </BentoCard>
    </section>
  );
}
