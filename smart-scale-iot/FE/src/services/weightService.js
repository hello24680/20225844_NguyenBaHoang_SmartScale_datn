import { apiClient } from './apiClient';

// GET weight history (BE default limit=50; truyền limit/offset nếu cần phân trang sau)
const getHistory = async () => {
  const dataList = await apiClient.get('/api/v1/weights');
  return dataList.map(item => ({
    id: item.id,
    weight: parseFloat(item.weight),
    status: item.status,
    timestamp: new Date(item.timestamp).getTime(),
  }));
};

// DELETE 1 record
const deleteWeight = async (id) => {
  return await apiClient.delete(`/api/v1/weights/${id}`);
};

export const weightService = { getHistory, deleteWeight };
