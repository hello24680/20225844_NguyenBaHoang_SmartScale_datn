import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthBackdrop } from '../components/board/AuthBackdrop';
import { LiveBoard } from '../components/board/LiveBoard';
import { SmartScaleMark } from '../components/SmartScaleLogo';
import { Icon } from '../components/Icon';
import { usePreferences } from '../hooks/usePreferences';

const IDLE_HIDE_MS = 2500; // chuột đứng yên 2.5s → ẩn nút Exit

// Trang TV công khai: khoá đúng 1 màn hình (h-dvh + overflow-hidden → KHÔNG cuộn).
// Bảng nằm trên, phần dưới chừa trống. Thoát = về /login + tắt fullscreen.
export const BoardPage = () => {
  const { t } = usePreferences();
  const navigate = useNavigate();
  const [showExit, setShowExit] = useState(true);
  const idleTimer = useRef(null);

  // Ẩn nút Exit khi chuột đứng yên, hiện lại khi chuột di chuyển (kiểu kiosk).
  useEffect(() => {
    const arm = () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
      idleTimer.current = setTimeout(() => setShowExit(false), IDLE_HIDE_MS);
    };
    const reveal = () => {
      setShowExit((v) => (v ? v : true)); // chỉ re-render khi đang ẩn → hiện
      arm();
    };
    window.addEventListener('mousemove', reveal);
    window.addEventListener('touchstart', reveal);
    arm(); // tự ẩn sau 2.5s nếu không động chuột
    return () => {
      window.removeEventListener('mousemove', reveal);
      window.removeEventListener('touchstart', reveal);
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, []);

  const exitTv = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen?.(); } catch { /* trình duyệt từ chối */ }
    navigate('/login');
  };

  return (
    <AuthBackdrop>
      <div className="flex h-dvh flex-col overflow-hidden">
        <header className="flex items-center gap-3 px-6 pt-5 sm:px-10">
          <SmartScaleMark size={40} className="text-primary" />
          <span className="text-2xl font-semibold text-slate-800 dark:text-white dark:[text-shadow:0_1px_12px_rgba(0,0,0,.5)]">
            Smart<span className="text-primary">Scale</span>
          </span>
          <span className="ml-3 hidden text-lg text-slate-500 dark:text-white/60 sm:inline">— {t('board.recent')}</span>
          <button
            type="button"
            onClick={exitTv}
            className={`ml-auto inline-flex items-center gap-1.5 rounded-lg bg-slate-900/5 px-3 py-1.5 text-sm text-slate-700 backdrop-blur transition-opacity duration-300 hover:bg-slate-900/10 dark:bg-white/10 dark:text-white/80 dark:hover:bg-white/20 ${showExit ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          >
            <Icon name="arrow_left" size={16} /> {t('board.exitFullscreen')}
          </button>
        </header>
        <main className="flex min-h-0 flex-1 items-start justify-center px-4 py-4 sm:px-10">
          <div className="w-full max-w-3xl">
            <LiveBoard variant="tv" />
          </div>
        </main>
      </div>
    </AuthBackdrop>
  );
};
