const publicBoardService = require('../services/publicBoardService');

const BOARD_DEVICE_ID = process.env.PUBLIC_BOARD_DEVICE_ID || '';

// GET /api/v1/public/board/recent — CÔNG KHAI (không auth), chỉ trả field ẩn danh
const getRecentBoard = async (req, res, next) => {
  try {
    if (!BOARD_DEVICE_ID) {
      return res.json({ success: true, data: [], note: 'PUBLIC_BOARD_DEVICE_ID chưa set' });
    }
    const data = await publicBoardService.getRecentBoard(BOARD_DEVICE_ID);
    res.json({ success: true, count: data.length, data });
  } catch (err) { next(err); }
};

module.exports = { getRecentBoard };
