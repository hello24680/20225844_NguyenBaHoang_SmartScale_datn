import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';

export const GuestUserDonut = ({ guestCount, userCount }) => {
  const data = [
    { name: 'Khách', value: guestCount },
    { name: 'User', value: userCount },
  ];
  const COLORS = ['#f97316', '#0d9fe7'];
  const total = guestCount + userCount;

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 h-full">
      <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">Guest vs User</h2>
      {total === 0 ? (
        <p className="text-sm text-gray-400 py-10 text-center">Chưa có dữ liệu</p>
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
              {data.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};
