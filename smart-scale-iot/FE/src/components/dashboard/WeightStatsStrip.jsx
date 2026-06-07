import { useState } from 'react';
import { Icon } from '../Icon';
import { usePreferences } from '../../hooks/usePreferences';
import { convertWeightUnit, formatWeight, filterRealWeighIns } from '../../utils/weightHandlers';

const WINDOW_DAYS = 30;
const PRIMARY_TONE = 'text-primary bg-primary/10';

// Dải thống kê ngang — tính 100% từ history sẵn có (không cần BE mới)
export const WeightStatsStrip = ({ history, unit }) => {
  const { t } = usePreferences();
  const [now] = useState(() => Date.now()); // chốt mốc thời gian 1 lần (tránh impure trong render)
  const cutoff = now - WINDOW_DAYS * 24 * 60 * 60 * 1000;
  // Bỏ lượt cân không phải số đo người thật (cùng quy tắc filterRealWeighIns với đồ thị) → chỉ số khớp.
  const valid = filterRealWeighIns(history);
  const inWindow = valid.filter((d) => d.timestamp >= cutoff);

  let stat = null;
  if (valid.length > 0) {
    const latest = valid[0].weight; // valid desc → [0] là lượt hợp lệ mới nhất
    const sorted = inWindow.slice().sort((a, b) => a.timestamp - b.timestamp);
    const first = sorted[0]?.weight ?? latest; // đầu kỳ trong cửa sổ
    const change = latest - first;
    const avg = inWindow.length ? inWindow.reduce((s, d) => s + d.weight, 0) / inWindow.length : latest;
    stat = { latest, change, avg, count: inWindow.length };
  }

  const w = (kg) => `${formatWeight(convertWeightUnit(kg, 'kg', unit))} ${unit}`;

  // Cột "Thay đổi": icon + màu theo chiều (giảm = xanh lá, tăng = đỏ, không đổi = xám)
  const change = stat?.change ?? 0;
  const changeIcon = change > 0 ? 'trending_up' : change < 0 ? 'trending_down' : 'trending_flat';
  const changeTone = change < 0 ? 'text-emerald-600 bg-emerald-500/10'
    : change > 0 ? 'text-rose-600 bg-rose-500/10'
      : 'text-gray-500 bg-gray-500/10';

  const tiles = stat
    ? [
        { icon: 'scale', tone: PRIMARY_TONE, label: t('dash.stat.latest'), value: w(stat.latest) },
        { icon: changeIcon, tone: changeTone, label: t('dash.stat.change', { days: WINDOW_DAYS }), value: w(Math.abs(stat.change)) },
        { icon: 'monitoring', tone: PRIMARY_TONE, label: t('dash.stat.avg'), value: w(stat.avg) },
        { icon: 'history', tone: PRIMARY_TONE, label: t('dash.stat.count', { days: WINDOW_DAYS }), value: t('dash.stat.times', { n: stat.count }) },
      ]
    : [];

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">{t('dash.statsTitle')}</h3>
      {stat ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {tiles.map((tile) => (
            <div
              key={tile.label}
              className="flex items-center gap-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-white/2 p-3"
            >
              <div className={`size-11 rounded-lg flex items-center justify-center shrink-0 ${tile.tone}`}>
                <Icon name={tile.icon} />
              </div>
              <div className="min-w-0">
                <p className="text-gray-500 dark:text-[#9cb0ba] text-xs font-medium truncate">{tile.label}</p>
                <p className="text-gray-900 dark:text-white text-lg font-bold tabular-nums">{tile.value}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-gray-400 dark:text-[#9cb0ba] text-sm">{t('dash.noStats')}</p>
      )}
    </div>
  );
};
