import { AudioLines, MoonStar, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { BottomSheetModal } from '../ui';

const GROUP_ICONS = [MoonStar, AudioLines, ShieldCheck] as const;

export function WhatsNewModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, fmt } = useTranslation();
  const isDark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'OBSIDIAN_DARK';
  const cardSurface = isDark ? 'bg-[#211D1A] border-[#322B26] text-[#F5F5F4]' : 'bg-[#F3EFEA] border-[#E6DFD5] text-[#1C1917]';

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={fmt(t.workspace.whatsNew.title, { version: __APP_VERSION__ })}
      subtitle={t.workspace.whatsNew.subtitle}
      className={isDark ? '!bg-[#171412] !border-[#322B26] !text-[#F5F5F4]' : '!bg-[#FAF8F5] !border-[#E6DFD5] !text-[#1C1917]'}
    >
      <div className="space-y-3 text-xs" data-testid="whats-new-modal">
        <div className="flex items-center gap-2 rounded-2xl border border-[#D96B38]/35 bg-[#D96B38]/12 px-3.5 py-2.5">
          <Sparkles className="h-4 w-4 shrink-0 text-[#D96B38]" />
          <span className="font-medium">{t.workspace.whatsNew.banner}</span>
        </div>

        {t.workspace.whatsNew.groups.map((grp, idx) => {
          const Icon = GROUP_ICONS[idx % GROUP_ICONS.length];
          return (
            <div key={grp.title} className={`space-y-2 rounded-2xl border p-3.5 ${cardSurface}`}>
              <div className="flex items-center gap-2 font-semibold">
                <Icon className="h-4 w-4 shrink-0 text-[#D96B38]" />
                <span>{grp.title}</span>
              </div>
              <ul className={`space-y-1.5 pl-1 text-[11px] leading-relaxed ${isDark ? 'text-[#CDC2B8]' : 'text-[#5C544E]'}`}>
                {grp.items.map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <Wrench className="mt-0.5 h-3 w-3 shrink-0 text-[#D96B38] opacity-85" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            data-attr="whats-new-close-btn"
            className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl bg-[#D96B38] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#C25928]"
          >
            {t.common.exploreNow}
          </button>
        </div>
      </div>
    </BottomSheetModal>
  );
}
