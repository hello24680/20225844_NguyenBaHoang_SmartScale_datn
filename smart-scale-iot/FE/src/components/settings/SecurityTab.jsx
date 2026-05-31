import { useState } from 'react';
import { userService } from '../../services/userService';
import { useToast } from '../../hooks/useToast';

const INPUT = "w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0e1214] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary";

const Field = ({ label, ...props }) => (
  <div className="space-y-1">
    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>
    <input className={INPUT} {...props} />
  </div>
);

export const SecurityTab = () => {
  const toast = useToast();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (next.length < 6) return toast.error('Mật khẩu mới phải ≥ 6 ký tự');
    if (next !== confirm) return toast.error('Xác nhận mật khẩu không khớp');
    setSaving(true);
    try {
      await userService.changePassword(cur, next);
      toast.success('Đổi mật khẩu thành công');
      setCur(''); setNext(''); setConfirm('');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Đổi mật khẩu thất bại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Đổi mật khẩu</h2>
      <form onSubmit={submit} className="space-y-4 max-w-md">
        <Field label="Mật khẩu hiện tại" type="password" value={cur} onChange={e => setCur(e.target.value)} required />
        <Field label="Mật khẩu mới (≥ 6 ký tự)" type="password" value={next} onChange={e => setNext(e.target.value)} required />
        <Field label="Xác nhận mật khẩu mới" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required />
        <button type="submit" disabled={saving} className="btn btn-primary">{saving ? 'Đang lưu…' : 'Cập nhật mật khẩu'}</button>
      </form>
    </div>
  );
};
