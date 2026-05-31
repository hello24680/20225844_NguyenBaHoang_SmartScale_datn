import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { authService } from '../services/authService';

const OTP_LEN = 4;
const RESEND_SECONDS = 60;

export const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') || '';
  const navigate = useNavigate();

  const [step, setStep] = useState('otp'); // 'otp' | 'reset'
  const [otp, setOtp] = useState(Array(OTP_LEN).fill(''));
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [timer, setTimer] = useState(RESEND_SECONDS);
  const inputs = useRef([]);

  // Đếm ngược resend
  useEffect(() => {
    if (timer <= 0) return;
    const id = setInterval(() => setTimer(t => t - 1), 1000);
    return () => clearInterval(id);
  }, [timer]);

  // Vào trang mà thiếu email → quay lại forgot
  useEffect(() => {
    if (!email) navigate('/forgot-password', { replace: true });
  }, [email, navigate]);

  const code = otp.join('');

  const handleOtpChange = (i, v) => {
    if (v && !/^\d$/.test(v)) return;
    const next = [...otp];
    next[i] = v;
    setOtp(next);
    if (v && i < OTP_LEN - 1) inputs.current[i + 1]?.focus();
  };

  const handleOtpKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !otp[i] && i > 0) inputs.current[i - 1]?.focus();
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    if (code.length < OTP_LEN) { setError('Vui lòng nhập đủ 4 chữ số'); return; }
    setLoading(true);
    try {
      await authService.verifyResetCode(email, code);
      setStep('reset');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Mã không hợp lệ');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) { setError('Mật khẩu phải ≥ 6 ký tự'); return; }
    if (password !== confirm) { setError('Mật khẩu nhập lại không khớp'); return; }
    setLoading(true);
    try {
      await authService.resetPassword(email, code, password);
      setSuccess('Đổi mật khẩu thành công! Đang chuyển về đăng nhập...');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Đổi mật khẩu thất bại');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (timer > 0) return;
    setError('');
    try {
      await authService.forgotPassword(email);
      setOtp(Array(OTP_LEN).fill(''));
      setTimer(RESEND_SECONDS);
      inputs.current[0]?.focus();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Gửi lại mã thất bại');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#0e1214] p-4">
      <div className="card w-full max-w-md bg-white dark:bg-[#111618] shadow-xl border border-gray-200 dark:border-gray-800">
        <div className="card-body">
          {/* Header brand theo bước */}
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-primary/10 p-3 rounded-lg">
              <Icon name="shield_check" className="text-primary" size={28} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                {step === 'otp' ? 'Nhập mã xác nhận' : 'Đặt mật khẩu mới'}
              </h1>
              <p className="text-sm text-gray-500 dark:text-[#9cb0ba]">
                {step === 'otp'
                  ? <>Mã 4 số đã gửi tới <span className="font-medium">{email}</span></>
                  : 'Nhập mật khẩu mới cho tài khoản của bạn'}
              </p>
            </div>
          </div>

          {error && <div className="alert alert-error text-sm py-2 mb-2">{error}</div>}
          {success && <div className="alert alert-success text-sm py-2 mb-2">{success}</div>}

          {/* BƯỚC 1: OTP */}
          {step === 'otp' && (
            <form onSubmit={handleVerify} className="flex flex-col gap-4">
              <div className="flex justify-center gap-3 py-2">
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={el => (inputs.current[i] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={e => handleOtpChange(i, e.target.value)}
                    onKeyDown={e => handleOtpKeyDown(i, e)}
                    className="input input-bordered w-14 h-16 text-center text-2xl font-bold focus:outline-primary"
                  />
                ))}
              </div>

              <p className="text-center text-xs text-gray-500 dark:text-gray-400">
                Chưa nhận được mã?{' '}
                {timer > 0 ? (
                  <span className="font-medium">Gửi lại sau {timer}s</span>
                ) : (
                  <button type="button" onClick={handleResend} className="font-semibold text-primary hover:underline">
                    Gửi lại mã
                  </button>
                )}
              </p>

              <button
                type="submit"
                disabled={loading}
                className="btn bg-primary hover:bg-primary/90 text-white border-none"
              >
                {loading ? (
                  <Icon name="loader" className="animate-spin" />
                ) : (
                  <span className="flex items-center gap-2">Xác nhận <Icon name="arrow_right" size={16} /></span>
                )}
              </button>
            </form>
          )}

          {/* BƯỚC 2: mật khẩu mới */}
          {step === 'reset' && (
            <form onSubmit={handleReset} className="flex flex-col gap-3">
              <label className="form-control w-full">
                <div className="label py-1">
                  <span className="label-text text-gray-700 dark:text-gray-300">Mật khẩu mới (≥ 6 ký tự)</span>
                </div>
                <div className="relative">
                  <Icon name="lock" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="input input-bordered w-full pl-10 pr-10 focus:outline-primary"
                    placeholder="••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    aria-label={showPwd ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    <Icon name={showPwd ? 'eye_off' : 'eye'} size={18} />
                  </button>
                </div>
              </label>

              <label className="form-control w-full">
                <div className="label py-1">
                  <span className="label-text text-gray-700 dark:text-gray-300">Nhập lại mật khẩu mới</span>
                </div>
                <div className="relative">
                  <Icon name="lock" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    className="input input-bordered w-full pl-10 focus:outline-primary"
                    placeholder="••••••"
                  />
                </div>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="btn bg-primary hover:bg-primary/90 text-white border-none mt-3"
              >
                {loading ? <Icon name="loader" className="animate-spin" /> : 'Đổi mật khẩu'}
              </button>
            </form>
          )}

          <p className="text-sm text-center text-gray-500 dark:text-[#9cb0ba] mt-4">
            <Link to="/login" className="text-primary hover:underline font-medium inline-flex items-center gap-1">
              <Icon name="arrow_left" size={14} /> Quay lại đăng nhập
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
