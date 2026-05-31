import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { userService } from '../../services/userService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';

export const AccountTab = () => {
  const { logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [pwd, setPwd] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => { setOpen(false); setPwd(''); };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await userService.deleteAccount(pwd);
      toast.success('Đã xoá tài khoản');
      await logout();
      navigate('/login');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Xoá thất bại');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-red-200 dark:border-red-900/50 p-6">
      <h2 className="text-lg font-semibold text-red-600 dark:text-red-400 mb-1">Danger Zone</h2>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Xoá tài khoản là vĩnh viễn. Các lượt cân cũ sẽ được giữ lại dưới dạng dữ liệu khách.</p>
      <button onClick={() => setOpen(true)} className="btn btn-error btn-outline">Xoá tài khoản</button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={close}>
          <div className="bg-white dark:bg-[#111618] rounded-xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-800" onClick={e => e.stopPropagation()}>
            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Xác nhận xoá tài khoản</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Hành động không thể hoàn tác. Nhập mật khẩu để xác nhận.</p>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Mật khẩu</label>
            <input type="password" autoFocus value={pwd} onChange={e => setPwd(e.target.value)}
              className="w-full px-3 py-2 mb-4 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0e1214] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500" />
            <div className="flex justify-end gap-2">
              <button onClick={close} className="btn btn-ghost btn-sm">Huỷ</button>
              <button onClick={confirmDelete} disabled={busy || !pwd} className="btn btn-error btn-sm">{busy ? 'Đang xoá…' : 'Xoá vĩnh viễn'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
