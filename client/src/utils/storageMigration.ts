const STORAGE_VERSION_KEY = 'pp_storage_version';
const TARGET_STORAGE_VERSION = 'v3.2';
const LEGACY_PATTERNS = [/aiVibe/i, /IT_CODER/, /GYMER_BRO/, /bgm-coder/];

/** Clears obsolete legacy preferences/cache keys once when upgrading to v3.2. */
export function runStorageAndCacheMigration(): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem(STORAGE_VERSION_KEY) === TARGET_STORAGE_VERSION) return;

    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || key.startsWith('firebase:')) continue;
      const val = window.localStorage.getItem(key) ?? '';
      if (
        LEGACY_PATTERNS.some((re) => re.test(key) || re.test(val)) ||
        key === 'pixel-planner-onboarding' ||
        key === 'pixel-planner-ai-vibe'
      ) {
        keysToRemove.push(key);
      }
    }

    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
    window.localStorage.setItem(STORAGE_VERSION_KEY, TARGET_STORAGE_VERSION);

    if ('caches' in window) {
      void window.caches
        .keys()
        .then((names) =>
          Promise.all(
            names
              .filter((name) => !name.includes(TARGET_STORAGE_VERSION))
              .map((name) => window.caches.delete(name))
          )
        )
        .catch(() => {});
    }
  } catch {
    // Ignore storage access errors in restricted private browsing modes
  }
}
