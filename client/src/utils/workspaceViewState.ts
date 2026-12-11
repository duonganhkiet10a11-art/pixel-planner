const GUEST_ENTERED_KEY = 'pp_guest_entered_v1';
const VIEW_MODE_SESSION_KEY = 'pp_view_mode_v1';

export type WorkspaceViewMode = 'auto' | 'landing' | 'workspace';

export function readGuestEntered(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(GUEST_ENTERED_KEY) === '1';
  } catch {
    return false;
  }
}

export function readInitialViewMode(): WorkspaceViewMode {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('showcase') === '1' || params.get('view') === 'landing') return 'landing';
      if (params.get('view') === 'workspace') return 'workspace';
      const saved = window.sessionStorage.getItem(VIEW_MODE_SESSION_KEY);
      if (saved === 'landing' || saved === 'workspace') return saved;
    }
  } catch {
    // ignore storage restriction
  }
  return 'auto';
}

export function persistViewState(mode: 'landing' | 'workspace', markGuestEntered = false): void {
  try {
    if (markGuestEntered) window.localStorage.setItem(GUEST_ENTERED_KEY, '1');
    window.sessionStorage.setItem(VIEW_MODE_SESSION_KEY, mode);
  } catch {
    // ignore storage restriction
  }
}
