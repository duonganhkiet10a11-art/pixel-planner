import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en } from './locales/en';
import { ja } from './locales/ja';
import { vi, type TranslationSchema } from './locales/vi';
import type { AppLanguage } from './locales/vi/common';

export type { AppLanguage, TranslationSchema };

const LANG_STORAGE_KEY = 'pp_lang_v1';

const LOCALE_MAP: Record<AppLanguage, TranslationSchema> = { vi, en, ja };

const INTL_LOCALE: Record<AppLanguage, string> = {
  vi: 'vi-VN',
  en: 'en-US',
  ja: 'ja-JP',
};

const SPEECH_LOCALE: Record<AppLanguage, string> = {
  vi: 'vi-VN',
  en: 'en-US',
  ja: 'ja-JP',
};

export function detectInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'vi';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'vi' || saved === 'en' || saved === 'ja') return saved;
  } catch {
    // ignore storage errors
  }
  const browserLang = (window.navigator?.language || 'vi').toLowerCase();
  if (browserLang.startsWith('ja')) return 'ja';
  if (browserLang.startsWith('en')) return 'en';
  return 'vi';
}

let activeLanguageCache: AppLanguage = typeof window !== 'undefined' ? detectInitialLanguage() : 'vi';

export function getActiveLanguage(): AppLanguage {
  return activeLanguageCache;
}

export function getActiveTranslations(): TranslationSchema {
  return LOCALE_MAP[activeLanguageCache];
}

export function formatI18n(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_m, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: TranslationSchema;
  intlLocale: string;
  speechLocale: string;
  fmt: (template: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => detectInitialLanguage());

  const setLang = useCallback((next: AppLanguage) => {
    activeLanguageCache = next;
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('pp:lang-change', { detail: next }));
  }, []);

  useEffect(() => {
    activeLanguageCache = lang;
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      t: LOCALE_MAP[lang],
      intlLocale: INTL_LOCALE[lang],
      speechLocale: SPEECH_LOCALE[lang],
      fmt: formatI18n,
    }),
    [lang, setLang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      lang: activeLanguageCache,
      setLang: () => {},
      t: LOCALE_MAP[activeLanguageCache],
      intlLocale: INTL_LOCALE[activeLanguageCache],
      speechLocale: SPEECH_LOCALE[activeLanguageCache],
      fmt: formatI18n,
    };
  }
  return ctx;
}
