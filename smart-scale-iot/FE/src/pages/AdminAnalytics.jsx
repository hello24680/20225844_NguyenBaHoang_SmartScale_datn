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

const ACT_PAGE_SIZE = 10;   // số dòng/trang Recent Activity (đồng bộ History Log)

export const AdminAnalytics = () => {
  const toast = useToast();
  const { t } = usePreferences();
  const [overview, setOverview] = useState(null);
  const [trend, setTrend] = useState([]);
  const [range, setRange] = useState(7);
  const [dist, setDist] = useState([]);
  const [devices, setDevices] = useState([]);
  const [selDevice, setSelDevice] = useState('');
  const [activity, setActivity] = useState([]);   // rows của trang hiện tại (server đã cắt)
  const [actTotal, setActTotal] = useState(0);     // tổng device_logs thật (theo filter) → cho phân trang
  const [actPage, setActPage] = useState(1);
  const [actFilter, setActFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      adminService.getOverview(),
      adminService.getWeightTrend(7),
      adminService.getWeightDistribution(),
      adminService.listDevices(),
      adminService.getActivity({ limit: ACT_PAGE_SIZE, offset: 0 }),
    ]).then(([ov, tr, di, dv, ac]) => {
      setOverview(ov);
      setTrend(tr);
      setDist(di);
      setDevices(dv);
      setActivity(ac.rows);
      setActTotal(ac.total);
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

  // Đổi filter device → về trang 1 (refetch xảy ra ở effect dưới)
  const onActFilter = (v) => { setActFilter(v); setActPage(1); };

  // Activity phân trang server-side: refetch khi đổi device hoặc đổi trang
  useEffect(() => {
    if (loading) return;
    adminService.getActivity({ ...(actFilter && { deviceId: actFilter }), limit: ACT_PAGE_SIZE, offset: (actPage - 1) * ACT_PAGE_SIZE })
      .then(({ rows, total }) => { setActivity(rows); setActTotal(total); })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actFilter, actPage]);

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

      <RecentActivityTable
        rows={activity}
        total={actTotal}
        currentPage={actPage}
        itemsPerPage={ACT_PAGE_SIZE}
        onPageChange={setActPage}
        devices={devices}
        deviceFilter={actFilter}
        onFilter={onActFilter}
      />
    </div>
  );
};
