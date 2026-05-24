import { apiClient } from './apiClient';

const getProfile = async () => {
  return await apiClient.get('/api/v1/users/profile');
};

const updateProfile = async (userData) => {
  return await apiClient.put('/api/v1/users/profile', userData);
};

export const userService = { getProfile, updateProfile };
