import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { SmartScaleMark } from '../components/SmartScaleLogo';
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

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#0e1214] p-4">
      <div className="card w-full max-w-md bg-white dark:bg-[#111618] shadow-xl border border-gray-200 dark:border-gray-800">
        <div className="card-body">
          {/* Logo + tên app */}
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
              <div className="label py-1 flex justify-between">
                <span className="label-text text-gray-700 dark:text-gray-300">{t('auth.password')}</span>
                <Link to="/forgot-password" className="label-text-alt text-primary hover:underline">{t('auth.forgot')}</Link>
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

            <label className="flex items-center gap-2 cursor-pointer select-none mt-1">
              <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}
                className="checkbox checkbox-sm checkbox-primary" />
              <span className="text-sm text-gray-600 dark:text-gray-300">{t('auth.rememberMe')}</span>
            </label>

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
  );
};
