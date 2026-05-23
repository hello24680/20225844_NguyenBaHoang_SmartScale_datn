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

module.exports = {
  getProfile,
  updateProfile
};
