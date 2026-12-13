import {
  ArrowRight,
  CalendarDays,
  Check,
  Code2,
  FileDown,
  HeartPulse,
  LayoutList,
  Lock,
  MonitorSmartphone,
  Plus,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { GITHUB_REPO_URL } from '../../config/appLinks';

interface LandingHeroProps {
  downloadingDocx: boolean;
  onEnterWorkspace: () => void;
  onDownloadDocx: () => void;
}

const PREVIEW_TASKS = [
  { title: 'Hoàn thiện bản thảo proposal', time: '09:00', done: true },
  { title: 'Trả lời email đối tác', time: '10:30', done: true },
  { title: 'Đọc sách 30 phút', time: '13:00', done: false },
  { title: 'Tập thể dục', time: '17:00', done: false },
  { title: 'Chuẩn bị kế hoạch tuần sau', time: '20:00', done: false },
] as const;

const PREVIEW_BLOCKS = [
  {
    hour: '09:00',
    title: 'Hoàn thiện bản thảo proposal',
    span: '09:00 – 10:30',
    tag: 'Công việc',
    tone: 'bg-[#F5E4DC] border-[#E8C5B6] text-[#8E3C20]',
  },
  {
    hour: '11:00',
    title: 'Deep Work',
    span: '11:00 – 12:30',
    tag: 'Tập trung',
    tone: 'bg-[#F3ECE4] border-[#E4D8CA] text-[#5B4F46]',
  },
  {
    hour: '13:00',
    title: 'Đọc sách',
    span: '13:00 – 14:00',
    tag: 'Cá nhân',
    tone: 'bg-[#E7EFE8] border-[#CBE0CE] text-[#355A3C]',
  },
  {
    hour: '17:00',
    title: 'Tập thể dục',
    span: '17:00 – 18:00',
    tag: 'Sức khỏe',
    tone: 'bg-[#F7E7E4] border-[#ECCBC5] text-[#8F3E37]',
  },
] as const;

const MOBILE_GUARANTEES = [
  { Icon: Lock, label: 'Dữ liệu nằm trên thiết bị của bạn' },
  { Icon: MonitorSmartphone, label: 'Đồng bộ đa nền tảng' },
  { Icon: ShieldCheck, label: 'Bảo mật 2 lớp an tâm tuyệt đối' },
] as const;

export function LandingHero({
  downloadingDocx,
  onEnterWorkspace,
  onDownloadDocx,
}: LandingHeroProps) {
  return (
    <section id="top" className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
      <div className="mx-auto max-w-3xl space-y-5 text-center">
        <div className="inline-flex items-center rounded-full border border-[#E8E2D9] bg-[#F3ECE4] px-4 py-1.5 text-xs font-medium text-[#6E655F]">
          J.A.R.V.I.S. Executive Co-Pilot · v1.0.2 · Bảo mật 3 lớp
        </div>

        <h1 className="font-editorial mx-auto max-w-[18ch] text-balance text-[36px] font-semibold leading-[1.12] text-[#1F1B18] sm:text-[52px]">
          Trợ lý AI điều hành công việc theo nhịp Ca Ngày &amp; Ca Đêm
        </h1>

        <p className="mx-auto max-w-xl text-pretty text-[15px] leading-[1.65] text-[#6E655F] sm:text-base">
          Hermès Workspace tối giản, J.A.R.V.I.S. Voice HUD, Trục giờ vắt qua 00:00, Web Auditor và bảo mật OTP + Cloudflare Turnstile.
        </p>

        <div className="flex flex-col items-stretch justify-center gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
          <button
            type="button"
            data-attr="hero-open-workspace"
            onClick={onEnterWorkspace}
            className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#D96B43] px-7 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(217,107,67,0.5)] transition-colors hover:bg-[#C55B34] sm:w-auto"
          >
            <span>Trải nghiệm ngay</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
          </button>

          <button
            type="button"
            disabled={downloadingDocx}
            data-attr="hero-download-docx"
            onClick={onDownloadDocx}
            className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#D96B43]/40 bg-white px-7 text-sm font-semibold text-[#1F1B18] transition-colors hover:border-[#D96B43] disabled:opacity-60 sm:w-auto"
          >
            <FileDown className="h-4 w-4 text-[#D96B43]" strokeWidth={1.8} />
            <span>{downloadingDocx ? 'Đang tạo .docx...' : 'Tải Cẩm nang .docx'}</span>
          </button>

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-attr="hero-github-repo"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[#E8E2D9] bg-[#FAF8F5] px-6 text-sm font-semibold text-[#1F1B18] transition-colors hover:border-[#1F1B18] sm:w-auto"
          >
            <Code2 className="h-4 w-4 text-[#D96B43]" strokeWidth={1.8} />
            <span>Mã nguồn mở trên GitHub</span>
          </a>
        </div>
      </div>

      {/* macOS Browser Frame Showcase */}
      <div className="mx-auto mt-10 max-w-5xl overflow-hidden rounded-3xl border border-[#E8E2D9] bg-white shadow-[0_24px_60px_-16px_rgba(31,27,24,0.12)] sm:mt-12">
        <div className="flex h-10 items-center justify-between border-b border-[#E8E2D9] bg-[#FAF8F5] px-4">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
          </div>
          <span className="text-[11px] font-medium text-[#6E655F]">
            pixel-planner.app · Studio
          </span>
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F3ECE4] text-[10px] font-bold text-[#1F1B18]">
            M
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[190px_1fr] lg:grid-cols-[190px_285px_1fr]">
          {/* Left Workspace Sidebar */}
          <aside className="hidden flex-col justify-between border-r border-[#E8E2D9] bg-[#FAF8F5]/70 p-3.5 md:flex">
            <div className="space-y-4">
              <div className="flex items-center gap-2 px-1">
                <BrandLogo size="xs" />
                <span className="font-editorial text-sm font-semibold text-[#1F1B18]">Pixel Planner</span>
              </div>
              <div className="space-y-1 text-xs">
                {[
                  { Icon: Sun, label: 'Hôm nay', active: true },
                  { Icon: LayoutList, label: 'Việc cần làm', active: false },
                  { Icon: CalendarDays, label: 'Lịch', active: false },
                  { Icon: Sparkles, label: 'AI Trợ lý', active: false },
                  { Icon: HeartPulse, label: 'Thói quen', active: false },
                  { Icon: Settings, label: 'Cài đặt', active: false },
                ].map(({ Icon, label, active }) => (
                  <div
                    key={label}
                    className={`flex items-center gap-2 rounded-xl px-2.5 py-2 ${
                      active
                        ? 'bg-[#F5EAE2] font-semibold text-[#D96B43]'
                        : 'text-[#6E655F]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E8E2D9] bg-white p-2.5 text-[11px]">
              <div className="flex items-center gap-1.5 font-semibold text-[#1F1B18]">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>Đang hoạt động (Local)</span>
              </div>
              <p className="mt-0.5 text-[10px] text-[#6E655F]">
                Dữ liệu chỉ trên thiết bị của bạn
              </p>
            </div>
          </aside>

          {/* Center Todo + Mini AI Prompt */}
          <div className="hidden flex-col justify-between border-r border-[#E8E2D9] p-4 lg:flex">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#1F1B18]">Việc cần làm</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E8E2D9] text-[#D96B43]">
                  <Plus className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px]">
                <span className="rounded-full bg-[#F5EAE2] px-2.5 py-0.5 font-semibold text-[#D96B43]">Tất cả</span>
                <span className="rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-[#6E655F]">Công việc</span>
                <span className="rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-[#6E655F]">Cá nhân</span>
              </div>
              <div className="space-y-1.5">
                {PREVIEW_TASKS.map((t) => (
                  <div
                    key={t.title}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#F0EAE2] px-2.5 py-2 text-[11px]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded ${
                          t.done ? 'bg-[#D96B43] text-white' : 'border border-[#D5CCC1]'
                        }`}
                      >
                        {t.done && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                      </span>
                      <span className="truncate text-[#1F1B18]">{t.title}</span>
                    </div>
                    <span className="font-mono-num shrink-0 text-[10px] text-[#6E655F]">{t.time}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 rounded-2xl border border-[#E8E2D9] bg-[#FAF8F5] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1F1B18]">
                <Sparkles className="h-3.5 w-3.5 text-[#D96B43]" />
                <span>Chat với AI</span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#E8E2D9] bg-white px-2.5 py-2">
                <span className="line-clamp-2 text-[10px] leading-snug text-[#6E655F]">
                  Hôm nay tôi khá mệt, hãy sắp xếp lại lịch với các task quan trọng trước nhé!
                </span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D96B43] text-white">
                  <Send className="h-3 w-3" />
                </span>
              </div>
            </div>
          </div>

          {/* Right Day Timeline */}
          <div className="p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#1F1B18]">Hôm nay</span>
                <span className="text-xs text-[#6E655F]">Thứ 5, 24 Tháng 4</span>
              </div>
              <div className="inline-flex rounded-full border border-[#E8E2D9] bg-[#FAF8F5] p-0.5 text-[10px]">
                <span className="rounded-full bg-[#F5EAE2] px-2.5 py-0.5 font-semibold text-[#D96B43]">Ngày</span>
                <span className="px-2.5 py-0.5 text-[#6E655F]">Tuần</span>
                <span className="px-2.5 py-0.5 text-[#6E655F]">Tháng</span>
              </div>
            </div>

            <div className="space-y-2">
              {PREVIEW_BLOCKS.map((blk) => (
                <div key={blk.hour} className="grid grid-cols-[44px_1fr] items-center gap-2.5">
                  <span className="font-mono-num text-[11px] text-[#6E655F]">{blk.hour}</span>
                  <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${blk.tone}`}>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">{blk.title}</div>
                      <div className="font-mono-num text-[10px] opacity-80">{blk.span}</div>
                    </div>
                    <span className="shrink-0 rounded-full bg-white/75 px-2.5 py-0.5 text-[10px] font-semibold">
                      {blk.tag}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile 3-Guarantee Strip */}
      <div className="mt-6 grid grid-cols-3 gap-2 md:hidden">
        {MOBILE_GUARANTEES.map(({ Icon, label }) => (
          <div
            key={label}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-[#E8E2D9] bg-white px-2 py-3 text-center"
          >
            <Icon className="h-4 w-4 text-[#6E655F]" strokeWidth={1.7} />
            <span className="text-[11px] leading-tight text-[#6E655F]">{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
