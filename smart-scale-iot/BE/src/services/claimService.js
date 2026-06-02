/**
 * Claim ticket service — claim-first mechanism (v4).
 *
 * Flow:
 *   1. FE check availability (public).
 *   2. User login + reserve → tạo ticket TTL 30s.
 *   3. User bước lên cân trong 30s → Worker handleWeight tìm ticket → assign userId → DELETE ticket.
 *   4. FE poll status → thấy claimed → hiện "Đã lưu".
 *
 * Edge cases:
 *   - User A đang giữ ticket, user B reserve cùng device → 409 device_busy.
 *   - User A đổi ý → DELETE /reserve → ticket xoá ngay.
 *   - Ticket hết hạn trước khi cân → record = guest (userId null), không "cơ hội 2".
 */

const prisma = require('../config/prisma.client');
const { maskEmail } = require('../utils/maskEmail');

const CLAIM_TICKET_TTL_SEC = 30;
const RECENT_CLAIMED_WINDOW_MS = 60_000; // status: nhìn lùi 60s để tìm record vừa claim

/**
 * Verify QR secret cho rotation.
 * - Device chưa rotate (claimSecret null) → cho qua (backward compat).
 * - Device đã rotate → required match k.
 * Trả { ok, reason? }.
 */
const verifyClaimSecret = async (deviceId, k) => {
  const device = await prisma.device.findUnique({
    where: { deviceId },
    select: { claimSecret: true },
  });
  if (!device) return { ok: false, reason: 'device_not_found' };
  // null = chưa rotate, cho qua
  if (!device.claimSecret) return { ok: true };
  // Đã rotate → required match
  if (!k || k !== device.claimSecret) return { ok: false, reason: 'invalid_qr' };
  return { ok: true };
};

// GET /availability — public (kèm secret check nếu device đã rotate)
const getAvailability = async (deviceId, k) => {
  // Verify QR secret
  const verify = await verifyClaimSecret(deviceId, k);
  if (!verify.ok) {
    return { available: false, error: verify.reason };
  }

  const ticket = await prisma.claimTicket.findFirst({
    where: { deviceId, expiresAt: { gt: new Date() } },
    include: { user: { select: { email: true } } },
    orderBy: { expiresAt: 'desc' },
  });

  if (!ticket) return { available: true };

  const secondsLeft = Math.ceil((ticket.expiresAt - Date.now()) / 1000);
  return {
    available: false,
    busyUntil: ticket.expiresAt,
    busyUserMasked: maskEmail(ticket.user.email),
    secondsLeft,
  };
};

// POST /reserve — requireAuth (kèm secret check)
const reserve = async (userId, deviceId, k) => {
  // 0. Verify QR secret
  const verify = await verifyClaimSecret(deviceId, k);
  if (!verify.ok) return { success: false, error: verify.reason };

  // 1. Check device có đang busy bởi user khác?
  const active = await prisma.claimTicket.findFirst({
    where: { deviceId, expiresAt: { gt: new Date() }, NOT: { userId } },
  });
  if (active) {
    return {
      success: false,
      error: 'device_busy',
      secondsLeft: Math.ceil((active.expiresAt - Date.now()) / 1000),
    };
  }

  // 2. Upsert ticket (1 user = 1 active ticket — userId UNIQUE)
  const expiresAt = new Date(Date.now() + CLAIM_TICKET_TTL_SEC * 1000);
  const ticket = await prisma.claimTicket.upsert({
    where: { userId },
    update: { deviceId, expiresAt },
    create: { userId, deviceId, expiresAt },
  });

  return { success: true, ticketId: ticket.id, expiresIn: CLAIM_TICKET_TTL_SEC };
};

// DELETE /reserve — requireAuth
const cancel = async (userId) => {
  await prisma.claimTicket.deleteMany({ where: { userId } });
  return { success: true };
};

// GET /status — requireAuth
const getStatus = async (userId, ticketId, deviceId) => {
  // 1. Ticket vẫn tồn tại?
  const ticket = await prisma.claimTicket.findFirst({
    where: { id: ticketId, userId },
  });

  if (ticket) {
    if (ticket.expiresAt < new Date()) return { claimed: false, expired: true };
    return {
      claimed: false,
      expiresIn: Math.ceil((ticket.expiresAt - Date.now()) / 1000),
    };
  }

  // 2. Ticket đã gone → tìm record của user vừa claim trong window 60s
  const recent = await prisma.weightRecord.findFirst({
    where: { userId, deviceId },
    orderBy: { timestamp: 'desc' },
  });

  if (recent && Date.now() - recent.timestamp.getTime() < RECENT_CLAIMED_WINDOW_MS) {
    return {
      claimed: true,
      weight: Number(recent.weight),
      timestamp: recent.timestamp,
    };
  }

  return { claimed: false, expired: true };
};

module.exports = {
  getAvailability,
  reserve,
  cancel,
  getStatus,
  CLAIM_TICKET_TTL_SEC,
};
