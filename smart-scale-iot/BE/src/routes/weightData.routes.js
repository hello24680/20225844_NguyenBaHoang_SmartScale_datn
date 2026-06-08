const express = require('express');
const { getWeights, deleteWeight } = require('../controllers/weightDataController');
const { requireAdmin } = require('../middlewares/auth.middleware');

const router = express.Router();

// GET /api/weights - Get weight list (50 latest)
router.get('/', getWeights);

// DELETE /api/weights/:id - chỉ admin (dọn rác/sửa dữ liệu); user xem read-only
router.delete('/:id', requireAdmin, deleteWeight);

module.exports = router;
