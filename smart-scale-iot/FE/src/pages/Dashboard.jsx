import { RealTimeWeightCard } from '../components/dashboard/RealTimeWeightCard';
import { WeightChart } from '../components/dashboard/WeightChart';
import { WeightStatsStrip } from '../components/dashboard/WeightStatsStrip';
import { HistoryTable } from '../components/dashboard/HistoryTable';

export const Dashboard = ({ currentRecord, history, unit, setUnit, lastUpdated, onRefresh, refreshing }) => {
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
            <WeightChart data={history} unit={unit} />
          </div>
        </div>

        {/* Cột phải 1/3: lịch sử gần đây — stretch full chiều cao cột trái (HistoryTable h-full) */}
        <div className="lg:col-span-1">
          <HistoryTable records={history.slice(0, 8)} unit={unit} />
        </div>
      </div>

      {/* Thẻ stats full-width lấp khoảng trống */}
      <WeightStatsStrip history={history} unit={unit} />
    </div>
  );
};
