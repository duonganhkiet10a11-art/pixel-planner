import { MessageSquarePlus, Star } from 'lucide-react';
import type { ProductFeedbackItem } from '../../types/models';

interface AdminFeedbackPanelProps {
  items: ProductFeedbackItem[];
  loading: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  FEATURE: 'Tính năng mới',
  BUG: 'Báo lỗi',
  UX: 'Giao diện',
  OTHER: 'Khác',
};

export function AdminFeedbackPanel({ items, loading }: AdminFeedbackPanelProps) {
  if (loading && items.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)]">
        Đang tải danh sách góp ý cộng đồng...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
        <MessageSquarePlus className="mx-auto h-7 w-7 text-[#C85A28]" strokeWidth={1.75} />
        <div className="mt-2 text-sm font-semibold text-[var(--text-primary)]">Chưa có góp ý nào</div>
        <div className="mt-0.5 text-xs text-[var(--text-muted)]">
          Các góp ý từ sinh viên và người dùng sẽ hiển thị tại đây.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {items.map((fb) => (
        <div
          key={fb.id}
          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#C85A28]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#C85A28]">
                {CATEGORY_LABELS[fb.category] || fb.category}
              </span>
              <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-semibold">
                {fb.userPlan}
              </span>
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {fb.userEmail || fb.userId}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`h-3.5 w-3.5 ${
                      n <= fb.rating ? 'fill-[#C85A28] text-[#C85A28]' : 'text-[var(--text-muted)]/40'
                    }`}
                    strokeWidth={1.75}
                  />
                ))}
              </div>
              <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                {new Date(fb.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
              </span>
            </div>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[var(--text-primary)]">{fb.message}</p>
        </div>
      ))}
    </div>
  );
}
