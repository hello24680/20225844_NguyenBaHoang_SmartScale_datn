import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { usePreferences } from '../../hooks/usePreferences';
import { convertWeightUnit } from '../../utils/weightHandlers';

// Khớp width_bucket(weight,40,100,6) ở BE → 8 bucket cố định theo thứ tự (mép tính bằng kg)
const KG_EDGES = [40, 50, 60, 70, 80, 90, 100];

export const WeightDistributionChart = ({ data }) => {
  const { t, unit } = usePreferences();

  // Đổi NHÃN mép bucket sang đơn vị đang chọn (count giữ nguyên — chỉ relabel, cùng tập dữ liệu)
  const e = KG_EDGES.map((kg) => Math.round(convertWeightUnit(kg, 'kg', unit)));
  const labels = [
    `<${e[0]}`,
    ...e.slice(0, -1).map((v, i) => `${v}-${e[i + 1]}`),
    `>${e[e.length - 1]}`,
  ];
  const chartData = data.map((d, i) => ({ label: labels[i] ?? d.label, count: d.count }));

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 h-full">
      <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-4">{t('dist.title')} ({unit})</h2>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#9ca3af33" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#9ca3af' }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#9ca3af' }} />
          <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} cursor={{ fill: '#0d9fe71a' }} />
          <Bar dataKey="count" name={t('trend.weighings')} fill="#0d9fe7" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
