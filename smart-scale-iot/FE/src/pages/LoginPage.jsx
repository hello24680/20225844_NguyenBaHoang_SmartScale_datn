import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { useAuth } from '../hooks/useAuth';

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Đăng nhập thất bại');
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
              <Icon name="scale" className="text-primary" size={28} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Smart Scale</h1>
              <p className="text-sm text-gray-500 dark:text-[#9cb0ba]">Đăng nhập tài khoản</p>
            </div>
          </div>

          {error && (
            <div className="alert alert-error text-sm py-2 mb-2">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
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
              <div className="label py-1 flex justify-between">
                <span className="label-text text-gray-700 dark:text-gray-300">Mật khẩu</span>
                <Link to="/forgot-password" className="label-text-alt text-primary hover:underline">
                  Quên mật khẩu?
                </Link>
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

            <button
              type="submit"
              disabled={loading}
              className="btn bg-primary hover:bg-primary/90 text-white border-none mt-3"
            >
              {loading ? <Icon name="loader" className="animate-spin" /> : 'Đăng nhập'}
            </button>
          </form>

          <p className="text-sm text-center text-gray-500 dark:text-[#9cb0ba] mt-4">
            Chưa có tài khoản?{' '}
            <Link to="/register" className="text-primary hover:underline font-medium">Đăng ký</Link>
          </p>
        </div>
      </div>
    </div>
  );
};
