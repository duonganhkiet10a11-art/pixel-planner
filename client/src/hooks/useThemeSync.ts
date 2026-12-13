import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  applyThemeToDocument,
  PASTEL_THEMES,
  readStoredTheme,
  THEME_STORAGE_KEY,
  THEME_SYNC_EVENT,
} from '../styles/themes';
import type { PastelTheme } from '../types/models';

async function syncNativeStatusBar(theme: PastelTheme) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const def = PASTEL_THEMES[theme] ?? PASTEL_THEMES.PASTEL_CREAM;
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: def.metaColor });
  } catch {
    /* ignore */
  }
}

/** Keeps global CSS theme tokens synchronized across localStorage, tabs, Settings, and native StatusBar. */
export function useThemeSync(serverTheme?: PastelTheme) {
  const [activeTheme, setActiveTheme] = useState<PastelTheme>(() => {
    const initial = readStoredTheme();
    applyThemeToDocument(initial, false);
    return initial;
  });
  const lastLocalSwitchAtRef = useRef(0);

  useEffect(() => {
    if (Date.now() - lastLocalSwitchAtRef.current < 2500) return;
    if (serverTheme && serverTheme in PASTEL_THEMES) {
      setActiveTheme(serverTheme);
      applyThemeToDocument(serverTheme, false);
      void syncNativeStatusBar(serverTheme);
    }
  }, [serverTheme]);

  useEffect(() => {
    const onThemeEvent = (e: Event) => {
      const next = (e as CustomEvent<{ theme?: PastelTheme }>).detail?.theme;
      if (next && next in PASTEL_THEMES) {
        lastLocalSwitchAtRef.current = Date.now();
        setActiveTheme(next);
        applyThemeToDocument(next, false);
        void syncNativeStatusBar(next);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY && e.newValue && e.newValue in PASTEL_THEMES) {
        const next = e.newValue as PastelTheme;
        lastLocalSwitchAtRef.current = Date.now();
        setActiveTheme(next);
        applyThemeToDocument(next, false);
        void syncNativeStatusBar(next);
      }
    };

    window.addEventListener(THEME_SYNC_EVENT, onThemeEvent);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(THEME_SYNC_EVENT, onThemeEvent);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return activeTheme;
}
