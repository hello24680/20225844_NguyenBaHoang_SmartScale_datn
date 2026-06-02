import { usePreferences } from '../../hooks/usePreferences';

const LEVEL = { info: 'text-gray-500', warn: 'text-amber-500', error: 'text-red-500' };

export const RecentActivityTable = ({ rows, devices, deviceFilter, onFilter }) => {
  const { t, lang } = usePreferences();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">{t('act.title')}</h2>
        <select value={deviceFilter} onChange={(e) => onFilter(e.target.value)}
          className="text-xs rounded border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-[#0e1214] px-2 py-1">
          <option value="">{t('act.allDevices')}</option>
          {devices.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.name}</option>)}
        </select>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-gray-400 py-6 text-center">{t('act.none')}</p>
      ) : (
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-400 text-xs border-b border-gray-200 dark:border-gray-800">
                <th className="py-2 pr-4">{t('act.time')}</th>
                <th className="py-2 pr-4">{t('act.level')}</th>
                <th className="py-2 pr-4">{t('act.device')}</th>
                <th className="py-2">{t('act.message')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-gray-100 dark:border-gray-800/50">
                  <td className="py-2 pr-4 whitespace-nowrap text-gray-500 dark:text-gray-400 text-xs">{new Date(r.timestamp).toLocaleString(locale)}</td>
                  <td className={`py-2 pr-4 font-medium ${LEVEL[r.level] || 'text-gray-500'}`}>{r.level}</td>
                  <td className="py-2 pr-4 font-mono text-xs">{r.deviceId}</td>
                  <td className="py-2 text-gray-900 dark:text-white">{r.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
