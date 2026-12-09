import {
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FolderCheck,
  Globe,
  HardDrive,
  Laptop,
  Link2,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { BentoCard } from '../ui';

const MINI_SLOTS: Array<{
  time: string;
  label: string;
  tag: string;
  active?: boolean;
  blocked?: boolean;
}> = [
  { time: '08:30', label: 'Xử lý đầu việc giờ vàng', tag: 'Ưu tiên cao', active: true },
  { time: '12:00', label: 'Khung nghỉ trưa tự động né', tag: 'Khung nghỉ', blocked: true },
  { time: '14:30', label: 'Trao đổi & rà soát tiến độ', tag: 'Phối hợp', active: false },
];

const SOURCE_ITEMS = [
  { icon: FileSpreadsheet, name: 'ke-hoach-tuan.xlsx', kind: 'Excel' },
  { icon: Link2, name: 'docs.company.vn/brief', kind: 'Web URL' },
  { icon: Globe, name: 'research-notes.docx', kind: 'Word' },
] as const;

export function FeatureBentoGrid() {
  return (
    <section aria-label="Năng lực cốt lõi của Pixel Planner" className="space-y-5">
      <div className="space-y-1">
        <span className="font-mono-num text-xs font-medium text-[var(--accent-primary)]">
          Kiến trúc sản phẩm thực dụng
        </span>
        <h2 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
          Bốn công cụ làm việc gắn kết trên một màn hình
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Tile 1: AI Time-Blocking avoiding rest windows */}
        <BentoCard
          hoverable={false}
          spotlight={false}
          className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:col-span-7"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)]">
              <Clock className="h-4 w-4 shrink-0" strokeWidth={1.7} />
              <span>Trục giờ AI né khung nghỉ</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Tự chia giờ vàng &amp; giữ trống khoảng nghỉ trưa, tối muộn
            </h3>
            <p className="max-w-[54ch] text-xs leading-[1.6] text-[var(--text-secondary)]">
              AI đọc nhịp năng lượng (sáng/chiều/tối) và ràng buộc cá nhân để xếp việc không chồng chéo, kèm nút Hoàn tác 1 chạm.
            </p>
          </div>

          <div className="space-y-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/75 p-3">
            {MINI_SLOTS.map((slot) => (
              <div
                key={slot.time}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                  'blocked' in slot && slot.blocked
                    ? 'border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                    : slot.active
                      ? 'border-[var(--accent-primary)]/40 bg-[var(--surface-elevated)] text-[var(--text-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="font-mono-num shrink-0 font-semibold text-[var(--accent-primary)]">
                    {slot.time}
                  </span>
                  <span className="truncate font-medium">{slot.label}</span>
                </div>
                <span className="shrink-0 rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                  {slot.tag}
                </span>
              </div>
            ))}
          </div>
        </BentoCard>

        {/* Tile 2: Word/Excel + Web URL Multi-Source Research */}
        <BentoCard
          hoverable={false}
          spotlight={false}
          className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:col-span-5"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)]">
              <Sparkles className="h-4 w-4 shrink-0" strokeWidth={1.7} />
              <span>Đọc file Word/Excel &amp; Link Web</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Tổng hợp đa nguồn kèm thẻ trích dẫn &amp; nạp thẳng vào lịch
            </h3>
            <p className="text-xs leading-[1.6] text-[var(--text-secondary)]">
              Dán đường link bài viết hoặc kéo thả file `.docx`, `.xlsx` vào khung chat — AI tóm tắt có cấu trúc và tạo danh sách việc để thêm hàng loạt.
            </p>
          </div>

          <div className="space-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/75 p-3">
            <div className="flex flex-wrap gap-1.5">
              {SOURCE_ITEMS.map(({ icon: Icon, name, kind }) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]"
                >
                  <Icon className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                  <span className="truncate max-w-[130px]">{name}</span>
                  <span className="font-mono-num text-[10px] text-[var(--text-muted)]">{kind}</span>
                </span>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                3 đầu việc trích xuất sẵn sàng
              </span>
              <span className="font-mono-num text-[11px] font-semibold text-[var(--accent-primary)]">
                + Thêm tất cả
              </span>
            </div>
          </div>
        </BentoCard>

        {/* Tile 3: Local Workspace & Export Authority */}
        <BentoCard
          hoverable={false}
          spotlight={false}
          className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:col-span-5"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)]">
              <FolderCheck className="h-4 w-4 shrink-0" strokeWidth={1.7} />
              <span>Quản lý quyền thư mục cục bộ</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Sao lưu chủ động, xuất `.ics`, `.xlsx` &amp; `.docx` về máy bạn
            </h3>
            <p className="text-xs leading-[1.6] text-[var(--text-secondary)]">
              Tự động sao lưu SQLite lúc 00:00 mỗi ngày, xuất dữ liệu JSON, tải lịch `.ics` mở trên Apple/Google Calendar hoặc xuất bảng Excel `.xlsx`.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="ceramic-surface flex items-center gap-2 rounded-xl px-3 py-2.5">
              <HardDrive className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
              <div>
                <div className="font-semibold text-[var(--text-primary)]">SQLite Backup</div>
                <div className="font-mono-num text-[10px] text-[var(--text-muted)]">Giữ 14 bản gần nhất</div>
              </div>
            </div>
            <div className="ceramic-surface flex items-center gap-2 rounded-xl px-3 py-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <div className="font-semibold text-[var(--text-primary)]">SSRF &amp; Offline</div>
                <div className="font-mono-num text-[10px] text-[var(--text-muted)]">Hàng đợi tự đồng bộ</div>
              </div>
            </div>
          </div>
        </BentoCard>

        {/* Tile 4: Cross-Platform Sync */}
        <BentoCard
          hoverable={false}
          spotlight={false}
          className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:col-span-7"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)]">
              <Laptop className="h-4 w-4 shrink-0" strokeWidth={1.7} />
              <span>Đồng bộ Web + Windows + iPhone + Android</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Một tài khoản — Chạy mượt từ Desktop tới màn hình chính điện thoại
            </h3>
            <p className="max-w-[54ch] text-xs leading-[1.6] text-[var(--text-secondary)]">
              Cập nhật tức thì qua Cloud Firestore và Socket.io, nhận thông báo nhắc việc Web Push VAPID trên iPhone Safari PWA, Android Chrome và ứng dụng Windows.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { icon: Laptop, name: 'Web Studio', meta: 'PC & Mac' },
              { icon: HardDrive, name: 'Windows .exe', meta: 'Desktop App' },
              { icon: Smartphone, name: 'iPhone PWA', meta: 'Safari Push' },
              { icon: Globe, name: 'Android App', meta: 'Chrome PWA' },
            ].map(({ icon: Icon, name, meta }) => (
              <div key={name} className="ceramic-surface rounded-xl p-3">
                <Icon className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.7} />
                <div className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">{name}</div>
                <div className="font-mono-num text-[10px] text-[var(--text-muted)]">{meta}</div>
              </div>
            ))}
          </div>
        </BentoCard>
      </div>
    </section>
  );
}
