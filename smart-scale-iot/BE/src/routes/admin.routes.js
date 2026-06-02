/**
 * Admin routes (mount tại /api/v1/admin). Toàn bộ require auth + role admin.
 *   Analytics:
 *   - GET /stats/overview            → KPI + guest/user split
 *   - GET /stats/weight-trend?range= → lượt cân/ngày (7|30)
 *   - GET /stats/weight-distribution → histogram bucket kg
 *   - GET /devices                   → list mọi device + health
 *   - GET /activity?deviceId=&limit= → device_logs gần nhất
 *   Device config (theo deviceId string):
 *   - GET  /devices/:id              → device info + sync state
 *   - POST /devices/:id/config       → update name/caliFactor/offset
 *   - POST /devices/:id/wifi         → update wifi creds
 *   - POST /devices/:id/rotate-qr    → đổi mã claim
 */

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
