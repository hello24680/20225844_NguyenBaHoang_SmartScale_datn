import { useState } from 'react';
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { usePreferences } from '../../hooks/usePreferences';
import { convertWeightUnit } from '../../utils/weightHandlers';

const RANGES = [
  { days: 7, key: 'dash.range.7' },
  { days: 30, key: 'dash.range.30' },
  { days: 90, key: 'dash.range.90' },
];

const fmtDate = (ts) => {
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

// Biểu đồ cân nặng theo thời gian (mỗi lượt cân = 1 điểm, nối đường)
export const WeightChart = ({ data, unit }) => {
  const { t } = usePreferences();
  const [rangeDays, setRangeDays] = useState(30);
  const [now] = useState(() => Date.now()); // chốt mốc thời gian 1 lần (tránh impure trong render)
  const cutoff = now - rangeDays * 24 * 60 * 60 * 1000;

  // data = history desc (mới→cũ). Lọc theo cửa sổ + sắp tăng dần theo thời gian.
  const points = data
    .filter((d) => d.timestamp >= cutoff)
    .slice()
    .sort((a, b) => a.timestamp - b.timestamp)
    .map((d) => ({
      date: fmtDate(d.timestamp),
      value: Number(convertWeightUnit(d.weight, 'kg', unit).toFixed(2)),
    }));

  const latestVal = points.length ? points[points.length - 1].value : 0;

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6 h-full flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <p className="text-gray-900 dark:text-white text-base font-semibold">{t('dash.weightOverTime')}</p>
          <p className="text-gray-500 dark:text-[#9cb0ba] text-sm mt-1">
            <span className="text-gray-700 dark:text-gray-300 font-medium">{t('dash.chartLatest', { weight: `${latestVal} ${unit}` })}</span>
          </p>
        </div>
        <div className="flex rounded-lg bg-gray-100 dark:bg-[#283339] p-1">
          {RANGES.map((r) => (
            <button
              key={r.days}
              onClick={() => setRangeDays(r.days)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-all active:scale-[0.98] ${
                rangeDays === r.days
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
        {points.length === 0 ? (
          <div className="h-full flex items-center justify-center text-gray-400 dark:text-[#9cb0ba] text-sm">
            {t('dash.noChartData', { days: rangeDays })}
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
              <XAxis dataKey="date" tick={{ fill: '#9ca3af', fontSize: 12 }} tickLine={false}
                axisLine={{ stroke: '#9ca3af', strokeOpacity: 0.2 }} minTickGap={24} />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} tickLine={false} axisLine={false} width={40}
                domain={['dataMin - 1', 'dataMax + 1']} tickFormatter={(v) => v.toFixed(0)} />
              <Tooltip
                contentStyle={{ backgroundColor: '#111618', borderColor: '#333', borderRadius: 8, color: '#fff' }}
                itemStyle={{ color: '#fff' }}
                labelFormatter={(label) => t('dash.chartTooltipDate', { date: label })}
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
