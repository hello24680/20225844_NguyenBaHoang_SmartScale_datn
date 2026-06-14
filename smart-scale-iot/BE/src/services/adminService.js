// Admin service — device config/wifi qua REST + analytics tổng quan hệ thống.
// Flow sync: REST → DB (authoritative) → publish MQTT cmd → ESP32 ACK → worker update sync col.

const prisma = require('../config/prisma.client');
const mqttPublisher = require('../lib/mqttPublisher');
const { generateClaimSecret } = require('../utils/generateSecret');
const { DEVICE_OFFLINE_THRESHOLD_MS } = require('../config/constants');

const getDevice = async (deviceId) => {
  const device = await prisma.device.findUnique({
    where: { deviceId },
    select: {
      id: true,
      deviceId: true,
      name: true,
      status: true,
      caliFactor: true,
      offset: true,
      lastSeen: true,
      configPendingSince: true,
      configSyncedAt: true,
      wifiPendingSince: true,
      wifiSyncedAt: true,
      wifiSyncFailed: true,
      claimSecret: true,       // admin xem được để build QR URL
      claimRotatedAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!device) throw new Error('Device not found');
  return { ...device, offset: Number(device.offset) };
};

const rotateQr = async (deviceId) => {
  const claimSecret = generateClaimSecret();
  const claimRotatedAt = new Date();
  await prisma.device.update({
    where: { deviceId },
    data: { claimSecret, claimRotatedAt },
  });
  // Đồng thời xoá toàn bộ ticket active cho deviceId — old QR đã giữ chỗ cũng bị huỷ
  await prisma.claimTicket.deleteMany({ where: { deviceId } });
  await prisma.deviceLog.create({ data: { deviceId, level: 'info', message: '[admin] Đổi mã QR claim' } });
  return { success: true, claimSecret, claimRotatedAt };
};

const updateConfig = async (deviceId, data) => {
  // 1. Save DB trước (DB-authoritative)
  const updatePayload = {
    configPendingSince: new Date(),
  };
  if (data.name !== undefined)       updatePayload.name = data.name;
  if (data.caliFactor !== undefined) updatePayload.caliFactor = parseFloat(data.caliFactor);
  if (data.offset !== undefined)     updatePayload.offset = parseInt(data.offset);

  await prisma.device.update({ where: { deviceId }, data: updatePayload });
  await prisma.deviceLog.create({ data: { deviceId, level: 'info', message: '[admin] Cập nhật cấu hình thiết bị' } });

  // 2. Publish cmd MQTT (background, best-effort)
  const cmdPayload = { action: 'update_config' };
  if (data.name !== undefined)       cmdPayload.name = data.name;
  if (data.caliFactor !== undefined) cmdPayload.caliFactor = parseFloat(data.caliFactor);
  if (data.offset !== undefined)     cmdPayload.offset = parseInt(data.offset);

  const published = mqttPublisher.publishCmd(deviceId, cmdPayload);

  return {
    success: true,
    message: published
      ? 'Đã lưu, ESP32 sẽ áp dụng trong vài giây'
      : 'Đã lưu vào DB. Broker không kết nối được — ESP32 sẽ sync khi online lại',
    pending: true,
  };
};

const updateWifi = async (deviceId, { ssid, password }) => {
  // 1. Save pending state (chưa update ssid/password thật trên DB — đợi ACK ESP32 báo apply OK)
  await prisma.device.update({
    where: { deviceId },
    data: { wifiPendingSince: new Date(), wifiSyncFailed: false },
  });
  await prisma.deviceLog.create({ data: { deviceId, level: 'info', message: '[admin] Cập nhật WiFi' } });

  // 2. Publish cmd
  const published = mqttPublisher.publishCmd(deviceId, {
    action: 'update_wifi',
    ssid,
    password,
  });

  return {
    success: true,
    message: published
      ? 'Đã gửi WiFi mới. ESP32 sẽ test trong 15s, fail thì rollback về WiFi cũ'
      : 'Broker không kết nối được — không gửi được cmd, vui lòng thử lại',
    pending: published,
  };
};

// ─── ANALYTICS ──────────────────────────────────────────────────────────────

// Online = lastSeen trong ngưỡng (suy ra realtime; KHÔNG tin cột status vì worker chỉ set 'online').
const isOnline = (lastSeen) =>
  !!lastSeen && (Date.now() - new Date(lastSeen).getTime()) <= DEVICE_OFFLINE_THRESHOLD_MS;

// KPI tổng quan + guest/user split (1 call cho cả KPI cards + donut).
const getOverview = async () => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const onlineSince = new Date(Date.now() - DEVICE_OFFLINE_THRESHOLD_MS);

  const [totalRecords, todayRecords, totalUsers, devicesTotal, devicesOnline, guestCount, userCount] =
    await Promise.all([
      prisma.weightRecord.count(),
      prisma.weightRecord.count({ where: { timestamp: { gte: startOfToday } } }),
      prisma.user.count(),
      prisma.device.count(),
      prisma.device.count({ where: { lastSeen: { gte: onlineSince } } }),
      prisma.weightRecord.count({ where: { userId: null } }),
      prisma.weightRecord.count({ where: { userId: { not: null } } }),
    ]);

  return { totalRecords, todayRecords, totalUsers, devicesTotal, devicesOnline, guestCount, userCount };
};

// Cửa sổ TRƯỢT N ngày gần nhất tới hôm nay; nhóm theo ngày (giờ server), điền 0 cho ngày trống.
const getWeightTrend = async (days = 7) => {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));

  const records = await prisma.weightRecord.findMany({
    where: { timestamp: { gte: since } },
    select: { timestamp: true },
  });

  const counts = {};
  for (const r of records) {
    const d = r.timestamp;
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    counts[key] = (counts[key] || 0) + 1;
  }

  const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const label = days <= 7
      ? WD[d.getDay()]
      : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    out.push({ date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, label, count: counts[key] || 0 });
  }
  return out;
};

