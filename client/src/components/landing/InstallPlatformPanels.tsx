import type { ReactNode } from 'react';
import { Bell, Compass, Download, MonitorDown, MoreVertical, PlusSquare, Share, Smartphone, Zap } from 'lucide-react';
import { ANDROID_APK_URL, IOS_MOBILECONFIG_PATH, WINDOWS_EXE_URL } from '../../config/appLinks';
import { useTranslation } from '../../i18n/I18nContext';

const CARD = 'rounded-2xl border border-[#E6DFD5] bg-[#F3EFEA] p-3.5 text-[#1C1917]';
const CTA =
  'flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D96B38] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#C25928]';

function StepRow({ n, icon, title, detail }: { n: number; icon: ReactNode; title: string; detail: ReactNode }) {
  return (
    <li className={`${CARD} flex items-start gap-3`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D96B38]/12 text-[#D96B38]">
        {icon}
      </span>
      <div className="min-w-0 text-xs leading-relaxed text-[#5C544E]">
        <div className="font-semibold text-[#1C1917]">({n}) {title}</div>
        <p className="mt-0.5">{detail}</p>
      </div>
    </li>
  );
}

export function WindowsPanel() {
  const { t } = useTranslation();
  return (
    <div className="space-y-3" data-testid="install-panel-windows">
      <a href={WINDOWS_EXE_URL} download rel="noopener noreferrer" className={CTA} data-testid="download-exe">
        <Download className="h-4 w-4" />
        {t.landing.download.windowsDownloadBtn}
      </a>
      <p className="text-center text-[11px] text-[#6E655F]">{t.landing.download.platforms.windows.meta}</p>
      <div className={`${CARD} flex items-start gap-3 text-xs text-[#5C544E]`}>
        <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B38]" />
        <span>{t.landing.download.windowsHint1}</span>
      </div>
      <div className={`${CARD} flex items-start gap-3 text-xs text-[#5C544E]`}>
        <MonitorDown className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B38]" />
        <span>{t.landing.download.windowsHint2}</span>
      </div>
    </div>
  );
}

export function IphonePanel() {
  const { t } = useTranslation();
  const icons = [<Compass className="h-4 w-4" key="1" />, <Share className="h-4 w-4" key="2" />, <PlusSquare className="h-4 w-4" key="3" />];
  return (
    <div className="space-y-3" data-testid="install-panel-iphone">
      <ol className="space-y-2.5">
        {t.landing.download.iphoneSteps.map((s, idx) => (
          <StepRow key={s.title} n={idx + 1} icon={icons[idx]} title={s.title} detail={s.detail} />
        ))}
      </ol>
      <a href={IOS_MOBILECONFIG_PATH} download="Pixel-Planner-iOS.mobileconfig" className={CTA} data-testid="download-mobileconfig">
        <Download className="h-4 w-4" />
        {t.landing.download.iphoneProfileBtn}
      </a>
      <div className="flex items-start gap-2 rounded-xl bg-[#D96B38]/10 p-3 text-[11px] leading-relaxed text-[#5C544E]">
        <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D96B38]" />
        <span>{t.landing.download.iphonePushHint}</span>
      </div>
    </div>
  );
}

export function AndroidPanel() {
  const { t } = useTranslation();
  return (
    <div className="space-y-3" data-testid="install-panel-android">
      <section className={`${CARD} space-y-2 border-[#D96B38]`} data-testid="android-option-pwa">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold text-[#1C1917]">{t.landing.download.androidOption1Title}</h4>
          <span className="rounded-full bg-[#D96B38] px-2 py-0.5 text-[10px] font-semibold text-white">{t.landing.download.androidRecommended}</span>
        </div>
        <p className="flex flex-wrap items-center gap-1 text-xs leading-relaxed text-[#5C544E]">
          <MoreVertical className="inline h-3.5 w-3.5" /> {t.landing.download.androidOption1Desc}
        </p>
        <p className="flex items-center gap-1.5 text-[11px] text-[#6E655F]">
          <Smartphone className="h-3.5 w-3.5" /> {t.landing.download.androidOption1Sub}
        </p>
      </section>
      <section className={`${CARD} space-y-2`} data-testid="android-option-apk">
        <h4 className="text-xs font-bold text-[#1C1917]">{t.landing.download.androidOption2Title}</h4>
        <a href={ANDROID_APK_URL} download rel="noopener noreferrer" className={CTA} data-testid="download-apk">
          <Download className="h-4 w-4" />
          {t.landing.download.androidApkBtn}
        </a>
        <p className="text-[11px] leading-relaxed text-[#6E655F]">{t.landing.download.androidApkHint}</p>
      </section>
    </div>
  );
}
