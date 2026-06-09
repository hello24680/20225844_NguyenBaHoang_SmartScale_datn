import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { SmartScaleMark } from '../components/SmartScaleLogo';
import { AuthBackdrop } from '../components/board/AuthBackdrop';
import { LiveBoard } from '../components/board/LiveBoard';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../hooks/usePreferences';

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { t } = usePreferences();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password, remember);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || err.message || t('auth.loginFailed'));
    } finally {
      setLoading(false);
    }
  };

  // Toggle sang "màn hình TV": thử bật fullscreen (browser cho phép vì do người bấm) rồi sang /board
  const goTvBoard = async () => {
    try { await document.documentElement.requestFullscreen?.(); } catch { /* trình duyệt từ chối — vẫn điều hướng */ }
    navigate('/board');
  };

  return (
    <AuthBackdrop>
      <div className="grid min-h-dvh lg:grid-cols-2">
        {/* TRÁI: brand + bảng live (mobile xuống dưới) */}
        <div className="order-2 flex flex-col justify-center gap-6 px-6 py-10 sm:px-10 lg:order-1 lg:px-14">
          <div className="flex items-center gap-3">
            <SmartScaleMark className="text-primary" size={44} />
            <span className="text-3xl font-semibold text-slate-800 dark:text-white dark:[text-shadow:0_1px_12px_rgba(0,0,0,.5)]">
              Smart<span className="text-primary">Scale</span>
            </span>
          </div>
          <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-slate-600 dark:text-white/80">{t('board.tagline')}</p>
          <LiveBoard variant="login" />
          <button
            type="button"
            onClick={goTvBoard}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white/70 px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm backdrop-blur transition-colors hover:bg-white hover:text-slate-900 dark:border-white/20 dark:bg-white/10 dark:text-white/80 dark:hover:bg-white/20 dark:hover:text-white"
          >
            <Icon name="computer" size={16} /> {t('board.fullscreen')}
          </button>
        </div>

        {/* PHẢI: form đăng nhập (mobile lên trên) */}
        <div className="order-1 flex items-center justify-center px-6 py-10 sm:px-10 lg:order-2">
          <div className="card w-full max-w-md border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-[#111618]">
            <div className="card-body">
              <div className="flex items-center gap-3 mb-4">
                <div className="bg-primary/10 p-3 rounded-lg">
                  <SmartScaleMark className="text-primary" size={34} />
                </div>
                <div>
                  <h1 className="text-xl font-semibold text-gray-900 dark:text-white">{t('auth.appName')}</h1>
                  <p className="text-sm text-gray-500 dark:text-[#9cb0ba]">{t('auth.loginSubtitle')}</p>
                </div>
              </div>

              {error && <div className="alert alert-error text-sm py-2 mb-2">{error}</div>}

              <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                <label className="form-control w-full">
                  <div className="label py-1">
                    <span className="label-text text-gray-700 dark:text-gray-300">{t('auth.email')}</span>
                  </div>
                  <div className="relative">
                    <Icon name="mail" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                      className="input input-bordered w-full pl-10 focus:outline-primary" placeholder="email@hust.edu.vn" />
                  </div>
                </label>

                <label className="form-control w-full">
                  <div className="label py-1">
                    <span className="label-text text-gray-700 dark:text-gray-300">{t('auth.password')}</span>
                  </div>
                  <div className="relative">
                    <Icon name="lock" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input type={showPwd ? 'text' : 'password'} required minLength={6} value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="input input-bordered w-full pl-10 pr-10 focus:outline-primary" placeholder="••••••" />
                    <button type="button" onClick={() => setShowPwd(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                      aria-label={showPwd ? t('auth.hidePwd') : t('auth.showPwd')}>
                      <Icon name={showPwd ? 'eye_off' : 'eye'} size={18} />
                    </button>
                  </div>
                </label>

                <div className="flex items-center justify-between mt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}
                      className="checkbox checkbox-sm checkbox-primary" />
                    <span className="text-sm text-gray-600 dark:text-gray-300">{t('auth.rememberMe')}</span>
                  </label>
                  <Link to="/forgot-password" className="text-sm text-primary hover:underline">{t('auth.forgot')}</Link>
                </div>

                <button type="submit" disabled={loading}
                  className="btn bg-primary hover:bg-primary/90 text-white border-none mt-3">
                  {loading ? <Icon name="loader" className="animate-spin" /> : t('auth.login')}
                </button>
              </form>

              <p className="text-sm text-center text-gray-500 dark:text-[#9cb0ba] mt-4">
                {t('auth.noAccount')}{' '}
                <Link to="/register" className="text-primary hover:underline font-medium">{t('auth.register')}</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </AuthBackdrop>
  );
};
