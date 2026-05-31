import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { useAuth } from '../hooks/useAuth';

const CRITERIA = [
  { key: 'length',  label: '≥ 6 ký tự' },
  { key: 'number',  label: 'Có chữ số' },
  { key: 'special', label: 'Có ký tự đặc biệt' },
  { key: 'match',   label: 'Khớp nhập lại' },
];

export const RegisterPage = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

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
  let strengthLabel = 'Yếu';
  let strengthColor = 'progress-error';
  if (score === 2 || score === 3) { strengthLabel = 'Trung bình'; strengthColor = 'progress-warning'; }
  else if (score === 4) { strengthLabel = 'Mạnh'; strengthColor = 'progress-success'; }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) { setError('Mật khẩu phải ≥ 6 ký tự'); return; }
    if (password !== confirm) { setError('Mật khẩu nhập lại không khớp'); return; }
    setLoading(true);
    try {
      await register(email, password, name);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Đăng ký thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#0e1214] p-4">
      <div className="card w-full max-w-md bg-white dark:bg-[#111618] shadow-xl border border-gray-200 dark:border-gray-800">
        <div className="card-body">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-primary/10 p-3 rounded-lg">
              <Icon name="user_plus" className="text-primary" size={28} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Tạo tài khoản</h1>
              <p className="text-sm text-gray-500 dark:text-[#9cb0ba]">Bắt đầu lưu lịch sử cân của bạn</p>
            </div>
          </div>

          {error && (
            <div className="alert alert-error text-sm py-2 mb-2">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <label className="form-control w-full">
              <div className="label py-1">
                <span className="label-text text-gray-700 dark:text-gray-300">Họ tên</span>
              </div>
              <div className="relative">
                <Icon name="account_circle" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="input input-bordered w-full pl-10 focus:outline-primary"
                  placeholder="Nguyễn Văn A"
                />
              </div>
            </label>

            <label className="form-control w-full">
              <div className="label py-1">
                <span className="label-text text-gray-700 dark:text-gray-300">Email</span>
              </div>
              <div className="relative">
                <Icon name="mail" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="input input-bordered w-full pl-10 focus:outline-primary"
                  placeholder="email@hust.edu.vn"
                />
              </div>
            </label>

            <label className="form-control w-full">
              <div className="label py-1">
                <span className="label-text text-gray-700 dark:text-gray-300">Mật khẩu (≥ 6 ký tự)</span>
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
                <span className="label-text text-gray-700 dark:text-gray-300">Nhập lại mật khẩu</span>
              </div>
              <div className="relative">
                <Icon name="lock" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  className="input input-bordered w-full pl-10 pr-10 focus:outline-primary"
                  placeholder="••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  aria-label={showConfirm ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  <Icon name={showConfirm ? 'eye_off' : 'eye'} size={18} />
                </button>
              </div>
            </label>

            {/* Thanh độ mạnh — chỉ hiện khi đã gõ mật khẩu */}
            {password && (
              <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500 dark:text-gray-400">Độ mạnh mật khẩu</span>
                  <span className="font-semibold text-primary">{strengthLabel}</span>
                </div>
                <progress className={`progress w-full h-1 ${strengthColor}`} value={score} max="4"></progress>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {CRITERIA.map(c => (
                    <div key={c.key} className="flex items-center gap-1.5 text-[11px]">
                      <Icon
                        name={pwd[c.key] ? 'check_circle' : 'circle'}
                        size={14}
                        className={pwd[c.key] ? 'text-success' : 'text-gray-400'}
                      />
                      <span className={pwd[c.key] ? 'text-success' : 'text-gray-500'}>{c.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn bg-primary hover:bg-primary/90 text-white border-none mt-3"
            >
              {loading ? <Icon name="loader" className="animate-spin" /> : 'Đăng ký'}
            </button>
          </form>

          <p className="text-sm text-center text-gray-500 dark:text-[#9cb0ba] mt-4">
            Đã có tài khoản?{' '}
            <Link to="/login" className="text-primary hover:underline font-medium">Đăng nhập</Link>
          </p>
        </div>
      </div>
    </div>
  );
};
