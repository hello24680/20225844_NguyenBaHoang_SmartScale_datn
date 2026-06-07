const prisma = require('../config/prisma.client');

/**
 * N lượt cân MỚI NHẤT của 1 thiết bị. Số thứ tự lấy THẲNG từ database = `id`
 * (autoincrement, duy nhất — không tự tính/đếm). CHỈ trả field an toàn (ẩn cá nhân: không userId/device).
 */
const getRecentBoard = async (deviceId, limit = 20) => {
  const rows = await prisma.weightRecord.findMany({
    where: { deviceId },
    orderBy: { timestamp: 'desc' }, // mới nhất ở đầu bảng
    take: limit,
    select: { id: true, weight: true, status: true, timestamp: true },
  });
  return rows.map((r) => ({ id: r.id, weight: Number(r.weight), status: r.status, timestamp: r.timestamp }));
};

module.exports = { getRecentBoard };
