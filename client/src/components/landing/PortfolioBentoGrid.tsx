import { useState } from 'react';
import {
  CalendarClock,
  Cloud,
  FileSpreadsheet,
  FileText,
  Laptop,
  Leaf,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
  User,
} from 'lucide-react';

const PERSONAS = [
  { id: 'An', role: 'Lập kế hoạch', tone: 'bg-[#F5E4DC] text-[#8E3C20]', reply: 'Hôm nay bạn muốn tập trung vào gì? An sẽ chia gọn 3 khối việc nhé.' },
  { id: 'Claude', role: 'Phân tích', tone: 'bg-[#ECE9E4] text-[#1F1B18]', reply: 'Tuyệt vời! Mình sẽ giúp bạn lên kế hoạch chi tiết cho ngày hôm nay.' },
  { id: 'Mây', role: 'Đồng hành', tone: 'bg-[#E7EFE8] text-[#355A3C]', reply: 'Cậu cứ thở nhẹ một nhịp, Mây xếp lịch thật thoáng để không bị quá tải nha.' },
] as const;

const DAYS = [
  { label: 'Th 2', num: '11' },
  { label: 'Th 3', num: '12' },
  { label: 'Th 4', num: '13' },
  { label: 'Th 5', num: '14' },
  { label: 'Th 6', num: '15', active: true },
  { label: 'Th 7', num: '16' },
  { label: 'CN', num: '17' },
] as const;

const LEGEND = [
  { label: 'Công việc', color: 'bg-[#E3CBB7]' },
  { label: 'Học tập', color: 'bg-[#D7D2EE]' },
  { label: 'Sức khỏe', color: 'bg-[#C7DEC9]' },
  { label: 'Cá nhân', color: 'bg-[#F1D4CD]' },
  { label: 'Khung giờ vàng', color: 'bg-[#D96B43]' },
] as const;

function CardBadge({ icon: Icon, text }: { icon: typeof Sparkles; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E2D9] bg-[#FAF8F5] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6E655F]">
      <Icon className="h-3 w-3 text-[#D96B43]" strokeWidth={1.8} />
      <span>{text}</span>
    </span>
  );
}

