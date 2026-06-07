const express = require('express');
const { getRecentBoard } = require('../controllers/publicBoardController');

const router = express.Router();

// GET /api/v1/public/board/recent — bảng dữ liệu cân công khai (TV cổng trường), KHÔNG requireAuth
router.get('/recent', getRecentBoard);

module.exports = router;
