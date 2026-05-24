const authService = require('../services/authService');

// POST /api/v1/auth/register — body { email, password, name }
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

// POST /api/v1/auth/logout — server stateless, FE chỉ cần xoá localStorage
// Endpoint vẫn giữ để FE gọi cho "đối xứng" + sau này muốn thêm audit log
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

module.exports = { register, login, logout, me };
