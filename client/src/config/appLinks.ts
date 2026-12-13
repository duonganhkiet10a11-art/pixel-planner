/** Canonical production links — never derived from window.location (avoids 127.0.0.1 / localhost leaks). */
export const PRODUCTION_APP_URL = 'https://pixel-planner-153.web.app/?view=workspace';

export const GITHUB_REPO_URL = 'https://github.com/duonganhkiet10a11-art/pixel-planner';

export const RELEASE_BASE =
  'https://github.com/duonganhkiet10a11-art/pixel-planner-releases/releases/download/v1.0.2';

export const WINDOWS_EXE_URL = `${RELEASE_BASE}/Pixel-Planner-Setup-1.0.2.exe`;
export const ANDROID_APK_URL = `${RELEASE_BASE}/Pixel-Planner-1.0.2.apk`;
export const IOS_MOBILECONFIG_PATH = '/downloads/Pixel-Planner-iOS.mobileconfig';
