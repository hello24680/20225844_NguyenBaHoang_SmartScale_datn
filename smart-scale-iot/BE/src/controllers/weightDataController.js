const weightDataService = require('../services/weightDataService');
const prisma = require('../config/prisma.client');

// Helper: admin xem hết, user chỉ xem của mình
const ownerFilter = (req) => req.user?.role === 'admin' ? undefined : req.user?.id;

// GET /api/v1/weights?limit=&offset=
const getWeights = async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    const data = await weightDataService.getWeights({
      userId: ownerFilter(req),
      limit,
      offset
    });
    res.json({ success: true, data });
  } catch (err) { next(err); }
};

// GET /api/v1/weights/latest
const getLatest = async (req, res, next) => {
  try {
    const data = await weightDataService.getLatestWeight({ userId: ownerFilter(req) });
    res.json({ success: true, data });
  } catch (err) { next(err); }
};

// DELETE /api/v1/weights/:id — admin xoá bất kỳ, user chỉ xoá của mình
const deleteWeight = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);

    if (req.user?.role !== 'admin') {
      const record = await prisma.weightRecord.findUnique({ where: { id } });
      if (!record) {
        return res.status(404).json({ success: false, message: 'Record không tồn tại' });
      }
      if (record.userId !== req.user?.id) {
        return res.status(403).json({ success: false, message: 'Không có quyền xoá record này' });
      }
    }

    await weightDataService.deleteWeight(id);
    res.json({ success: true, message: 'Đã xoá' });
  } catch (err) { next(err); }
};

module.exports = { getWeights, getLatest, deleteWeight };
