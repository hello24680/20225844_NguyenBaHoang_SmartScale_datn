/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useEffect, useCallback } from 'react';
import { applyTheme, getStoredTheme } from '../utils/theme';
import { translations } from '../i18n/translations';

// Preferences của user (client-side, localStorage): theme sáng/tối + đơn vị cân + ngôn ngữ.
export const PreferencesContext = createContext(null);

export const PreferencesProvider = ({ children }) => {
  const [theme, setThemeState] = useState(getStoredTheme());
  const [unit, setUnitState] = useState(() => localStorage.getItem('unit') || 'kg');
  const [lang, setLangState] = useState(() => localStorage.getItem('lang') || 'en');

  // Áp theme + persist mỗi khi đổi
  useEffect(() => {
    applyTheme(theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Khi ở 'system' → nghe OS đổi để cập nhật live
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

  // Dịch chuỗi: vi[key] ?? en[key] ?? key, hỗ trợ nội suy {var}
  const t = useCallback((key, vars) => {
    let s = (translations[lang] && translations[lang][key]) || translations.en[key] || key;
    if (vars) for (const k in vars) s = s.replace(`{${k}}`, vars[k]);
    return s;
  }, [lang]);

  return (
    <PreferencesContext.Provider value={{ theme, setTheme, unit, setUnit, lang, setLang, t }}>
      {children}
    </PreferencesContext.Provider>
  );
};
