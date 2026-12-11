import type { InstallPlatformTab } from './PlatformInstallModal';

import { ANDROID_APK_URL, IOS_MOBILECONFIG_PATH, WINDOWS_EXE_URL } from '../../config/appLinks';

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
    href: WINDOWS_EXE_URL,
    filename: 'Pixel-Planner-Setup-1.0.2.exe',
    meta: '~252 MB · Windows 10/11 64-bit',
    secondaryLabel: 'Hoặc cài bản Web siêu nhẹ (PWA)',
    external: true,
  },
  android: {
    id: 'android',
    href: ANDROID_APK_URL,
    filename: 'Pixel-Planner-1.0.2.apk',
    meta: '~22 MB · Android 8.0+',
    secondaryLabel: 'Xem hướng dẫn cài APK',
    external: true,
  },
  iphone: {
    id: 'iphone',
    href: IOS_MOBILECONFIG_PATH,
    filename: 'Pixel-Planner-iOS.mobileconfig',
    meta: '~30 KB · iOS 15+ · Hồ sơ Web Clip',
    secondaryLabel: 'Xem hướng dẫn 3 bước cài qua Safari',
    external: false,
  },
};
