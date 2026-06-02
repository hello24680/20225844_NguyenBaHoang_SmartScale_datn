import { useState, useEffect } from 'react';
import { adminService } from '../services/adminService';
import { useToast } from '../hooks/useToast';
import { usePreferences } from '../hooks/usePreferences';
import { KpiCards } from '../components/admin/KpiCards';
import { WeightTrendChart } from '../components/admin/WeightTrendChart';
import { GuestUserDonut } from '../components/admin/GuestUserDonut';
import { WeightDistributionChart } from '../components/admin/WeightDistributionChart';
import { DeviceHealthCard } from '../components/admin/DeviceHealthCard';
import { RecentActivityTable } from '../components/admin/RecentActivityTable';

export const AdminAnalytics = () => {
  const toast = useToast();
  const { t } = usePreferences();
  const [overview, setOverview] = useState(null);
  const [trend, setTrend] = useState([]);
  const [range, setRange] = useState(7);
  const [dist, setDist] = useState([]);
  const [devices, setDevices] = useState([]);
  const [selDevice, setSelDevice] = useState('');
  const [activity, setActivity] = useState([]);
  const [actFilter, setActFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      adminService.getOverview(),
      adminService.getWeightTrend(7),
      adminService.getWeightDistribution(),
      adminService.listDevices(),
      adminService.getActivity({ limit: 50 }),
    ]).then(([ov, tr, di, dv, ac]) => {
      setOverview(ov);
      setTrend(tr);
      setDist(di);
      setDevices(dv);
      setActivity(ac);
      if (dv[0]) setSelDevice(dv[0].deviceId);
    }).catch(() => toast.error(t('analytics.loadFailed')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đổi range của trend
  useEffect(() => {
    if (loading) return;
    adminService.getWeightTrend(range).then(setTrend).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  // Lọc activity theo device
  useEffect(() => {
    if (loading) return;
    adminService.getActivity({ ...(actFilter && { deviceId: actFilter }), limit: 50 }).then(setActivity).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actFilter]);

  if (loading) {
    return <div className="flex justify-center py-20"><span className="loading loading-spinner loading-lg text-primary" /></div>;
  }
  if (!overview) {
    return <div className="text-center text-red-500 py-20">{t('analytics.loadError')}</div>;
  }

  return (
    <div className="animate-in fade-in space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('nav.analytics')}</h1>

      <KpiCards data={overview} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2"><WeightTrendChart data={trend} range={range} onRangeChange={setRange} /></div>
        <div className="lg:col-span-1"><GuestUserDonut guestCount={overview.guestCount} userCount={overview.userCount} /></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2"><WeightDistributionChart data={dist} /></div>
        <div className="lg:col-span-1"><DeviceHealthCard devices={devices} selected={selDevice} onSelect={setSelDevice} /></div>
      </div>

      <RecentActivityTable rows={activity} devices={devices} deviceFilter={actFilter} onFilter={setActFilter} />
    </div>
  );
};
