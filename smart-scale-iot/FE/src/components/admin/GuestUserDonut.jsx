import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import { usePreferences } from '../../hooks/usePreferences';

const RADIAN = Math.PI / 180;

// Nhãn % vẽ giữa vành donut (chữ trắng nổi trên lát cam/xanh). Ẩn lát <5% cho đỡ rối.
const renderPercentLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
  if (percent < 0.05) return null;
  const r = innerRadius + (outerRadius - innerRadius) / 2;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="#fff" textAnchor="middle" dominantBaseline="central" fontSize={13} fontWeight={600}>
      {`${Math.round(percent * 100)}%`}
    </text>
  );
};

export const GuestUserDonut = ({ guestCount, userCount }) => {
  const { t } = usePreferences();
  const data = [
    { name: t('donut.guest'), value: guestCount },
    { name: t('donut.user'), value: userCount },
  ];
  const COLORS = ['#f97316', '#0d9fe7'];
  const total = guestCount + userCount;

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 h-full">
      <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">{t('donut.title')}</h2>
      {total === 0 ? (
        <p className="text-sm text-gray-400 py-10 text-center">{t('common.noData')}</p>
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}
              label={renderPercentLabel} labelLine={false} isAnimationActive={false}>
              {data.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
            </Pie>
            <Tooltip formatter={(value) => `${value} (${total ? Math.round((value / total) * 100) : 0}%)`} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};
