const authService = require('../services/authService');

// POST /api/v1/auth/send-register-code — body { email }
const sendRegisterCode = async (req, res) => {
  try {
    await authService.sendRegisterCode(req.body);
    res.json({ success: true, message: 'Mã xác nhận đã được gửi tới email của bạn.' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// POST /api/v1/auth/register — body { email, password, name, code }
const register = async (req, res, next) => {
  try {
    const { token, user } = await authService.register(req.body);
    res.status(201).json({ success: true, data: { token, user } });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// POST /api/v1/auth/login — body { email, password }
const login = async (req, res, next) => {
  try {
    const { token, user } = await authService.login(req.body);
    res.json({ success: true, data: { token, user } });
  } catch (err) {
    res.status(401).json({ success: false, message: err.message });
  }
};

// POST /api/v1/auth/logout — stateless (FE xoá localStorage); giữ endpoint cho audit sau này
const logout = (req, res) => {
  res.json({ success: true, message: 'Đã đăng xuất' });
};

// GET /api/v1/auth/me — cần requireAuth middleware
const me = async (req, res, next) => {
  try {
    const user = await authService.getMe(req.user.id);
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/auth/forgot-password — body { email }
const forgotPassword = async (req, res) => {
  try {
    await authService.forgotPassword(req.body);
    res.json({ success: true, message: 'Nếu email tồn tại, mã đặt lại đã được gửi.' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// POST /api/v1/auth/verify-reset-code — body { email, code }
const verifyResetCode = async (req, res) => {
  try {
    const data = await authService.verifyResetCode(req.body);
    res.json({ success: true, data });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// POST /api/v1/auth/reset-password — body { email, code, newPassword }
const resetPassword = async (req, res) => {
  try {
    await authService.resetPassword(req.body);
    res.json({ success: true, message: 'Đổi mật khẩu thành công.' });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

module.exports = { sendRegisterCode, register, login, logout, me, forgotPassword, verifyResetCode, resetPassword };
