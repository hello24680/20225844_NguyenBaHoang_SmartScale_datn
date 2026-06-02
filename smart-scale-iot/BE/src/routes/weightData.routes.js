const express = require('express');
const { getWeights, getLatest, deleteWeight } = require('../controllers/weightDataController');
const { requireAdmin } = require('../middlewares/auth.middleware');

const router = express.Router();

// GET /api/weights - Get weight list (50 latest)
router.get('/', getWeights);

// GET /api/weights/latest - Get latest weight
router.get('/latest', getLatest);

// DELETE /api/weights/:id - chỉ admin (dọn rác/sửa dữ liệu); user xem read-only
router.delete('/:id', requireAdmin, deleteWeight);

module.exports = router;
