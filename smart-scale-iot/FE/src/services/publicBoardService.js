import { apiClient } from './apiClient';

export const getBoardRecent = () => apiClient.get('/api/v1/public/board/recent');
