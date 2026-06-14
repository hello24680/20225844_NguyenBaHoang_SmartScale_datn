import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { usePreferences } from '../../hooks/usePreferences';
import { convertWeightUnit, filterRealWeighIns } from '../../utils/weightHandlers';

const MODES = [
  { m: 'week', key: 'dash.period.week' },
  { m: 'month', key: 'dash.period.month' },
];

const pad = (n) => String(n).padStart(2, '0');
const fmtDate = (ts) => { const d = new Date(ts); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };

// Biểu đồ cân nặng theo kỳ (tuần/tháng). data = bản ghi trong kỳ (server-side).
// Gộp TRUNG BÌNH theo ngày → 1 điểm/ngày (1 ngày cân nhiều lần → 1 điểm); muốn chi tiết xem History Log.
export const WeightChart = ({ data, unit, mode, onModeChange, periodLabel, loading }) => {
  const { t } = usePreferences();

  // Bỏ lượt không phải số đo người thật (0kg/partial) rồi gộp trung bình theo ngày.
  const valid = filterRealWeighIns(data);
  const byDay = {};
  valid.forEach((d) => {
    const dt = new Date(d.timestamp);
    const key = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
    (byDay[key] = byDay[key] || []).push(Number(convertWeightUnit(d.weight, 'kg', unit)));
  });
  const points = Object.keys(byDay)
    .map((k) => {
      const vals = byDay[k];
      return { ts: Number(k), value: Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2)) };
    })
    .sort((a, b) => a.ts - b.ts);

  const latestVal = points.length ? points[points.length - 1].value : 0;

  // Trục Y: từ 0, vạch mỗi 20, trần làm tròn lên bội số 20.
  const maxVal = points.reduce((m, p) => Math.max(m, p.value), 0);
  const yMax = Math.max(20, Math.ceil((maxVal + 1) / 20) * 20);
  const yTicks = [];
  for (let v = 0; v <= yMax; v += 20) yTicks.push(v);

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6 h-full flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <p className="text-gray-900 dark:text-white text-base font-semibold">{t('dash.weightOverTime')}</p>
          <p className="text-gray-500 dark:text-[#9cb0ba] text-sm mt-1">
            <span className="font-medium">{periodLabel}</span>
            <span className="mx-1.5">·</span>
            <span className="text-gray-700 dark:text-gray-300 font-medium">{t('dash.chartLatest', { weight: `${latestVal} ${unit}` })}</span>
          </p>
        </div>
        <div className="flex rounded-lg bg-gray-100 dark:bg-[#283339] p-1">
          {MODES.map((r) => (
            <button
              key={r.m}
              onClick={() => onModeChange(r.m)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-all active:scale-[0.98] ${
                mode === r.m
                  ? 'bg-white dark:bg-[#111618] shadow-sm text-gray-900 dark:text-white'
                  : 'text-gray-500 dark:text-[#9cb0ba] hover:text-gray-700 dark:hover:text-white'
              }`}
            >
              {t(r.key)}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 w-full min-h-50">
        {loading && points.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <span className="loading loading-spinner loading-md text-primary" />
          </div>
        ) : points.length === 0 ? (
          <div className="h-full flex items-center justify-center text-gray-400 dark:text-[#9cb0ba] text-sm">
            {t('dash.noChartData')}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="wColor" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0d9fe7" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#0d9fe7" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#9ca3af" strokeOpacity={0.15} vertical={false} />
              <XAxis dataKey="ts" tickFormatter={fmtDate} tick={{ fill: '#9ca3af', fontSize: 12 }} tickLine={false}
                axisLine={{ stroke: '#9ca3af', strokeOpacity: 0.2 }} minTickGap={40} />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} tickLine={false} axisLine={false} width={40}
                domain={[0, yMax]} ticks={yTicks} tickFormatter={(v) => v.toFixed(0)} />
              <Tooltip
                contentStyle={{ backgroundColor: '#111618', borderColor: '#333', borderRadius: 8, color: '#fff' }}
                itemStyle={{ color: '#fff' }}
                labelFormatter={(ts) => t('dash.chartTooltipDate', { date: fmtDate(ts) })}
                formatter={(value) => [`${value} ${unit}`, t('dash.chartTooltipWeight')]}
              />
              <Area type="monotone" dataKey="value" stroke="#0d9fe7" strokeWidth={2.5} fill="url(#wColor)" fillOpacity={1}
                dot={{ r: 3, fill: '#0d9fe7', strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};
