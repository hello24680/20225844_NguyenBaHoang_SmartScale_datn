const userService = require('../services/userService');

// GET /api/v1/users/profile  (req.user.id sẽ có sau khi cài auth middleware)
const getProfile = async (req, res, next) => {
  try {
    const user = await userService.getProfile(req.user?.id);

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/v1/users/profile
const updateProfile = async (req, res, next) => {
  try {
    const updatedUser = await userService.updateProfile(req.user?.id, req.body);

    res.json({
      success: true,
      data: updatedUser
    });
  } catch (error) {
    next(error);
  }
};

// Các lỗi nghiệp vụ này → 400 + message (để FE hiện toast) thay vì 500.
const VALIDATION_MSGS = new Set([
  'Thiếu mật khẩu hiện tại hoặc mật khẩu mới', 'Mật khẩu mới phải ≥ 6 ký tự',
  'Mật khẩu hiện tại không đúng', 'Mật khẩu mới phải khác mật khẩu cũ',
  'Cần nhập mật khẩu để xác nhận', 'Mật khẩu không đúng',
]);

// POST /api/v1/users/change-password
const changePassword = async (req, res, next) => {
  try {
    const result = await userService.changePassword(req.user?.id, req.body);
    res.json({ success: true, ...result });
  } catch (err) {
    if (VALIDATION_MSGS.has(err.message)) return res.status(400).json({ success: false, message: err.message });
    next(err);
  }
};

// DELETE /api/v1/users/me
const deleteAccount = async (req, res, next) => {
  try {
    const result = await userService.deleteAccount(req.user?.id, req.body);
    res.json({ success: true, ...result });
  } catch (err) {
    if (VALIDATION_MSGS.has(err.message)) return res.status(400).json({ success: false, message: err.message });
    next(err);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  deleteAccount
};
