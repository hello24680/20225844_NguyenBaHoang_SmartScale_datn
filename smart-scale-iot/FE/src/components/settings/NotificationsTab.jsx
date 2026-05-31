import { useState, useEffect } from 'react';
import { userService } from '../../services/userService';
import { useToast } from '../../hooks/useToast';
import { Icon } from '../Icon';

export const NotificationsTab = () => {
  const toast = useToast();
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    userService.getProfile()
      .then(u => setEnabled(!!u.notifyByEmail))
      .catch(() => toast.error('Không tải được cài đặt'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = async () => {
    const next = !enabled;
    setEnabled(next);
    setSaving(true);
    try {
      await userService.updateNotify(next);
      toast.success('Đã lưu');
    } catch (e) {
      setEnabled(!next);
      toast.error(e.response?.data?.message || 'Lưu thất bại');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-6">
        <span className="loading loading-spinner text-primary" />
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Email Notifications</h2>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Icon name="mail" className="text-gray-400" />
          <div>
            <p className="text-gray-900 dark:text-white font-medium text-sm">Nhận email khi có lượt cân</p>
            <p className="text-gray-500 dark:text-gray-400 text-xs">Tính năng gửi mail sẽ được bật trong bản cập nhật sau.</p>
          </div>
        </div>
        <input type="checkbox" className="toggle toggle-primary" checked={enabled} disabled={saving} onChange={toggle} />
      </div>
    </div>
  );
};