// Histogram bucket 10kg: width_bucket(weight,40,100,6) → 0=<40, 1..6=40-50..90-100, 7=>=100
const getWeightDistribution = async () => {
  const rows = await prisma.$queryRaw`
    SELECT width_bucket(weight, 40, 100, 6) AS b, COUNT(*)::int AS count
    FROM weight_records GROUP BY b ORDER BY b`;
  const LABELS = ['<40', '40-50', '50-60', '60-70', '70-80', '80-90', '90-100', '>100'];
  const result = LABELS.map((label) => ({ label, count: 0 }));
  for (const r of rows) {
    const idx = Number(r.b);
    if (idx >= 0 && idx < LABELS.length) result[idx].count = Number(r.count);
  }
  return result;
};

// List mọi device + health (online suy từ lastSeen, lỗi gần nhất từ device_logs).
const listDevices = async () => {
  const devices = await prisma.device.findMany({ orderBy: { deviceId: 'asc' } });
  return Promise.all(devices.map(async (d) => {
    const lastError = await prisma.deviceLog.findFirst({
      where: { deviceId: d.deviceId, level: 'error' },
      orderBy: { timestamp: 'desc' },
      select: { message: true, timestamp: true },
    });
    return {
      deviceId: d.deviceId,
      name: d.name,
      online: isOnline(d.lastSeen),
      lastSeen: d.lastSeen,
      caliFactor: d.caliFactor,
      offset: Number(d.offset),
      rssi: d.rssi,
      uptimeSec: d.uptimeSec,
      configSyncedAt: d.configSyncedAt,
      configPendingSince: d.configPendingSince,
      wifiSyncedAt: d.wifiSyncedAt,
      wifiPendingSince: d.wifiPendingSince,
      wifiSyncFailed: d.wifiSyncFailed,
      lastError,
    };
  }));
};

// Recent activity từ device_logs (gồm cả thao tác admin đã log ở trên). Filter optional theo device.
// Phân trang server-side: trả { rows, total } để FE hiện tổng thật + duyệt mọi trang (không còn trần cứng).
const getActivity = async ({ deviceId, limit = 10, offset = 0 } = {}) => {
  const where = deviceId ? { deviceId } : {};
  const take = Math.min(Number(limit) || 10, 100);
  const skip = Math.max(Number(offset) || 0, 0);
  const [rows, total] = await Promise.all([
    prisma.deviceLog.findMany({
      where,
      orderBy: { timestamp: 'desc' },
      skip,
      take,
      select: { id: true, deviceId: true, level: true, message: true, timestamp: true },
    }),
    prisma.deviceLog.count({ where }),
  ]);
  return { rows, total };
};

module.exports = {
  getDevice,
  updateConfig,
  updateWifi,
  rotateQr,
  getOverview,
  getWeightTrend,
  getWeightDistribution,
  listDevices,
  getActivity,
};
