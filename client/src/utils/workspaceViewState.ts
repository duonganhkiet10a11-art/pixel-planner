const GUEST_ENTERED_KEY = 'pp_guest_entered_v1';
const HAS_USED_APP_KEY = 'pp_has_used_app_v1';
const VIEW_MODE_SESSION_KEY = 'pp_view_mode_v1';

export type WorkspaceViewMode = 'auto' | 'landing' | 'workspace';

export function isStandaloneAppMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const navStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const displayStandalone = window.matchMedia('(display-mode: standalone)').matches;
    const isElectron = /Electron/i.test(window.navigator.userAgent) || Boolean((window as unknown as { electronAPI?: unknown }).electronAPI);
    return navStandalone || displayStandalone || isElectron;
  } catch {
    return false;
  }
}

export function hasSavedAuthOrUsage(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage.getItem(HAS_USED_APP_KEY) === '1') return true;
    if (window.localStorage.getItem(GUEST_ENTERED_KEY) === '1') return true;
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('firebase:authUser:')) return true;
    }
  } catch {
    // ignore storage restriction
  }
  return false;
}

export function readGuestEntered(): boolean {
  return hasSavedAuthOrUsage() || isStandaloneAppMode();
}

export function readInitialViewMode(): WorkspaceViewMode {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('showcase') === '1' || params.get('view') === 'landing') return 'landing';
      if (params.get('view') === 'workspace') return 'workspace';
      if (isStandaloneAppMode()) return 'workspace';
      const saved = window.sessionStorage.getItem(VIEW_MODE_SESSION_KEY);
      if (saved === 'landing' || saved === 'workspace') return saved;
      if (hasSavedAuthOrUsage()) return 'workspace';
    }
  } catch {
    // ignore storage restriction
  }
  return 'auto';
}

export function persistViewState(mode: 'landing' | 'workspace', markGuestEntered = false): void {
  try {
    if (markGuestEntered || mode === 'workspace') {
      window.localStorage.setItem(GUEST_ENTERED_KEY, '1');
      window.localStorage.setItem(HAS_USED_APP_KEY, '1');
    }
    window.sessionStorage.setItem(VIEW_MODE_SESSION_KEY, mode);
  } catch {
    // ignore storage restriction
  }
}