export function PortfolioBentoGrid() {
  const [selectedPersona, setSelectedPersona] = useState<'An' | 'Claude' | 'Mây'>('Claude');
  const activePersona = PERSONAS.find((p) => p.id === selectedPersona) ?? PERSONAS[1];

  return (
    <section id="features" aria-label="Tính năng nổi bật của Pixel Planner" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 sm:px-6">
      <div className="mx-auto max-w-2xl space-y-2 text-center">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6E655F]">PIXEL PLANNER · V1.0.2</div>
        <h2 className="font-editorial text-4xl font-semibold text-[#1F1B18] sm:text-5xl">J.A.R.V.I.S. Co-Pilot</h2>
        <p className="text-sm text-[#6E655F] sm:text-base">Hermès Workspace, Trục Ca Đêm qua 00:00, Live Voice HUD và Bảo mật 3 lớp.</p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Card 1: AI Companion Studio */}
        <article className="editorial-card flex flex-col justify-between p-6">
          <div className="space-y-3">
            <CardBadge icon={Sparkles} text="J.A.R.V.I.S. Live HUD" />
            <h3 className="font-editorial text-2xl font-semibold text-[#1F1B18]">AI Companion &amp; Voice HUD</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">
              Trò chuyện rảnh tay với lõi HUD 3 vòng quỹ đạo, Barge-In tức thì và chuẩn hóa theo từng vai trò nghề nghiệp.
            </p>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {PERSONAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPersona(p.id)}
                  className={`flex min-h-[44px] cursor-pointer flex-col items-center rounded-2xl border px-2 py-2 text-center transition-colors ${
                    p.id === selectedPersona ? 'border-[#D96B43] bg-[#FAF8F5]' : 'border-[#E8E2D9] bg-white hover:bg-[#FAF8F5]'
                  }`}
                >
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${p.tone}`}>{p.id[0]}</span>
                  <span className="mt-1 text-xs font-semibold text-[#1F1B18]">{p.id}</span>
                  <span className="text-[10px] text-[#6E655F]">{p.role}</span>
                </button>
              ))}
            </div>
            <div className="space-y-2 rounded-2xl border border-[#F0EAE2] bg-[#FAF8F5] p-3 text-[11px]">
              <div className="flex items-start gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F5E4DC] text-[10px] font-bold text-[#8E3C20]">A</span>
                <div className="rounded-xl bg-white px-2.5 py-1.5 text-[#1F1B18] shadow-2xs">
                  <div className="text-[10px] font-semibold text-[#6E655F]">An</div>
                  Hôm nay bạn muốn tập trung vào gì?
                </div>
              </div>
              <div className="flex items-start justify-end gap-2">
                <div className="rounded-xl bg-[#F5EAE2] px-2.5 py-1.5 text-[#1F1B18]">Mình muốn hoàn thành báo cáo và tập thể dục buổi tối.</div>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E8D7CB] text-[#8E3C20]"><User className="h-3 w-3" /></span>
              </div>
              <div className="flex items-start gap-2">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${activePersona.tone}`}>{activePersona.id[0]}</span>
                <div className="rounded-xl bg-white px-2.5 py-1.5 text-[#1F1B18] shadow-2xs">
                  <div className="text-[10px] font-semibold text-[#6E655F]">{activePersona.id}</div>
                  {activePersona.reply}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-full border border-[#E8E2D9] bg-[#FAF8F5] py-1.5 pl-4 pr-1.5">
            <span className="text-xs text-[#6E655F]">Nhắn tin cho AI...</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D96B43] text-white"><Send className="h-3.5 w-3.5" /></span>
          </div>
        </article>

        {/* Card 2: Smart Time-Blocking & Golden Peak */}
        <article className="editorial-card flex flex-col justify-between p-6">
          <div className="space-y-3">
            <CardBadge icon={CalendarClock} text="Ca Ngày &amp; Ca Đêm" />
            <h3 className="font-editorial text-2xl font-semibold text-[#1F1B18]">Cross-Midnight Timeline</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">Lập lịch thông minh Ca Ngày (06:00–23:00) &amp; Ca Đêm (18:00–06:00) nối liền qua mốc 00:00 · Deep Work.</p>
            <div className="rounded-2xl border border-[#F0EAE2] bg-[#FAF8F5] p-3">
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#1F1B18]">Lịch tuần thông minh</span>
                <span className="rounded-md border border-[#E8E2D9] bg-white px-2 py-0.5 text-[10px] font-medium text-[#6E655F]">Hôm nay</span>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px]">
                {DAYS.map((d) => (
                  <div key={d.label} className="space-y-1">
                    <div className="text-[#6E655F]">{d.label}</div>
                    <div className={`mx-auto flex h-5 w-5 items-center justify-center rounded-full font-semibold ${'active' in d && d.active ? 'bg-[#D96B43] text-white' : 'text-[#1F1B18]'}`}>{d.num}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-4 gap-1.5 text-[10px]">
                <div className="space-y-1.5 pt-2">
                  <div className="rounded-lg bg-[#EBE5DD] px-2 py-2 text-[#1F1B18]">Việc sâu</div>
                  <div className="rounded-lg bg-[#DDE8EF] px-2 py-1.5 text-[#1F1B18]">Họp</div>
                </div>
                <div className="pt-8"><div className="rounded-lg bg-[#DFEDE1] px-2 py-3 text-[#2B4E31]">Dự án</div></div>
                <div className="pt-11"><div className="rounded-lg bg-[#E4E0F2] px-2 py-2.5 text-[#3B3363]">Học tập</div></div>
                <div className="space-y-1.5">
                  <div className="rounded-xl bg-[#D96B43] p-2 text-center text-white shadow-sm">
                    <Sun className="mx-auto mb-0.5 h-3 w-3" />
                    <div className="font-semibold leading-tight">Khung giờ vàng</div>
                    <div className="font-mono-num text-[9px] opacity-90">09:00–12:00</div>
                  </div>
                  <div className="rounded-lg bg-[#EFE4EE] px-1.5 py-1.5 text-center text-[#5B3B54]">Tập thể dục</div>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-[#6E655F]">
            {LEGEND.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1">
                <span className={`h-2 w-2 rounded-full ${item.color}`} />
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        </article>

        {/* Card 3: Local-Only Lock & SQLite RAG */}
        <article id="local-security" className="editorial-card flex scroll-mt-24 flex-col justify-between p-6">
          <div className="space-y-3">
            <CardBadge icon={ShieldCheck} text="Bảo mật tuyệt đối" />
            <h3 className="font-editorial text-2xl font-semibold text-[#1F1B18]">Local-Only Lock &amp; SQLite RAG</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">Dữ liệu của bạn, chỉ thuộc về bạn. Lưu trữ cục bộ, mã hóa mạnh mẽ, truy xuất thông minh với SQLite RAG.</p>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-4 text-center">
              <div className="space-y-2">
                <div className="mx-auto flex h-16 w-14 items-center justify-center rounded-2xl bg-[#D96B43] text-white shadow-[0_12px_24px_-8px_rgba(217,107,67,0.55)]">
                  <Lock className="h-7 w-7" strokeWidth={1.8} />
                </div>
                <div className="text-xs font-bold text-[#1F1B18]">Mã hóa cục bộ</div>
                <p className="text-[10px] leading-snug text-[#6E655F]">Dữ liệu luôn ở trên thiết bị của bạn, an toàn tuyệt đối.</p>
              </div>
              <div className="flex items-center gap-1 text-[#D96B43]" aria-hidden="true">
                <span className="h-1 w-1 rounded-full bg-[#D96B43]" />
                <span className="h-px w-5 border-t border-dashed border-[#D96B43]" />
                <span className="h-1 w-1 rounded-full bg-[#D96B43]" />
              </div>
              <div className="space-y-2">
                <div className="mx-auto flex h-16 w-14 flex-col items-center justify-center gap-1 rounded-2xl border border-[#E8E2D9] bg-[#F3ECE4]">
                  <span className="h-2.5 w-9 rounded-full bg-[#D9CFC2]" />
                  <span className="h-2.5 w-9 rounded-full bg-[#D9CFC2]" />
                  <span className="h-2.5 w-9 rounded-full bg-[#D9CFC2]" />
                </div>
                <div className="text-xs font-bold text-[#1F1B18]">SQLite RAG</div>
                <p className="text-[10px] leading-snug text-[#6E655F]">Truy xuất thông minh, nhanh chóng, không gửi dữ liệu lên đám mây.</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-[#F5EAE2] px-3.5 py-2.5 text-xs text-[#1F1B18]">
            <Leaf className="h-3.5 w-3.5 shrink-0 text-[#D96B43]" />
            <span>Quyền riêng tư là một tính năng, không phải là tùy chọn.</span>
          </div>
        </article>
      </div>

      {/* Bottom Row: 3 Compact Cards */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <article className="editorial-card flex items-center justify-between gap-4 p-6">
          <div className="min-w-0 space-y-2">
            <CardBadge icon={FileText} text="Công cụ mở rộng" />
            <h3 className="font-editorial text-xl font-semibold text-[#1F1B18]">Brain Dump · Disk &amp; Web Audit</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">Tách ghi chú nhanh thành lịch, phân loại thư mục Dry-Run/Undo và quét SEO/Security Headers.</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex h-16 w-12 flex-col items-center justify-center rounded-xl bg-[#4D7BE6] text-white shadow-sm">
              <FileText className="h-5 w-5" />
              <span className="font-mono-num mt-1 text-[9px] font-bold">.docx</span>
            </div>
            <div className="flex h-16 w-12 flex-col items-center justify-center rounded-xl bg-[#248A5A] text-white shadow-sm">
              <FileSpreadsheet className="h-5 w-5" />
              <span className="font-mono-num mt-1 text-[9px] font-bold">.xlsx</span>
            </div>
          </div>
        </article>

        <article className="editorial-card flex flex-col justify-between gap-3 p-6">
          <div className="space-y-2">
            <CardBadge icon={Lock} text="Bảo mật 3 lớp" />
            <h3 className="font-editorial text-xl font-semibold text-[#1F1B18]">MX + OTP 6 Số &amp; Turnstile</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">Chặn email rác, xác thực 6 ô OTP Luxury, khiên Cloudflare Turnstile và 2FA TOTP.</p>
          </div>
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="font-mono-num rounded-2xl border border-[#E8E2D9] bg-[#FAF8F5] px-4 py-2 text-lg font-bold tracking-[0.16em] text-[#1F1B18]">
              4 8 2 &nbsp; 9 1 7
            </div>
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
              <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                <circle cx="22" cy="22" r="18" fill="none" stroke="#F0EAE2" strokeWidth="4" />
                <circle cx="22" cy="22" r="18" fill="none" stroke="#D96B43" strokeWidth="4" strokeDasharray="113" strokeDashoffset="24" strokeLinecap="round" />
              </svg>
              <span className="font-mono-num absolute text-[11px] font-bold text-[#1F1B18]">24s</span>
            </div>
          </div>
        </article>

        <article className="editorial-card flex flex-col justify-between gap-3 p-6">
          <div className="space-y-2">
            <CardBadge icon={RefreshCw} text="Đồng bộ mọi nơi" />
            <h3 className="font-editorial text-xl font-semibold text-[#1F1B18]">Cross-Device Sync</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">Kế hoạch của bạn luôn bên bạn, trên mọi thiết bị.</p>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 text-center text-[10px] text-[#6E655F]">
            <div className="flex flex-col items-center gap-1"><Laptop className="h-8 w-8 text-[#1F1B18]" strokeWidth={1.5} /><span>Mac / Windows</span></div>
            <Cloud className="h-4 w-4 text-[#D96B43]" />
            <div className="flex flex-col items-center gap-1"><Smartphone className="h-7 w-7 text-[#1F1B18]" strokeWidth={1.5} /><span>iPhone / Android</span></div>
            <Cloud className="h-4 w-4 text-[#D96B43]" />
            <div className="flex flex-col items-center gap-1"><Tablet className="h-7 w-7 text-[#1F1B18]" strokeWidth={1.5} /><span>iPad / Tablet</span></div>
          </div>
        </article>
      </div>
    </section>
  );
}
