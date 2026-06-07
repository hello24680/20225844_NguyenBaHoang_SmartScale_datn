/**
 * Worker notifier — gửi email kết quả lượt cân (best-effort).
 * Gọi từ handleWeight (nhánh LIVE) sau khi record đã lưu. Tách riêng để handlers.js gọn.
 */
const prisma = require('../config/prisma.client');
const { sendWeighInNotification } = require('../lib/mailer');
const { allow } = require('../lib/rateLimiter');

const COOLDOWN_MS = 2 * 60 * 1000; // 1 email / 2 phút / user (chống cân lại liên tiếp)

const notifyWeighIn = async (userId, weight, timestamp) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.notifyByEmail || !user.email) return;   // gate: bật + có email
  if (!allow(`weighmail:${userId}`, 1, COOLDOWN_MS)) return;  // gate: chống spam

  await sendWeighInNotification(user.email, {
    name: user.name,
    weight,
    timestamp,
  });
  console.log(`[Worker] weigh-in email → ${user.email} (${Number(weight).toFixed(2)}kg)`);
};

module.exports = { notifyWeighIn };
