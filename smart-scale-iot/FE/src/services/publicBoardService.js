import { apiClient } from './apiClient';

// apiClient.get unwrap sẵn -> trả thẳng MẢNG dòng cân (BE đã ẩn cá nhân, chỉ seq/weight/status/timestamp)
export const getBoardRecent = () => apiClient.get('/api/v1/public/board/recent');
