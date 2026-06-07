/**
 * MQTT Worker — Message handlers (v4).
 * 5 type chính:
 *   - "weight"      → check claim ticket → INSERT weight_record (userId từ ticket hoặc null) → DELETE ticket sau khi consume
 *   - "config_ack"  → ESP32 đã apply config thành công → clear configPendingSince, set configSyncedAt
 *   - "wifi_ack"    → success: clear pending + set synced. fail (rollback): set wifiSyncFailed + log
 *   - "device_log"  → INSERT vào device_logs
 *   - "heartbeat"   → UPDATE devices.lastSeen + status='online'
 *
 * Backward compat: vẫn giữ "config_data" (boot snapshot từ ESP32 cũ).
 */

const prisma = require('../config/prisma.client');
const { deviceService } = require('../services');
const { DEFAULT_CALI_FACTOR } = require('../config/constants');
const { notifyWeighIn } = require('./notifier');

// ─── WEIGHT ────────────────────────────────────────────────────────────────────
const handleWeight = async (data) => {
  const { deviceId, weight, weightStatus, offlineSec, seq } = data;

  if (!deviceId || weight === undefined) {
    console.error('[Worker] handleWeight: missing deviceId or weight');
    return;
  }
  const w = parseFloat(weight);
  if (Number.isNaN(w)) {
    console.error('[Worker] handleWeight: weight NaN', weight);
    return;
  }

  // Auto-create device lần đầu thấy (DB-authoritative cho name/cali/offset).
  await prisma.device.upsert({
    where: { deviceId },
    update: { lastSeen: new Date(), status: 'online' },
    create: {
      deviceId,
      name: `SmartScale-${deviceId.slice(-6)}`,
      status: 'online',
      caliFactor: DEFAULT_CALI_FACTOR,
      offset: 0,
      lastSeen: new Date(),
    },
  });

  // offlineSec → timestamp (0/missing = realtime)
  const timestamp = (offlineSec ?? 0) > 0
    ? new Date(Date.now() - offlineSec * 1000)
    : new Date();

  // ─── REPLAY (record offline có seq): guest + idempotent theo (deviceId, seq) ───
  const isReplay = seq !== undefined && seq !== null;
  if (isReplay) {
    await prisma.weightRecord.upsert({
      where: { deviceId_seq: { deviceId, seq } },
      update: {},                       // đã có → bỏ qua (chống trùng khi replay lặp)
      create: { deviceId, weight: w, status: weightStatus || 'stable', userId: null, seq, timestamp },
    });
    console.log(`[Worker] Weight (offline replay seq=${seq}) ${weight}kg ← ${deviceId} guest`);
    return;
  }

  // ─── LIVE: tra ticket → userId; create + consume ticket trong 1 transaction ───
  const ticket = await prisma.claimTicket.findFirst({
    where: { deviceId, expiresAt: { gt: new Date() } },
    orderBy: { expiresAt: 'desc' },
  });
  const userId = ticket?.userId ?? null;

  const ops = [
    prisma.weightRecord.create({
      data: { deviceId, weight: w, status: weightStatus || 'stable', userId, timestamp },
    }),
  ];
  if (ticket) ops.push(prisma.claimTicket.delete({ where: { id: ticket.id } }));
  await prisma.$transaction(ops);

  console.log(
    `[Worker] Weight saved ${weight}kg ← ${deviceId} (userId=${userId ?? 'guest'}, claimed=${!!ticket})`
  );

  // Gửi email kết quả (best-effort): chỉ khi đã gắn user + lượt ổn định.
  // KHÔNG await (đỡ chặn message kế) + .catch (mail lỗi không làm rớt handler, record đã lưu).
  const status = weightStatus || 'stable';
  if (userId && status === 'stable') {
    notifyWeighIn(userId, w, timestamp).catch((e) =>
      console.error('[Worker] notifyWeighIn failed:', e.message)
    );
  }
};

// ─── CONFIG ACK ────────────────────────────────────────────────────────────────
const handleConfigAck = async (data) => {
  const { deviceId, success, message } = data;
  if (!deviceId) return;

  if (success === false) {
    await prisma.deviceLog.create({
      data: { deviceId, level: 'error', message: `Config sync failed: ${message || 'unknown'}` },
    });
    console.warn(`[Worker] config_ack FAIL ${deviceId}: ${message}`);
    return;
  }

  await prisma.device.update({
    where: { deviceId },
    data: { configSyncedAt: new Date(), configPendingSince: null },
  });
  console.log(`[Worker] config_ack OK ${deviceId}`);
};

// ─── WIFI ACK (with rollback support) ──────────────────────────────────────────
const handleWifiAck = async (data) => {
  const { deviceId, success, ssid, reason, revertedTo } = data;
  if (!deviceId) return;

  if (success) {
    await prisma.device.update({
      where: { deviceId },
      data: { wifiSyncedAt: new Date(), wifiPendingSince: null, wifiSyncFailed: false },
    });
    console.log(`[Worker] wifi_ack OK ${deviceId} → ${ssid}`);
  } else {
    await prisma.device.update({
      where: { deviceId },
      data: { wifiPendingSince: null, wifiSyncFailed: true },
    });
    await prisma.deviceLog.create({
      data: {
        deviceId,
        level: 'warn',
        message: `WiFi rollback to "${revertedTo || 'unknown'}": ${reason || 'unknown'}`,
      },
    });
    console.warn(`[Worker] wifi_ack ROLLBACK ${deviceId}: ${reason}`);
  }
};

// ─── DEVICE LOG ────────────────────────────────────────────────────────────────
const handleDeviceLog = async (data) => {
  const { deviceId, level, message, code } = data;
  if (!deviceId || !message) return;

  // Compose message: include code prefix nếu có
  const composedMessage = code ? `[${code}] ${message}` : message;

  await prisma.deviceLog.create({
    data: { deviceId, level: level || 'info', message: composedMessage },
  });
  console.log(`[Worker] device_log [${level}] ${deviceId}: ${composedMessage}`);
};

// ─── HEARTBEAT ─────────────────────────────────────────────────────────────────
const handleHeartbeat = async (data) => {
  const { deviceId } = data;
  if (!deviceId) return;

  await prisma.device.update({
    where: { deviceId },
    data: {
      lastSeen: new Date(),
      status: 'online',
      ...(data.rssi !== undefined && { rssi: parseInt(data.rssi) }),
      ...(data.uptime !== undefined && { uptimeSec: parseInt(data.uptime) }),
    },
  });
  // Verbose log only at uptime % 600s (≈ mỗi 10 heartbeat) để đỡ noise
  if (data.uptime && data.uptime % 600 < 60) {
    console.log(`[Worker] heartbeat ${deviceId} uptime=${data.uptime}s rssi=${data.rssi}`);
  }
};

// ─── CONFIG DATA (legacy — boot snapshot) ──────────────────────────────────────
const handleConfigData = async (data) => {
  const { deviceId, name, caliFactor, offset } = data;
  if (!deviceId) return;

  await deviceService.upsertDevice({
    deviceId,
    name: name || `SmartScale-${deviceId.slice(-6)}`,
    status: 'online',
    caliFactor: parseFloat(caliFactor),
    offset: parseInt(offset),
  });
  console.log(`[Worker] config_data (boot snapshot) ${deviceId}`);
};

module.exports = {
  handleWeight,
  handleConfigAck,
  handleWifiAck,
  handleDeviceLog,
  handleHeartbeat,
  handleConfigData, // legacy
};
