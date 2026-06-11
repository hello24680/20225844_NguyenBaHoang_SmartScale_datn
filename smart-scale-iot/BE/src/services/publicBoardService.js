const prisma = require('../config/prisma.client');

// N lượt cân mới nhất của 1 thiết bị — STT lấy thẳng từ `id` DB; chỉ trả field an toàn (không userId/device)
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
