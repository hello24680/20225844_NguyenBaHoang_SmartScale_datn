import { useNavigate } from 'react-router-dom';
import { AuthBackdrop } from '../components/board/AuthBackdrop';
import { LiveBoard } from '../components/board/LiveBoard';
import { SmartScaleMark } from '../components/SmartScaleLogo';
import { Icon } from '../components/Icon';
import { usePreferences } from '../hooks/usePreferences';

// Trang TV công khai: khoá đúng 1 màn hình (h-dvh + overflow-hidden → KHÔNG cuộn).
// Bảng nằm trên, phần dưới chừa trống. Thoát = về /login + tắt fullscreen.
export const BoardPage = () => {
  const { t } = usePreferences();
  const navigate = useNavigate();

  const exitTv = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen?.(); } catch { /* trình duyệt từ chối */ }
    navigate('/login');
  };

  return (
    <AuthBackdrop>
      <div className="flex h-dvh flex-col overflow-hidden">
        <header className="flex items-center gap-3 px-6 pt-5 text-white sm:px-10">
          <SmartScaleMark size={40} className="text-primary" />
          <span className="text-2xl font-semibold [text-shadow:0_1px_12px_rgba(0,0,0,.5)]">
            Smart<span className="text-primary">Scale</span>
          </span>
          <span className="ml-3 hidden text-lg text-white/60 sm:inline">— {t('board.recent')}</span>
          <button
            type="button"
            onClick={exitTv}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white/80 backdrop-blur transition-colors hover:bg-white/20"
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
