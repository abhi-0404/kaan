import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Lang } from './diagnose';
import { LANG_STORAGE_KEY, LANG_TAG, isLang, tr, type StrKey, type Vars } from './i18n';

interface Ctx { lang: Lang; setLang: (l: Lang) => void; t: (key: StrKey, vars?: Vars) => string }

const LangCtx = createContext<Ctx>({ lang: 'en', setLang: () => undefined, t: (k, v) => tr('en', k, v) });

/** The saved language, unless the URL asked for one (?lang=). */
export function initialLang(urlLang: Lang | null): Lang {
  if (urlLang) return urlLang;
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch { /* storage blocked: stay on English */ }
  return 'en';
}

export function LangProvider({ urlLang, children }: { urlLang: Lang | null; children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => initialLang(urlLang));
  useEffect(() => {
    try { localStorage.setItem(LANG_STORAGE_KEY, lang); } catch { /* ignore */ }
    document.documentElement.lang = LANG_TAG[lang];
  }, [lang]);
  const setLang = useCallback((l: Lang) => setLangState(l), []);
  const value = useMemo<Ctx>(() => ({ lang, setLang, t: (key, vars) => tr(lang, key, vars) }), [lang, setLang]);
  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);
