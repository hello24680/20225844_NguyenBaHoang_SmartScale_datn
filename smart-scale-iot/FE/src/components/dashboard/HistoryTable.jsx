import { useNavigate } from 'react-router-dom';
import { ScaleStatus } from '../../constants/scaleConstants';
import { usePreferences } from '../../hooks/usePreferences';

/**
 * Bảng lịch sử cân gần đây (ID / cân nặng / trạng thái).
 * Props: records (mảng record), unit ('kg'|'lbs').
 */
export const HistoryTable = ({ records, unit }) => {
  const navigate = useNavigate();
  const { t } = usePreferences();
  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6 flex flex-col h-full">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">{t('dash.recentHistory')}</h3>

      <div className="overflow-x-auto custom-scrollbar flex-1">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-gray-500 dark:text-gray-400 uppercase bg-gray-50 dark:bg-gray-700/30 sticky top-0">
            <tr>
              <th scope="col" className="px-4 py-3">{t('dash.col.id')}</th>
              <th scope="col" className="px-4 py-3">{t('dash.col.weight')}</th>
              <th scope="col" className="px-4 py-3">{t('dash.col.status')}</th>
            </tr>
          </thead>
          <tbody>
            {records.map((record) => {
              const displayWeight = unit === 'kg' ? record.weight : record.weight * 2.20462;
              const isStable = record.status === ScaleStatus.STABLE;
              return (
                <tr key={record.id} className="border-b border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-gray-600 dark:text-gray-400">#{record.id}</td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-white tabular-nums">
                    {displayWeight.toFixed(2)} {unit}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`${isStable ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'} text-xs font-medium mr-2 px-2.5 py-0.5 rounded-full`}>
                      {isStable ? t('status.stable') : t('status.unstable')}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <button onClick={() => navigate('/history')}
        className="mt-4 w-full text-center text-primary text-sm font-medium py-2 rounded-lg hover:bg-primary/10 transition-colors">
        {t('common.viewAll')}
      </button>
    </div>
  );
};
