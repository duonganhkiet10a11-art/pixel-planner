import { useState } from 'react';
import type { PastelTheme } from '../../types/models';
import { ANALYTICS_EVENTS, trackEvent } from '../../utils/analytics';
import { downloadPersonalizedDocxGuide } from '../../utils/clientDocxFallback';
import { LandingDownloadFooter } from './LandingDownloadFooter';
import { LandingHero } from './LandingHero';
import { LandingNavbar } from './LandingNavbar';
import { PlatformInstallModal, type InstallPlatformTab } from './PlatformInstallModal';
import { PortfolioBentoGrid } from './PortfolioBentoGrid';
import { PortfolioVideoShowcase } from './PortfolioVideoShowcase';

interface LandingShowcaseProps {
  canReturnToWorkspace: boolean;
  activeTheme: PastelTheme;
  onSelectTheme: (theme: PastelTheme) => void;
  onOpenAuth: () => void;
  onEnterWorkspace: () => void;
}

export function LandingShowcase({
  onEnterWorkspace,
}: LandingShowcaseProps) {
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [installTab, setInstallTab] = useState<InstallPlatformTab>('windows');

  const handleOpenWorkspace = () => {
    onEnterWorkspace();
  };

  const handleDownloadDocx = async () => {
    setDownloadingDocx(true);
    try {
      await downloadPersonalizedDocxGuide({
        companionName: 'Claude',
        profession: 'IT_DEV',
      });
      trackEvent(ANALYTICS_EVENTS.GUIDE_DOCX_DOWNLOADED, {
        source: 'landing_hero',
        companion: 'Claude',
        profession: 'IT_DEV',
      });
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handleSelectPlatform = (tab: InstallPlatformTab) => {
    setInstallTab(tab);
    setInstallModalOpen(true);
  };

  return (
    <div className="min-h-dvh w-full overflow-x-clip bg-[#FAF8F5] text-[#1F1B18]">
      <LandingNavbar onEnterWorkspace={handleOpenWorkspace} />

      <main className="space-y-20 pb-8 sm:space-y-24">
        <LandingHero
          downloadingDocx={downloadingDocx}
          onEnterWorkspace={handleOpenWorkspace}
          onDownloadDocx={() => void handleDownloadDocx()}
        />

        <PortfolioVideoShowcase />

        <PortfolioBentoGrid />

        <LandingDownloadFooter onSelectPlatform={handleSelectPlatform} />
      </main>

      <PlatformInstallModal
        open={installModalOpen}
        initialTab={installTab}
        onClose={() => setInstallModalOpen(false)}
      />
    </div>
  );
}
