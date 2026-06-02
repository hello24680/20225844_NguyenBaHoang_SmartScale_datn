import { ScaleStatus } from '../../constants/scaleConstants';
import { Icon } from '../Icon';
import { usePreferences } from '../../hooks/usePreferences';
import { convertWeightUnit, formatWeight } from '../../utils/weightHandlers';

const fmtTime = (ts) => {
  if (!ts) return '--:--';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const RealTimeWeightCard = ({ currentWeight, status, unit, onUnitChange, lastUpdated, onRefresh, refreshing }) => {
  const { t } = usePreferences();
  const displayWeight = convertWeightUnit(currentWeight, 'kg', unit);
  const isStable = status === ScaleStatus.STABLE;

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
        <div className="flex-1">
          <p className="text-gray-500 dark:text-[#9cb0ba] text-sm font-medium">{t('dash.latestWeight')}</p>
          <div className="flex items-baseline gap-3 my-2">
            <p className="text-gray-900 dark:text-white text-4xl sm:text-5xl font-bold tracking-tighter tabular-nums">
              {formatWeight(displayWeight)}
            </p>
            <p className="text-gray-500 dark:text-[#9cb0ba] text-xl sm:text-2xl font-medium">{unit}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className={`size-2 rounded-full ${isStable ? 'bg-green-500' : 'bg-yellow-500'}`}></div>
            <p className="text-gray-500 dark:text-[#9cb0ba] text-sm font-medium">{t('dash.updatedAt', { time: fmtTime(lastUpdated) })}</p>
          </div>
        </div>

        <div className="flex flex-col sm:items-end justify-between gap-4">
          <div className="flex w-32">
            <div className="flex h-10 flex-1 items-center justify-center rounded-lg bg-gray-100 dark:bg-[#283339] p-1">
              <button onClick={() => onUnitChange('kg')}
                className={`flex cursor-pointer h-full grow items-center justify-center rounded-md px-2 text-sm font-medium transition-all ${unit === 'kg' ? 'bg-white dark:bg-[#111618] shadow-sm text-gray-800 dark:text-white' : 'text-gray-500 dark:text-[#9cb0ba]'}`}>
                kg
              </button>
              <button onClick={() => onUnitChange('lbs')}
                className={`flex cursor-pointer h-full grow items-center justify-center rounded-md px-2 text-sm font-medium transition-all ${unit === 'lbs' ? 'bg-white dark:bg-[#111618] shadow-sm text-gray-800 dark:text-white' : 'text-gray-500 dark:text-[#9cb0ba]'}`}>
                lbs
              </button>
            </div>
          </div>

          <button onClick={onRefresh} disabled={refreshing}
            className="flex items-center justify-center gap-2 rounded-lg h-10 px-6 bg-primary text-white text-sm font-medium hover:bg-primary/90 disabled:opacity-50 active:scale-[0.98] transition-all cursor-pointer">
            <Icon name="refresh" className={refreshing ? 'animate-spin' : ''} size={16} />
            {refreshing ? t('common.loading') : t('common.refresh')}
          </button>
        </div>
      </div>
    </div>
  );
};
