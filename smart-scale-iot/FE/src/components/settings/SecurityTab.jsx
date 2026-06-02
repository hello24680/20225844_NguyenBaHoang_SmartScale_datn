import { useState } from 'react';
import { userService } from '../../services/userService';
import { useToast } from '../../hooks/useToast';
import { usePreferences } from '../../hooks/usePreferences';
import { Icon } from '../Icon';

const INPUT = "w-full px-3 py-2 pr-10 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0e1214] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary";

const PasswordField = ({ label, ...props }) => {
  const { t } = usePreferences();
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-1">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>
      <div className="relative">
        <input className={INPUT} type={show ? 'text' : 'password'} {...props} />
        <button type="button" onClick={() => setShow(v => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          aria-label={show ? t('auth.hidePwd') : t('auth.showPwd')}>
          <Icon name={show ? 'eye_off' : 'eye'} size={18} />
        </button>
      </div>
    </div>
  );
};

export const SecurityTab = () => {
  const toast = useToast();
  const { t } = usePreferences();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (next.length < 6) return toast.error(t('sec.newMin'));
    if (next !== confirm) return toast.error(t('sec.mismatch'));
    setSaving(true);
    try {
      await userService.changePassword(cur, next);
      toast.success(t('sec.success'));
      setCur(''); setNext(''); setConfirm('');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || t('sec.failed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{t('sec.title')}</h2>
      <form onSubmit={submit} className="space-y-4 max-w-md">
        <PasswordField label={t('sec.current')} value={cur} onChange={e => setCur(e.target.value)} required />
        <PasswordField label={t('sec.new')} value={next} onChange={e => setNext(e.target.value)} required />
        <PasswordField label={t('sec.confirm')} value={confirm} onChange={e => setConfirm(e.target.value)} required />
        <button type="submit" disabled={saving} className="btn btn-primary">{saving ? t('common.saving') : t('sec.update')}</button>
      </form>
    </div>
  );
};
