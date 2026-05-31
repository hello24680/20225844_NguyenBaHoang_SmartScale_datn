import { apiClient } from './apiClient';

// Public (không cần token) — luồng quên mật khẩu.
const PREFIX = '/api/v1/auth';

export const authService = {
  forgotPassword: (email) =>
    apiClient.post(`${PREFIX}/forgot-password`, { email }),
  verifyResetCode: (email, code) =>
    apiClient.post(`${PREFIX}/verify-reset-code`, { email, code }),
  resetPassword: (email, code, newPassword) =>
    apiClient.post(`${PREFIX}/reset-password`, { email, code, newPassword }),
};
