/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useEffect, useCallback } from 'react';
import { applyTheme, getStoredTheme } from '../utils/theme';

// Preferences của user (client-side, localStorage): theme sáng/tối + đơn vị cân.
export const PreferencesContext = createContext(null);

export const PreferencesProvider = ({ children }) => {
  const [theme, setThemeState] = useState(getStoredTheme());
  const [unit, setUnitState] = useState(() => localStorage.getItem('unit') || 'kg');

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

  return (
    <PreferencesContext.Provider value={{ theme, setTheme, unit, setUnit }}>
      {children}
    </PreferencesContext.Provider>
  );
};
