import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { authService } from '../services/authService';
import { useToast } from '../hooks/useToast';

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authService.forgotPassword(email);
      toast.success('Đã gửi mã xác nhận tới email của bạn');
      navigate(`/reset-password?email=${encodeURIComponent(email)}`);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Gửi mã thất bại');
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
              <Icon name="key_round" className="text-primary" size={28} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Quên mật khẩu</h1>
              <p className="text-sm text-gray-500 dark:text-[#9cb0ba]">Nhập email để nhận mã đặt lại</p>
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

            <button
              type="submit"
              disabled={loading}
              className="btn bg-primary hover:bg-primary/90 text-white border-none mt-3"
            >
              {loading ? (
                <Icon name="loader" className="animate-spin" />
              ) : (
                <span className="flex items-center gap-2">Gửi mã đặt lại <Icon name="send" size={16} /></span>
              )}
            </button>
          </form>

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
