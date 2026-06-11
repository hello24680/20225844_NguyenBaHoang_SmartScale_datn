// Admin routes (mount tại /api/v1/admin) — toàn bộ requireAuth + requireAdmin.

const express = require('express');
const { requireAuth, requireAdmin } = require('../middlewares/auth.middleware');
const adminController = require('../controllers/adminController');

const router = express.Router();

router.use(requireAuth, requireAdmin);

// Analytics (đặt trước /devices/:id để route tĩnh không bị :id nuốt)
router.get('/stats/overview',            adminController.getOverview);
router.get('/stats/weight-trend',        adminController.getWeightTrend);
router.get('/stats/weight-distribution', adminController.getWeightDistribution);
router.get('/devices',                   adminController.listDevices);
router.get('/activity',                  adminController.getActivity);

// Device config
router.get('/devices/:id',              adminController.getDevice);
router.post('/devices/:id/config',      adminController.updateConfig);
router.post('/devices/:id/wifi',        adminController.updateWifi);
router.post('/devices/:id/rotate-qr',   adminController.rotateQr);

module.exports = router;
