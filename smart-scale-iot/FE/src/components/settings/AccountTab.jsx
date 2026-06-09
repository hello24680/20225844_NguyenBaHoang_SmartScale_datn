import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { userService } from '../../services/userService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { usePreferences } from '../../hooks/usePreferences';

export const AccountTab = () => {
  const { logout } = useAuth();
  const toast = useToast();
  const { t } = usePreferences();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);

  const phrase = t('acct.confirmPhrase');
  const matched = confirmText.trim() === phrase; // khớp CHÍNH XÁC (phân biệt hoa/thường + dấu)

  const close = () => { setOpen(false); setConfirmText(''); };

  const confirmDelete = async () => {
    if (!matched) return;
    setBusy(true);
    try {
      await userService.deleteAccount();
      toast.success(t('acct.deletedToast'));
      await logout();
      navigate('/login');
    } catch (err) {
      toast.error(err.response?.data?.message || t('acct.deleteFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-red-200 dark:border-red-900/50 p-6">
      <h2 className="text-lg font-semibold text-red-600 dark:text-red-400 mb-1">{t('acct.dangerZone')}</h2>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">{t('acct.deleteDesc')}</p>
      <button onClick={() => setOpen(true)} className="btn btn-error btn-outline">{t('acct.deleteBtn')}</button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={close}>
          <div className="bg-white dark:bg-[#111618] rounded-xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-800" onClick={e => e.stopPropagation()}>
            <h3 className="font-semibold text-gray-900 dark:text-white mb-2">{t('acct.confirmTitle')}</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">{t('acct.confirmDesc')}</p>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t('acct.typeExact')}</p>
            {/* select-none + chặn paste: buộc gõ tay → tỉnh táo mới xoá được */}
            <p className="select-none mb-2 rounded-lg border border-dashed border-red-300 px-3 py-2 text-center font-medium text-red-700 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300">
              {phrase}
            </p>
            <input
              type="text" autoFocus value={confirmText}
              onChange={e => setConfirmText(e.target.value)}
              onPaste={e => e.preventDefault()}
              className="w-full px-3 py-2 mb-4 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0e1214] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            <div className="flex justify-end gap-2">
              <button onClick={close} className="btn btn-ghost btn-sm">{t('common.cancel')}</button>
              <button onClick={confirmDelete} disabled={busy || !matched} className="btn btn-error btn-sm">{busy ? t('acct.deleting') : t('acct.deletePermanent')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
