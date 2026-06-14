const express = require('express');
const { getWeights, getWeightStats, deleteWeight } = require('../controllers/weightDataController');
const { requireAdmin } = require('../middlewares/auth.middleware');

const router = express.Router();

// GET /api/weights - danh sách cân (phân trang + lọc server-side) → { rows, total }
router.get('/', getWeights);

// GET /api/weights/stats - thống kê tổng/max/min/mới nhất theo tập của chủ sở hữu
router.get('/stats', getWeightStats);

// DELETE /api/weights/:id - chỉ admin (dọn rác/sửa dữ liệu); user xem read-only
router.delete('/:id', requireAdmin, deleteWeight);

module.exports = router;
