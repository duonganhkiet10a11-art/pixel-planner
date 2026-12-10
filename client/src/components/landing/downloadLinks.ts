import type { InstallPlatformTab } from './PlatformInstallModal';

const RELEASE_BASE = 'https://github.com/duonganhkiet10a11-art/pixel-planner-releases/releases/download/v1.0.2';

export interface DownloadTarget {
  id: InstallPlatformTab;
  href: string;
  filename: string;
  meta: string;
  secondaryLabel: string;
  external: boolean;
}

export const DOWNLOAD_TARGETS: Record<InstallPlatformTab, DownloadTarget> = {
  windows: {
    id: 'windows',
    href: `${RELEASE_BASE}/Pixel-Planner-Setup-1.0.2.exe`,
    filename: 'Pixel-Planner-Setup-1.0.2.exe',
    meta: '~252 MB · Windows 10/11 64-bit',
    secondaryLabel: 'Hoặc cài bản Web siêu nhẹ (PWA)',
    external: true,
  },
  android: {
    id: 'android',
    href: `${RELEASE_BASE}/Pixel-Planner-1.0.2.apk`,
    filename: 'Pixel-Planner-1.0.2.apk',
    meta: '~22 MB · Android 8.0+',
    secondaryLabel: 'Xem hướng dẫn cài APK',
    external: true,
  },
  iphone: {
    id: 'iphone',
    href: '/downloads/Pixel-Planner-iOS.mobileconfig',
    filename: 'Pixel-Planner-iOS.mobileconfig',
    meta: '~30 KB · iOS 15+ · Hồ sơ Web Clip',
    secondaryLabel: 'Xem hướng dẫn 2 bước: Cài đặt → Đã tải về hồ sơ',
    external: false,
  },
};
