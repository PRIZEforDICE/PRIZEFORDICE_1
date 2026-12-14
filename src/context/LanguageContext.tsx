import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type Language = 'th' | 'en' | 'zh' | 'ja' | 'ko' | 'id' | 'vi' | 'ms';

export interface LanguageOption {
  code: Language;
  label: string;
  nativeLabel: string;
  shortLabel: string;
  locale: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'th', label: 'ภาษาไทย', nativeLabel: 'ภาษาไทย', shortLabel: 'TH', locale: 'th-TH' },
  { code: 'en', label: 'English', nativeLabel: 'English', shortLabel: 'EN', locale: 'en-US' },
  { code: 'zh', label: '中文', nativeLabel: '简体中文', shortLabel: 'ZH', locale: 'zh-CN' },
  { code: 'ja', label: '日本語', nativeLabel: '日本語', shortLabel: 'JA', locale: 'ja-JP' },
  { code: 'ko', label: '한국어', nativeLabel: '한국어', shortLabel: 'KO', locale: 'ko-KR' },
  { code: 'id', label: 'Bahasa Indonesia', nativeLabel: 'Bahasa Indonesia', shortLabel: 'ID', locale: 'id-ID' },
  { code: 'vi', label: 'Tiếng Việt', nativeLabel: 'Tiếng Việt', shortLabel: 'VI', locale: 'vi-VN' },
  { code: 'ms', label: 'Bahasa Melayu', nativeLabel: 'Bahasa Melayu', shortLabel: 'MS', locale: 'ms-MY' },
];

const VALID_LANGS = new Set<Language>(LANGUAGE_OPTIONS.map((item) => item.code));

export function isSupportedLanguage(value: unknown): value is Language {
  return typeof value === 'string' && VALID_LANGS.has(value as Language);
}

export function getLanguageOption(lang: Language): LanguageOption {
  return LANGUAGE_OPTIONS.find((item) => item.code === lang) ?? LANGUAGE_OPTIONS[0];
}

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  isEn: boolean;
  isTranslating: boolean;
  setTranslating: (value: boolean) => void;
}

const STORAGE_KEY = 'pfd_lang';

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

function getInitialLanguage(): Language {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get('lang');
    if (isSupportedLanguage(paramLang)) {
      return paramLang;
    }
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isSupportedLanguage(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage/URL access errors
  }
  return 'th';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(getInitialLanguage);
  const [isTranslating, setTranslating] = useState(false);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
  }, [lang]);

  const setLang = useCallback((nextLang: Language) => {
    setLangState(isSupportedLanguage(nextLang) ? nextLang : 'th');
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'th' ? 'en' : 'th'));
  }, []);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      toggleLang,
      isEn: lang !== 'th',
      isTranslating,
      setTranslating,
    }),
    [lang, setLang, toggleLang, isTranslating]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
