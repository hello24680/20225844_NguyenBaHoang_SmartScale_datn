const express = require('express');
const authRoutes = require('./auth.routes');
const weightDataRoutes = require('./weightData.routes');
const deviceRoutes = require('./device.routes');
const userRoutes = require('./user.routes');
const claimRoutes = require('./claim.routes');
const adminRoutes = require('./admin.routes');
const publicBoardRoutes = require('./publicBoard.routes');
const { requireAuth } = require('../middlewares/auth.middleware');

const router = express.Router();

// Public — auth + claim availability (claim.routes tự áp requireAuth ở endpoint cần)
router.use('/auth', authRoutes);
router.use('/claim', claimRoutes);
router.use('/public/board', publicBoardRoutes);   // CÔNG KHAI — board dữ liệu cân (TV)

// Protected — yêu cầu đăng nhập
router.use('/weights', requireAuth, weightDataRoutes);
router.use('/device', requireAuth, deviceRoutes);
router.use('/users', requireAuth, userRoutes);

// Admin — requireAuth + requireAdmin (áp trong admin.routes)
router.use('/admin', adminRoutes);

module.exports = router;
