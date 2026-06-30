/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useEffect, useCallback } from 'react';
import { applyTheme, getStoredTheme } from '../utils/theme';
import { translations } from '../i18n/translations';

export const PreferencesContext = createContext(null);

const LOCALES = { en: 'en-US', vi: 'vi-VN', ja: 'ja-JP' };

export const PreferencesProvider = ({ children }) => {
  const [theme, setThemeState] = useState(getStoredTheme());
  const [unit, setUnitState] = useState(() => localStorage.getItem('unit') || 'kg');
  const [lang, setLangState] = useState(() => localStorage.getItem('lang') || 'en');

  useEffect(() => {
    applyTheme(theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  const setTheme = useCallback((t) => setThemeState(t), []);
  const setUnit = useCallback((u) => {
    setUnitState(u);
    localStorage.setItem('unit', u);
  }, []);
  const setLang = useCallback((l) => {
    setLangState(l);
    localStorage.setItem('lang', l);
    document.documentElement.lang = l;
  }, []);

  const t = useCallback((key, vars) => {
    let s = (translations[lang] && translations[lang][key]) || translations.en[key] || key;
    if (vars) for (const k in vars) s = s.replace(`{${k}}`, vars[k]);
    return s;
  }, [lang]);

  const locale = LOCALES[lang] || 'en-US';

  return (
    <PreferencesContext.Provider value={{ theme, setTheme, unit, setUnit, lang, setLang, locale, t }}>
      {children}
    </PreferencesContext.Provider>
  );
};
