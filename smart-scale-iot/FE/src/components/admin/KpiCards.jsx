import { Icon } from '../Icon';
import { usePreferences } from '../../hooks/usePreferences';

const Kpi = ({ icon, label, value, sub }) => (
  <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 flex items-center gap-4">
    <div className="size-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
      <Icon name={icon} />
    </div>
    <div>
      <p className="text-gray-500 dark:text-gray-400 text-xs">{label}</p>
      <p className="text-xl font-bold text-gray-900 dark:text-white">{value}</p>
      {sub && <p className="text-xs text-gray-400">{sub}</p>}
    </div>
  </div>
);

export const KpiCards = ({ data }) => {
  const { t } = usePreferences();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <Kpi icon="scale"      label={t('kpi.totalRecords')}  value={data.totalRecords} />
      <Kpi icon="today"      label={t('kpi.todayRecords')}  value={data.todayRecords} />
      <Kpi icon="group"      label={t('kpi.users')}         value={data.totalUsers} />
      <Kpi icon="device_hub" label={t('kpi.devicesOnline')} value={`${data.devicesOnline}/${data.devicesTotal}`} />
    </div>
  );
};
