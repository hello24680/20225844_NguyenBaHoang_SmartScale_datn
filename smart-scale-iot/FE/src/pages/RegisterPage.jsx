import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../hooks/usePreferences';
import { useToast } from '../hooks/useToast';
import { authService } from '../services/authService';
import { AuthBackdrop } from '../components/board/AuthBackdrop';

const CRITERIA = ['length', 'number', 'special', 'match'];
const RESEND_COOLDOWN_S = 60;

export const RegisterPage = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const { register } = useAuth();
  const { t } = usePreferences();
  const toast = useToast();
  const navigate = useNavigate();

  // Đếm ngược cho nút gửi lại mã
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const handleSendCode = async () => {
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError(t('auth.emailFirst')); return; }
    setSendingCode(true);
    try {
      await authService.sendRegisterCode(email);
      toast.success(t('auth.codeSentToast'));
      setCooldown(RESEND_COOLDOWN_S);
    } catch (err) {
      setError(err.response?.data?.message || err.message || t('auth.sendCodeFailed'));
    } finally {
      setSendingCode(false);
    }
  };

  const [pwd, setPwd] = useState({ length: false, number: false, special: false, match: false });
  useEffect(() => {
    setPwd({
      length: password.length >= 6,
      number: /[0-9]/.test(password),
      special: /[^A-Za-z0-9]/.test(password),
      match: password !== '' && password === confirm,
    });
  }, [password, confirm]);

  const score = Object.values(pwd).filter(Boolean).length;
  let strengthKey = 'auth.pwStrength.weak';
  let strengthColor = 'progress-error';
  if (score === 2 || score === 3) { strengthKey = 'auth.pwStrength.medium'; strengthColor = 'progress-warning'; }
  else if (score === 4) { strengthKey = 'auth.pwStrength.strong'; strengthColor = 'progress-success'; }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) { setError(t('auth.errPwMin')); return; }
    if (password !== confirm) { setError(t('auth.pwMismatch')); return; }
    if (!code.trim()) { setError(t('auth.codeRequired')); return; }
    setLoading(true);
    try {
      await register(email, password, name, code.trim());
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || err.message || t('auth.registerFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthBackdrop className="flex items-center justify-center p-4">
      <div className="card w-full max-w-md bg-white dark:bg-[#111618] shadow-xl border border-gray-200 dark:border-gray-800">
        <div className="card-body">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-primary/10 p-3 rounded-lg">
              <Icon name="user_plus" className="text-primary" size={28} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">{t('auth.registerTitle')}</h1>
              <p className="text-sm text-gray-500 dark:text-[#9cb0ba]">{t('auth.registerStart')}</p>
            </div>
          </div>

          {error && <div className="alert alert-error text-sm py-2 mb-2">{error}</div>}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <label className="form-control w-full">
              <div className="label py-1">
                <span className="label-text text-gray-700 dark:text-gray-300">{t('auth.name')}</span>
              </div>
              <div className="relative">
                <Icon name="account_circle" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input type="text" required value={name} onChange={e => setName(e.target.value)}
                  className="input input-bordered w-full pl-10 focus:outline-primary" placeholder="Nguyễn Văn A" />
              </div>
            </label>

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

            {/* OTP xác thực email — gửi mã rồi mới đăng ký được */}
            <label className="form-control w-full">
              <div className="label py-1">
                <span className="label-text text-gray-700 dark:text-gray-300">{t('auth.regCode')}</span>
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Icon name="shield_check" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  <input type="text" inputMode="numeric" maxLength={4} required value={code}
                    onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                    className="input input-bordered w-full pl-10 tracking-[0.3em] focus:outline-primary" placeholder="0000" />
                </div>
                <button type="button" onClick={handleSendCode} disabled={sendingCode || cooldown > 0}
                  className="btn btn-outline border-gray-300 dark:border-gray-700 text-primary hover:bg-primary hover:border-primary shrink-0">
                  {sendingCode
                    ? <Icon name="loader" className="animate-spin" size={16} />
                    : cooldown > 0 ? t('auth.resendIn', { s: cooldown }) : t('auth.sendCode')}
                </button>
              </div>
            </label>

            <label className="form-control w-full">
              <div className="label py-1">
                <span className="label-text text-gray-700 dark:text-gray-300">{t('auth.passwordMin')}</span>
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

            <label className="form-control w-full">
              <div className="label py-1">
                <span className="label-text text-gray-700 dark:text-gray-300">{t('auth.confirmPassword')}</span>
              </div>
              <div className="relative">
                <Icon name="lock" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input type={showConfirm ? 'text' : 'password'} required value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  className="input input-bordered w-full pl-10 pr-10 focus:outline-primary" placeholder="••••••" />
                <button type="button" onClick={() => setShowConfirm(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  aria-label={showConfirm ? t('auth.hidePwd') : t('auth.showPwd')}>
                  <Icon name={showConfirm ? 'eye_off' : 'eye'} size={18} />
                </button>
              </div>
            </label>

            {/* Thanh độ mạnh — chỉ hiện khi đã gõ mật khẩu */}
            {password && (
              <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500 dark:text-gray-400">{t('auth.pwStrengthLabel')}</span>
                  <span className="font-semibold text-primary">{t(strengthKey)}</span>
                </div>
                <progress className={`progress w-full h-1 ${strengthColor}`} value={score} max="4"></progress>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {CRITERIA.map(key => (
                    <div key={key} className="flex items-center gap-1.5 text-[11px]">
                      <Icon name={pwd[key] ? 'check_circle' : 'circle'} size={14}
                        className={pwd[key] ? 'text-success' : 'text-gray-400'} />
                      <span className={pwd[key] ? 'text-success' : 'text-gray-500'}>{t(`auth.crit.${key}`)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button type="submit" disabled={loading}
              className="btn bg-primary hover:bg-primary/90 text-white border-none mt-3">
              {loading ? <Icon name="loader" className="animate-spin" /> : t('auth.register')}
            </button>
          </form>

          <p className="text-sm text-center text-gray-500 dark:text-[#9cb0ba] mt-4">
            {t('auth.hasAccount')}{' '}
            <Link to="/login" className="text-primary hover:underline font-medium">{t('auth.login')}</Link>
          </p>
        </div>
      </div>
    </AuthBackdrop>
  );
};
