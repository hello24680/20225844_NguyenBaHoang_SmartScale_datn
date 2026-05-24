/**
 * MQTT Worker — Message handlers.
 * Tái dùng deviceService + weightDataService để KHÔNG viết lại Prisma call.
 *
 * Phân biệt loại message qua field "type":
 *   - "weight"      → upsert device + lưu weight_record (userId = null = guest)
 *   - "config_data" → upsert device snapshot config từ ESP32
 *   - "config_ack"  → chỉ log, FE tự nghe trực tiếp
 *   - "wifi_ack"    → chỉ log
 */

const { deviceService, weightDataService } = require('../services');
const { DEFAULT_CALI_FACTOR } = require('../config/constants');

const handleWeight = async (data) => {
  const { deviceId, name, status, weight, weightStatus, caliFactor, offset } = data;

  if (!deviceId || weight === undefined) {
    console.error('[Worker] Missing deviceId or weight');
    return;
  }

  await deviceService.upsertDevice({
    deviceId,
    name: name || `SmartScale-${deviceId.slice(-6)}`,
    status: status || 'online',
    caliFactor: parseFloat(caliFactor) || DEFAULT_CALI_FACTOR,
    offset: parseInt(offset) || 0
  });

  // TODO(claim): tra ticket còn hạn cho deviceId → set userId thật khi cơ chế claim sẵn sàng.
  await weightDataService.createWeight({
    deviceId,
    weight: parseFloat(weight),
    status: weightStatus || 'stable',
    userId: null
  });

  console.log(`[Worker] Weight saved: ${weight}kg from ${deviceId}`);
};

const handleConfigData = async (data) => {
  const { deviceId, name, caliFactor, offset } = data;

  if (!deviceId) {
    console.error('[Worker] Missing deviceId in config_data');
    return;
  }

  await deviceService.upsertDevice({
    deviceId,
    name: name || `SmartScale-${deviceId.slice(-6)}`,
    status: 'online',
    caliFactor: parseFloat(caliFactor),
    offset: parseInt(offset)
  });

  console.log(`[Worker] Device config synced: ${deviceId}`);
};

module.exports = { handleWeight, handleConfigData };
