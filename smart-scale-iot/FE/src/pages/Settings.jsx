import { useState } from 'react';
import { Icon } from '../components/Icon';
import { usePreferences } from '../hooks/usePreferences';
import { AppearanceTab } from '../components/settings/AppearanceTab';
import { NotificationsTab } from '../components/settings/NotificationsTab';
import { SecurityTab } from '../components/settings/SecurityTab';
import { AccountTab } from '../components/settings/AccountTab';

const TABS = [
  { id: 'appearance',    icon: 'palette',         labelKey: 'settings.appearance' },
  { id: 'notifications', icon: 'bell',            labelKey: 'settings.notifications' },
  { id: 'security',      icon: 'lock',            labelKey: 'settings.security' },
  { id: 'account',       icon: 'manage_accounts', labelKey: 'settings.account' },
];

export const Settings = () => {
  const [tab, setTab] = useState('appearance');
  const { t } = usePreferences();
  return (
    <div className="w-full max-w-5xl mx-auto animate-in fade-in">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">{t('settings.title')}</h1>
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1">
          <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
            {TABS.map(item => (
              <button key={item.id} onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors border-l-2 ${
                  tab === item.id ? 'border-primary bg-primary/5 text-primary'
                               : 'border-transparent text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
                <Icon name={item.icon} />{t(item.labelKey)}
              </button>
            ))}
          </div>
        </div>
        <div className="lg:col-span-3">
          {tab === 'appearance'    && <AppearanceTab />}
          {tab === 'notifications' && <NotificationsTab />}
          {tab === 'security'      && <SecurityTab />}
          {tab === 'account'       && <AccountTab />}
        </div>
      </div>
    </div>
  );
};
