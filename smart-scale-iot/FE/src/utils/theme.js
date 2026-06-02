// Theme helper — 'light' | 'dark' | 'system'. dark mode áp bằng class .dark trên <html>
// (index.css đã map @custom-variant dark → .dark). Persist localStorage key 'theme'.

const THEME_KEY = 'theme';

export const getStoredTheme = () => localStorage.getItem(THEME_KEY) || 'system';

const prefersDark = () =>
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false;

export const resolveTheme = (theme) =>
  theme === 'system' ? (prefersDark() ? 'dark' : 'light') : theme;

export const applyTheme = (theme) => {
  const resolved = resolveTheme(theme);
  document.documentElement.classList.toggle('dark', resolved === 'dark');
  return resolved;
};

// Gọi sớm trong main.jsx (trước render) để tránh nhấp nháy (FOUC).
export const bootstrapTheme = () => applyTheme(getStoredTheme());
