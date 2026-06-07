/**
 * Utility Functions: Weight Data Handlers
 * Xử lý và transform weight data
 */

import { ScaleStatus, MIN_VALID_WEIGHT_KG } from '../constants/scaleConstants';

/**
 * Kiểm tra xem record có nên thêm vào history không
 */
export const shouldAddToHistory = (newRecord, history) => {
  if (newRecord.status !== ScaleStatus.STABLE) {
    return false;
  }

  // Avoid duplicate entries
  if (history.length > 0) {
    const lastRecord = history[0];
    if (Math.abs(lastRecord.weight - newRecord.weight) < 0.01) {
      return false;
    }
  }

  return true;
};

/**
 * Lọc lượt cân "thật" cho đồ thị / thống kê cân nặng người.
 * Bỏ: lượt chưa ổn định (status != stable), dưới sàn tuyệt đối, hoặc thấp bất thường so với
 * median (cân-trống / đặt-chân-hờ / vật nhẹ — không phải số đo cơ thể).
 * Median tự thích nghi theo cân nặng thật → không lệ thuộc 1 ngưỡng tuyệt đối cố định.
 * (Hầu hết bản ghi hiện là "stable" nên median là tín hiệu chính; guard status để future-proof.)
 */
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

/**
 * Update chart data với giới hạn số điểm
 */
export const updateChartData = (currentData, newRecord, maxPoints = 50) => {
  const newData = [...currentData, newRecord];
  
  if (newData.length > maxPoints) {
    return newData.slice(newData.length - maxPoints);
  }
  
  return newData;
};

/**
 * Update history với giới hạn số records
 */
export const updateHistory = (currentHistory, newRecord, maxRecords = 100) => {
  const newHistory = [newRecord, ...currentHistory];
  
  if (newHistory.length > maxRecords) {
    return newHistory.slice(0, maxRecords);
  }
  
  return newHistory;
};

/**
 * Convert weight unit (kg to lbs hoặc ngược lại)
 */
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

/**
 * Format weight display với số thập phân
 */
export const formatWeight = (weight, decimals = 2) => {
  return weight.toFixed(decimals);
};
