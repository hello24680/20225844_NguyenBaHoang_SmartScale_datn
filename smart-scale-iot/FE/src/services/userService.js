import { apiClient } from './apiClient';

const getProfile = async () => {
  return await apiClient.get('/api/v1/users/profile');
};

const updateProfile = async (userData) => {
  return await apiClient.put('/api/v1/users/profile', userData);
};

// Đổi mật khẩu khi đã đăng nhập (verify mật khẩu cũ ở BE)
const changePassword = async (currentPassword, newPassword) => {
  return await apiClient.post('/api/v1/users/change-password', { currentPassword, newPassword });
};

// Bật/tắt nhận email cân — lưu qua updateProfile (field nằm trong allow-list BE)
const updateNotify = async (notifyByEmail) => {
  return await apiClient.put('/api/v1/users/profile', { notifyByEmail });
};

// Xoá tài khoản — xác nhận bằng gõ câu (kiểm ở FE) → DELETE không body
const deleteAccount = async () => {
  return await apiClient.delete('/api/v1/users/me');
};

export const userService = { getProfile, updateProfile, changePassword, updateNotify, deleteAccount };
