import { useEffect } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { usePreferences } from '../hooks/usePreferences';
import { ErrorScreen } from './common/ErrorScreen';
import { Icon } from './Icon';

const BOARD_RELOAD_MS = 6000; // /board chạy không người trông (TV cổng trường) → tự tải lại

/**
 * Fallback hiển thị khi một component con crash lúc render — thay cho màn hình trắng.
 * Trên /board (TV không người trông) thì TỰ tải lại sau vài giây; trang thường thì cho nút bấm.
 */
function ErrorFallback({ error }) {
  const { t } = usePreferences();
  const isBoard = typeof window !== 'undefined' && window.location.pathname === '/board';

  useEffect(() => {
    if (!isBoard) return;
    const id = setTimeout(() => window.location.reload(), BOARD_RELOAD_MS);
    return () => clearTimeout(id);
  }, [isBoard]);

  return (
    <ErrorScreen title={t('error.title')} message={isBoard ? t('error.boardRetry') : t('error.desc')}>
      {!isBoard && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn border-none bg-primary text-white hover:bg-primary/90"
          >
            <Icon name="refresh" size={18} /> {t('error.reload')}
          </button>
          <a href="/" className="btn btn-ghost text-slate-600 dark:text-gray-300">{t('error.home')}</a>
        </div>
      )}
      {import.meta.env.DEV && error && (
        <pre className="mt-2 max-w-md overflow-auto rounded-lg bg-slate-200/60 p-3 text-left text-xs text-slate-500 dark:bg-white/5 dark:text-gray-400">
          {String(error.message || error)}
        </pre>
      )}
    </ErrorScreen>
  );
}

// Bọc quanh cây app — bắt mọi render crash của trang con.
export function AppErrorBoundary({ children }) {
  return <ErrorBoundary FallbackComponent={ErrorFallback}>{children}</ErrorBoundary>;
}
