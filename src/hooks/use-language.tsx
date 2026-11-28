'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  LOCALE_COOKIE_NAME,
  LOCALE_METADATA,
  LOCALE_STORAGE_KEY,
  normalizeLocaleCode,
} from '@/lib/i18n/locale-config';
import { getDictionary, type AppDictionary } from '@/locales';
import type { Locale } from '@/types/i18n';

interface LanguageContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  dict: AppDictionary;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

interface LanguageProviderProps {
  initialLocale?: Locale;
  children: ReactNode;
}

function readCookieLocale(): Locale | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const cookieMatch = document.cookie
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${LOCALE_COOKIE_NAME}=`));
  if (!cookieMatch) {
    return null;
  }
  return normalizeLocaleCode(cookieMatch.split('=')[1]);
}

function writeCookieLocale(locale: Locale): void {
  if (typeof document === 'undefined') {
    return;
  }
  try {
    document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; Path=/; SameSite=Lax; Max-Age=15552000`;
  } catch {
    // Ignore restricted cookie environments
  }
}

export function LanguageProvider({
  initialLocale = 'en',
  children,
}: LanguageProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const fromQuery = normalizeLocaleCode(
        searchParams.get('lang') ?? searchParams.get('locale'),
      );
      const saved =
        fromQuery ??
        normalizeLocaleCode(window.localStorage.getItem(LOCALE_STORAGE_KEY)) ??
        readCookieLocale();

      if (saved) {
        setLocaleState(saved);
        document.documentElement.lang = LOCALE_METADATA[saved].htmlLang;
        if (fromQuery) {
          window.localStorage.setItem(LOCALE_STORAGE_KEY, fromQuery);
          writeCookieLocale(fromQuery);
        }
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = LOCALE_METADATA[next].htmlLang;
    }
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      writeCookieLocale(next);
    } catch {
      // Ignore storage write failures
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'en' ? 'te' : 'en');
  }, [locale, setLocale]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      dict: getDictionary(locale),
    }),
    [locale, setLocale, toggleLocale],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider.');
  }
  return ctx;
}
