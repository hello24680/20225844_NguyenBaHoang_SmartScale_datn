import { useState, useEffect, useMemo } from 'react';
import { weightService } from '../services/weightService';
import { usePreferences } from '../hooks/usePreferences';
import { RealTimeWeightCard } from '../components/dashboard/RealTimeWeightCard';
import { WeightChart } from '../components/dashboard/WeightChart';
import { WeightStatsStrip } from '../components/dashboard/WeightStatsStrip';
import { HistoryTable } from '../components/dashboard/HistoryTable';

const pad = (n) => String(n).padStart(2, '0');

// Cửa sổ kỳ: tuần = T2→CN của tuần này; tháng = mùng 1→hết tháng này. + nhãn hiển thị.
const computePeriod = (mode, nowMs, t) => {
  const d = new Date(nowMs);
  if (mode === 'week') {
    const dow = d.getDay();                  // 0=CN..6=T7
    const back = dow === 0 ? 6 : dow - 1;     // lùi về thứ Hai
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
    const last = new Date(end.getTime() - 1);
    const label = `${t('dash.thisWeek')} (${pad(start.getDate())}/${pad(start.getMonth() + 1)}–${pad(last.getDate())}/${pad(last.getMonth() + 1)})`;
    return { from: start.getTime(), to: end.getTime(), label };
  }
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  const label = `${t('dash.thisMonth')} (${pad(d.getMonth() + 1)}/${d.getFullYear()})`;
  return { from: start.getTime(), to: end.getTime(), label };
};

export const Dashboard = ({ currentRecord, history, unit, setUnit, lastUpdated, onRefresh, refreshing }) => {
  const { t } = usePreferences();
  const [mode, setMode] = useState('month');      // 'week' | 'month' (mặc định tháng này)
  // Mốc "bây giờ" = thời điểm App cập nhật gần nhất (poll mỗi 1') → kỳ TỰ NHẢY sang tuần/tháng mới
  // khi qua ranh giới thời gian mà không cần F5; trước lần load đầu (lastUpdated=0) dùng mốc lúc mount.
  const [mountNow] = useState(() => Date.now());
  const now = lastUpdated || mountNow;
  const [periodRows, setPeriodRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const { from, to, label: periodLabel } = useMemo(() => computePeriod(mode, now, t), [mode, now, t]);

  // Nạp dữ liệu kỳ (server-side, dùng from/to). Refetch khi đổi kỳ hoặc khi App poll/Làm mới (lastUpdated).
  useEffect(() => {
    let alive = true;
    weightService.getRange({ from, to })
      .then((rows) => { if (alive) setPeriodRows(rows); })
      .catch(() => { if (alive) setPeriodRows([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [from, to, lastUpdated]);

  return (
    <div className="flex flex-col gap-4 md:gap-6 animate-in fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        {/* Cột trái 2/3: cân mới nhất + biểu đồ */}
        <div className="lg:col-span-2 flex flex-col gap-4 md:gap-6">
          <RealTimeWeightCard
            currentWeight={currentRecord.weight}
            status={currentRecord.status}
            unit={unit}
            onUnitChange={setUnit}
            lastUpdated={lastUpdated}
            onRefresh={onRefresh}
            refreshing={refreshing}
          />
          <div className="flex-1 min-h-80 lg:min-h-96">
            <WeightChart data={periodRows} unit={unit} mode={mode} onModeChange={setMode} periodLabel={periodLabel} loading={loading} />
          </div>
        </div>

        {/* Cột phải 1/3: lịch sử gần đây (8 lượt mới nhất — dùng history chung) */}
        <div className="lg:col-span-1">
          <HistoryTable records={history.slice(0, 8)} unit={unit} />
        </div>
      </div>

      {/* Thẻ stats full-width — theo kỳ đang chọn */}
      <WeightStatsStrip data={periodRows} unit={unit} periodLabel={periodLabel} />
    </div>
  );
};
