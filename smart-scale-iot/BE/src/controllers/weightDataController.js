const weightDataService = require('../services/weightDataService');
const prisma = require('../config/prisma.client');

// Helper: admin xem hết, user chỉ xem của mình
const ownerFilter = (req) => req.user?.role === 'admin' ? undefined : req.user?.id;

// GET /api/v1/weights?limit=&offset=&status=&from=&to=&q=  → { rows, total }
const getWeights = async (req, res, next) => {
  try {
    const data = await weightDataService.getWeights({
      userId: ownerFilter(req),
      limit: parseInt(req.query.limit) || 50,
      offset: parseInt(req.query.offset) || 0,
      status: req.query.status,
      from: req.query.from,
      to: req.query.to,
      q: req.query.q,
    });
    res.json({ success: true, data });
  } catch (err) { next(err); }
};

// GET /api/v1/weights/stats → { total, max, min, newest } theo tập của chủ sở hữu
const getWeightStats = async (req, res, next) => {
  try {
    res.json({ success: true, data: await weightDataService.getWeightStats({ userId: ownerFilter(req) }) });
  } catch (err) { next(err); }
};

// DELETE /api/v1/weights/:id — chỉ admin (gate requireAdmin ở route); xoá được mọi record kể cả guest
const deleteWeight = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const record = await prisma.weightRecord.findUnique({ where: { id } });
    if (!record) {
      return res.status(404).json({ success: false, message: 'Record không tồn tại' });
    }
    await weightDataService.deleteWeight(id);
    res.json({ success: true, message: 'Đã xoá' });
  } catch (err) { next(err); }
};

module.exports = { getWeights, getWeightStats, deleteWeight };
