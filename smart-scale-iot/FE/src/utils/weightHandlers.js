// Xử lý và transform weight data

import { ScaleStatus, MIN_VALID_WEIGHT_KG } from '../constants/scaleConstants';

// Lọc lượt cân "thật": bỏ chưa stable, dưới sàn, hoặc <50% median (cân trống/vật nhẹ)
export const filterRealWeighIns = (records) => {
  const stable = records.filter(
    (r) => r.status === ScaleStatus.STABLE && Number(r.weight) >= MIN_VALID_WEIGHT_KG
  );
  if (stable.length < 3) return stable; // quá ít dữ liệu để suy median đáng tin → giữ nguyên
  const sorted = stable.map((r) => Number(r.weight)).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const floor = median * 0.5; // bỏ lượt < 50% median (vd median ~62kg → bỏ <31kg)
  return stable.filter((r) => Number(r.weight) >= floor);
};

export const convertWeightUnit = (weight, fromUnit, toUnit) => {
  if (fromUnit === toUnit) return weight;
  
  if (fromUnit === 'kg' && toUnit === 'lbs') {
    return weight * 2.20462;
  }
  
  if (fromUnit === 'lbs' && toUnit === 'kg') {
    return weight / 2.20462;
  }
  
  return weight;
};

export const formatWeight = (weight, decimals = 2) => {
  return weight.toFixed(decimals);
};
