import { apiClient } from './apiClient';

// Chuẩn hoá 1 bản ghi từ BE → shape FE dùng (weight số, timestamp ms)
const mapRecord = (item) => ({
  id: item.id,
  weight: parseFloat(item.weight),
  status: item.status,
  timestamp: new Date(item.timestamp).getTime(),
});

// Dashboard/App: 50 lượt gần nhất (BE giờ trả { rows, total } → đọc .rows)
const getHistory = async () => {
  const res = await apiClient.get('/api/v1/weights');
  return res.rows.map(mapRecord);
};

// History Log: 1 trang theo filter server-side. rangeDays>0 → from = mốc (now - days).
const getHistoryPage = async ({ page = 1, limit = 10, status, rangeDays, q } = {}) => {
  const params = new URLSearchParams({ limit: String(limit), offset: String((page - 1) * limit) });
  if (status && status !== 'all') params.set('status', status);
  if (rangeDays && rangeDays > 0) params.set('from', String(Date.now() - rangeDays * 86400000));
  if (q && q.trim()) params.set('q', q.trim());
  const res = await apiClient.get(`/api/v1/weights?${params.toString()}`);
  return { rows: res.rows.map(mapRecord), total: res.total };
};

// Lấy mọi bản ghi trong cửa sổ [from, to) (epoch ms) — cho biểu đồ Dashboard theo kỳ (tuần/tháng).
const getRange = async ({ from, to } = {}) => {
  const params = new URLSearchParams({ limit: '5000' });
  if (from) params.set('from', String(from));
  if (to) params.set('to', String(to));
  const res = await apiClient.get(`/api/v1/weights?${params.toString()}`);
  return res.rows.map(mapRecord);
};

// Thống kê toàn tập của chủ sở hữu (admin = toàn DB) → { total, max, min, newest }
const getWeightStats = async () => apiClient.get('/api/v1/weights/stats');

// DELETE 1 record
const deleteWeight = async (id) => {
  return await apiClient.delete(`/api/v1/weights/${id}`);
};

export const weightService = { getHistory, getHistoryPage, getRange, getWeightStats, deleteWeight };
