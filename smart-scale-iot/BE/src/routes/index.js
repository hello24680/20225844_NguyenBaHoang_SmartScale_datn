const express = require('express');
const authRoutes = require('./auth.routes');
const weightDataRoutes = require('./weightData.routes');
const deviceRoutes = require('./device.routes');
const userRoutes = require('./user.routes');
const { requireAuth } = require('../middlewares/auth.middleware');

const router = express.Router();

// Public — auth
router.use('/auth', authRoutes);

// Protected — yêu cầu đăng nhập
router.use('/weights', requireAuth, weightDataRoutes);
router.use('/device', requireAuth, deviceRoutes);
router.use('/users', requireAuth, userRoutes);

module.exports = router;
