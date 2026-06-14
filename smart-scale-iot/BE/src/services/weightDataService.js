const prisma = require('../config/prisma.client');

// Lịch sử cân — phân trang + lọc server-side. Trả { rows, total } (total = đếm thật theo filter).
// Filter: userId (admin bỏ qua = xem hết) · status · from/to (mốc ms) · q (số kg, làm tròn xuống → [floor, floor+1)).
const getWeights = async ({ userId, limit = 50, offset = 0, status, from, to, q } = {}) => {
  const where = {};
  if (userId !== undefined && userId !== null) where.userId = userId;
  if (status === 'stable' || status === 'unstable') where.status = status;
  if (from || to) {
    where.timestamp = {};
    if (from) where.timestamp.gte = new Date(Number(from));
    if (to) where.timestamp.lt = new Date(Number(to));
  }
  const n = parseFloat(q);
  if (q !== undefined && q !== '' && !Number.isNaN(n)) {
    where.weight = { gte: Math.floor(n), lt: Math.floor(n) + 1 };
  }
  const take = Math.min(Number(limit) || 50, 5000);
  const skip = Math.max(Number(offset) || 0, 0);
  const [rows, total] = await Promise.all([
    prisma.weightRecord.findMany({ where, orderBy: { timestamp: 'desc' }, take, skip }),
    prisma.weightRecord.count({ where }),
  ]);
  return { rows, total };
};

// Delete a single weight record by id
const deleteWeight = async (id) => {
  return await prisma.weightRecord.delete({
    where: { id: parseInt(id) }
  });
};

// Thống kê toàn tập của chủ sở hữu (admin = toàn DB): tổng / max / min / mới nhất.
// KHÔNG theo filter bảng — luôn là toàn bộ của user/admin (khớp hành vi thẻ Thống kê cũ).
const getWeightStats = async ({ userId } = {}) => {
  const where = userId !== undefined && userId !== null ? { userId } : {};
  const [agg, newest] = await Promise.all([
    prisma.weightRecord.aggregate({ where, _count: { _all: true }, _max: { weight: true }, _min: { weight: true } }),
    prisma.weightRecord.findFirst({ where, orderBy: { timestamp: 'desc' }, select: { weight: true } }),
  ]);
  return {
    total: agg._count._all,
    max: agg._max.weight != null ? Number(agg._max.weight) : 0,
    min: agg._min.weight != null ? Number(agg._min.weight) : 0,
    newest: newest ? Number(newest.weight) : 0,
  };
};

module.exports = {
  getWeights,
  getWeightStats,
  deleteWeight
};
