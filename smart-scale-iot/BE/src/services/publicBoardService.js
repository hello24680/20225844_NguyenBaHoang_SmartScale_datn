const prisma = require('../config/prisma.client');

const VN_OFFSET_MS = 7 * 60 * 60 * 1000; // VN = UTC+7 (cố định, không DST)
// Khoá ngày theo giờ VN ('YYYY-MM-DD') để reset STT mỗi ngày
const vnDayKey = (ts) => new Date(new Date(ts).getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);

/**
 * N lượt cân MỚI NHẤT của 1 thiết bị (không gò theo ngày — lấy tới hiện tại).
 * STT vẫn RESET theo ngày VN của từng lượt. CHỈ trả field an toàn (ẩn cá nhân: không userId/id/device).
 */
const getRecentBoard = async (deviceId, limit = 20) => {
  // Lấy tối đa 1000 lượt gần nhất — đủ để đánh STT-theo-ngày chính xác cho các dòng hiển thị
  const recent = await prisma.weightRecord.findMany({
    where: { deviceId },
    orderBy: { timestamp: 'desc' },
    take: 1000,
    select: { weight: true, status: true, timestamp: true },
  });

  const asc = recent.reverse(); // cũ -> mới để đánh STT
  let lastDay = null;
  let seq = 0;
  const withSeq = asc.map((r) => {
    const day = vnDayKey(r.timestamp);
    if (day !== lastDay) { lastDay = day; seq = 0; }
    seq += 1;
    return { seq, weight: Number(r.weight), status: r.status, timestamp: r.timestamp };
  });

  return withSeq.slice(-limit).reverse(); // N mới nhất, mới -> cũ (đầu bảng = mới nhất)
};

module.exports = { getRecentBoard };
