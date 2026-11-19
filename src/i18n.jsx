import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import en from './locales/en';
import vi from './locales/vi';

const DICT = { vi, en };

function detectInitialLang() {
  try {
    const saved = localStorage.getItem('oj_lang_ui');
    if (saved === 'vi' || saved === 'en') return saved;
    const navLang = (navigator.language || navigator.languages?.[0] || '').toLowerCase();
    if (navLang.startsWith('en')) return 'en';
  } catch {
    /* ignore */
  }
  return 'vi';
}

const LangCtx = createContext(null);

export function LangProvider({ children }) {
  const [lang, setLang] = useState(detectInitialLang);

  useEffect(() => {
    try {
      localStorage.setItem('oj_lang_ui', lang);
    } catch {
      /* ignore */
    }
    document.documentElement.lang = lang;
  }, [lang]);

  const t = useCallback(
    (key, vars) => {
      let str = DICT[lang]?.[key] ?? DICT.vi[key] ?? DICT.en[key] ?? key;
      if (vars && typeof str === 'string') {
        for (const [k, v] of Object.entries(vars)) {
          str = str.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v ?? ''));
        }
      }
      return str;
    },
    [lang]
  );

  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);
