import { useState } from 'react';
import {
  CalendarClock, Cloud, FileSpreadsheet, FileText, Laptop, Leaf, Lock, RefreshCw,
  Send, ShieldCheck, Smartphone, Sparkles, Sun, Tablet, User,
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';

const PERSONAS = [
  { id: 'Minh', tone: 'bg-[#F5E4DC] text-[#8E3C20]' },
  { id: 'Chuyên sâu', tone: 'bg-[#ECE9E4] text-[#1F1B18]' },
  { id: 'Trực tuyến', tone: 'bg-[#E7EFE8] text-[#355A3C]' },
] as const;

function CardBadge({ icon: Icon, text }: { icon: typeof Sparkles; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E2D9] bg-[#FAF8F5] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6E655F]">
      <Icon className="h-3 w-3 text-[#D96B38]" strokeWidth={1.8} />
      <span>{text}</span>
    </span>
  );
}

const WHITE_CARD = 'rounded-3xl border border-[#E8E2D9] bg-white p-6 shadow-[0_12px_32px_-8px_rgba(31,27,24,0.06)]';

export function PortfolioBentoGrid() {
  const { t } = useTranslation();
  const [selectedPersona, setSelectedPersona] = useState<'Minh' | 'Chuyên sâu' | 'Trực tuyến'>('Minh');

  return (
    <section id="features" aria-label={t.landing.bento.title} className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 sm:px-6">
      <div className="mx-auto max-w-2xl space-y-2 text-center">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6E655F]">{t.landing.bento.eyebrow}</div>
        <h2 className="font-editorial text-4xl font-semibold text-[#1F1B18] sm:text-5xl">{t.landing.bento.title}</h2>
        <p className="text-sm text-[#6E655F] sm:text-base">{t.landing.bento.subtitle}</p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Card 1 */}
        <article className={`${WHITE_CARD} flex flex-col justify-between`}>
          <div className="space-y-3">
            <CardBadge icon={Sparkles} text={t.landing.bento.card1Badge} />
            <h3 className="font-editorial text-2xl font-semibold text-[#1F1B18]">{t.landing.bento.card1Title}</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">{t.landing.bento.card1Desc}</p>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {PERSONAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPersona(p.id)}
                  className={`flex min-h-[44px] cursor-pointer flex-col items-center rounded-2xl border px-2 py-2 text-center transition-colors ${
                    p.id === selectedPersona ? 'border-[#D96B38] bg-[#FAF8F5]' : 'border-[#E8E2D9] bg-white hover:bg-[#FAF8F5]'
                  }`}
                >
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${p.tone}`}>{p.id[0]}</span>
                  <span className="mt-1 text-xs font-semibold text-[#1F1B18]">{p.id}</span>
                </button>
              ))}
            </div>
            <div className="space-y-2 rounded-2xl border border-[#F0EAE2] bg-[#FAF8F5] p-3 text-[11px]">
              <div className="flex items-start justify-end gap-2">
                <div className="rounded-xl bg-[#F5EAE2] px-2.5 py-1.5 text-[#1F1B18]">{t.landing.bento.card1UserMsg}</div>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E8D7CB] text-[#8E3C20]"><User className="h-3 w-3" /></span>
              </div>
              <div className="flex items-start gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ECE9E4] text-[10px] font-bold text-[#1F1B18]">
                  {selectedPersona[0]}
                </span>
                <div className="rounded-xl bg-white px-2.5 py-1.5 text-[#1F1B18] shadow-2xs">
                  <div className="text-[10px] font-semibold text-[#6E655F]">{selectedPersona}</div>
                  {t.landing.bento.card2Desc}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-full border border-[#E8E2D9] bg-[#FAF8F5] py-1.5 pl-4 pr-1.5">
            <span className="text-xs text-[#6E655F]">{t.landing.bento.card1InputPlaceholder}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D96B38] text-white"><Send className="h-3.5 w-3.5" /></span>
          </div>
        </article>

        {/* Card 2 */}
        <article className={`${WHITE_CARD} flex flex-col justify-between`}>
          <div className="space-y-3">
            <CardBadge icon={CalendarClock} text={t.landing.bento.card2Badge} />
            <h3 className="font-editorial text-2xl font-semibold text-[#1F1B18]">{t.landing.bento.card2Title}</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">{t.landing.bento.card2Desc}</p>
            <div className="rounded-2xl border border-[#F0EAE2] bg-[#FAF8F5] p-3">
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#1F1B18]">{t.workspace.schedule.modeWeek}</span>
                <span className="rounded-md border border-[#E8E2D9] bg-white px-2 py-0.5 text-[10px] font-medium text-[#6E655F]">{t.workspace.schedule.todayBtn}</span>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px]">
                {t.common.weekdaysShort.map((d, i) => (
                  <div key={d} className="space-y-1">
                    <div className="text-[#6E655F]">{d}</div>
                    <div className={`mx-auto flex h-5 w-5 items-center justify-center rounded-full font-semibold ${i === 4 ? 'bg-[#D96B38] text-white' : 'text-[#1F1B18]'}`}>{11 + i}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-1.5 text-[10px]">
                <div className="rounded-lg bg-[#EBE5DD] px-2 py-2 font-medium text-[#1F1B18]">{t.common.categories.WORK}</div>
                <div className="rounded-lg bg-[#DFEDE1] px-2 py-2 font-medium text-[#2B4E31]">{t.common.categories.HEALTH}</div>
                <div className="rounded-xl bg-[#D96B38] p-2 text-center text-white shadow-sm">
                  <Sun className="mx-auto mb-0.5 h-3 w-3" />
                  <div className="font-mono-num text-[9px] font-semibold">22:00–02:00</div>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-[#6E655F]">
            {(['WORK', 'STUDY', 'HEALTH', 'PERSONAL'] as const).map((cat) => (
              <span key={cat} className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#D96B38]" />
                <span>{t.common.categories[cat]}</span>
              </span>
            ))}
          </div>
        </article>

        {/* Card 3 */}
        <article id="local-security" className={`${WHITE_CARD} flex scroll-mt-24 flex-col justify-between`}>
          <div className="space-y-3">
            <CardBadge icon={ShieldCheck} text={t.landing.bento.card3Badge} />
            <h3 className="font-editorial text-2xl font-semibold text-[#1F1B18]">{t.landing.bento.card3Title}</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">{t.landing.bento.card3Desc}</p>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-4 text-center">
              <div className="space-y-2">
                <div className="mx-auto flex h-16 w-14 items-center justify-center rounded-2xl bg-[#D96B38] text-white shadow-[0_12px_24px_-8px_rgba(217,107,56,0.55)]">
                  <Lock className="h-7 w-7" strokeWidth={1.8} />
                </div>
                <div className="text-xs font-bold text-[#1F1B18]">AES-256-GCM</div>
              </div>
              <div className="flex items-center gap-1 text-[#D96B38]" aria-hidden="true">
                <span className="h-1 w-1 rounded-full bg-[#D96B38]" />
                <span className="h-px w-5 border-t border-dashed border-[#D96B38]" />
                <span className="h-1 w-1 rounded-full bg-[#D96B38]" />
              </div>
              <div className="space-y-2">
                <div className="mx-auto flex h-16 w-14 flex-col items-center justify-center gap-1 rounded-2xl border border-[#E8E2D9] bg-[#F3ECE4]">
                  <span className="h-2.5 w-9 rounded-full bg-[#D9CFC2]" />
                  <span className="h-2.5 w-9 rounded-full bg-[#D9CFC2]" />
                  <span className="h-2.5 w-9 rounded-full bg-[#D9CFC2]" />
                </div>
                <div className="text-xs font-bold text-[#1F1B18]">SQLite RAG</div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-[#F5EAE2] px-3.5 py-2.5 text-xs text-[#1F1B18]">
            <Leaf className="h-3.5 w-3.5 shrink-0 text-[#D96B38]" />
            <span>{t.landing.bento.card3VaultDesc}</span>
          </div>
        </article>
      </div>

      {/* Bottom Row: 3 Compact Cards */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <article className={`${WHITE_CARD} flex items-center justify-between gap-4`}>
          <div className="min-w-0 space-y-2">
            <CardBadge icon={FileText} text={t.workspace.schedule.brainDump} />
            <h3 className="font-editorial text-xl font-semibold text-[#1F1B18]">Brain Dump · Disk &amp; Web Audit</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">{t.landing.demo.chapters[3].caption}</p>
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

        <article className={`${WHITE_CARD} flex flex-col justify-between gap-3`}>
          <div className="space-y-2">
            <CardBadge icon={Lock} text={t.landing.bento.card3VaultBadge} />
            <h3 className="font-editorial text-xl font-semibold text-[#1F1B18]">MX + OTP &amp; Turnstile</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">{t.landing.bento.card3Desc}</p>
          </div>
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="font-mono-num rounded-2xl border border-[#E8E2D9] bg-[#FAF8F5] px-4 py-2 text-lg font-bold tracking-[0.16em] text-[#1F1B18]">
              4 8 2 &nbsp; 9 1 7
            </div>
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
              <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                <circle cx="22" cy="22" r="18" fill="none" stroke="#F0EAE2" strokeWidth="4" />
                <circle cx="22" cy="22" r="18" fill="none" stroke="#D96B38" strokeWidth="4" strokeDasharray="113" strokeDashoffset="24" strokeLinecap="round" />
              </svg>
              <span className="font-mono-num absolute text-[11px] font-bold text-[#1F1B18]">24s</span>
            </div>
          </div>
        </article>

        <article className={`${WHITE_CARD} flex flex-col justify-between gap-3`}>
          <div className="space-y-2">
            <CardBadge icon={RefreshCw} text={t.landing.bento.card3BannerTitle} />
            <h3 className="font-editorial text-xl font-semibold text-[#1F1B18]">{t.landing.bento.card3BannerTitle}</h3>
            <p className="text-xs leading-relaxed text-[#6E655F]">{t.landing.bento.card3BannerSub}</p>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 text-center text-[10px] text-[#6E655F]">
            <div className="flex flex-col items-center gap-1"><Laptop className="h-8 w-8 text-[#1F1B18]" strokeWidth={1.5} /><span>Windows / Web</span></div>
            <Cloud className="h-4 w-4 text-[#D96B38]" />
            <div className="flex flex-col items-center gap-1"><Smartphone className="h-7 w-7 text-[#1F1B18]" strokeWidth={1.5} /><span>iPhone / Android</span></div>
            <Cloud className="h-4 w-4 text-[#D96B38]" />
            <div className="flex flex-col items-center gap-1"><Tablet className="h-7 w-7 text-[#1F1B18]" strokeWidth={1.5} /><span>iPad / Tablet</span></div>
          </div>
        </article>
      </div>
    </section>
  );
}
