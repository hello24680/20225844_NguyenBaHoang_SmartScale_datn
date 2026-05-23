/**
 * MQTT Message Handlers
 * Single data topic: scale_v1/{deviceId}/data
 * Phân biệt loại message qua field "type":
 *   - "weight"      → lưu vào weight_data
 *   - "config_data" → cập nhật bảng devices (snapshot config từ ESP32)
 *   - "config_ack"  → ACK của lệnh update_config (chỉ log, FE đã nghe trực tiếp)
 *   - "wifi_ack"    → ACK của lệnh update_wifi (chỉ log)
 */

const { weightDataService, deviceService } = require('../services');
const { DEFAULT_CALI_FACTOR, MQTT } = require('../config/constants');

const handleWeightMessage = async (data) => {
  const { deviceId, name, status, weight, weightStatus, caliFactor, offset } = data;

  if (!deviceId || weight === undefined) {
    console.error('[MQTT Handler] Missing deviceId or weight');
    return;
  }

  await deviceService.upsertDevice({
    deviceId,
    name: name || `SmartScale-${deviceId.substring(6)}`,
    status: status || 'online',
    caliFactor: parseFloat(caliFactor) || DEFAULT_CALI_FACTOR,
    offset: parseInt(offset) || 0
  });

  await weightDataService.createWeight({
    deviceId,
    weight: parseFloat(weight),
    status: weightStatus || 'stable'
  });

  console.log(`[MQTT Handler] Weight saved: ${weight}kg from ${name}`);
};

const handleConfigDataMessage = async (data) => {
  const { deviceId, name, caliFactor, offset } = data;

  if (!deviceId) {
    console.error('[MQTT Handler] Missing deviceId in config_data');
    return;
  }

  await deviceService.upsertDevice({
    deviceId,
    name: name || `SmartScale-${deviceId.substring(6)}`,
    status: 'online',
    caliFactor: parseFloat(caliFactor),
    offset: parseInt(offset)
  });

  console.log(`[MQTT Handler] Device config synced: ${name}`);
};

const setupMQTTHandlers = (mqttClient) => {
  mqttClient.on('message', async (topic, message) => {
    console.log(`[MQTT] <<< ${topic}`);

    if (!MQTT.dataTopicRegex.test(topic)) return;

    let data;
    try {
      data = JSON.parse(message.toString());
    } catch (err) {
      console.error('[MQTT Handler] JSON parse error:', err.message);
      return;
    }

    try {
      switch (data.type) {
        case 'weight':
          await handleWeightMessage(data);
          break;
        case 'config_data':
          await handleConfigDataMessage(data);
          break;
        case 'config_ack':
        case 'wifi_ack':
          // ACK chỉ để FE nghe; BE log để debug
          console.log(`[MQTT Handler] ACK ${data.type}:`, data.message || '');
          break;
        default:
          // Tạm thời chấp nhận packet không có "type" coi như weight (backward compat)
          if (data.weight !== undefined) {
            await handleWeightMessage(data);
          } else {
            console.warn('[MQTT Handler] Unknown message type:', data.type);
          }
      }
    } catch (err) {
      console.error('[MQTT Handler] Error:', err.message);
    }
  });

  console.log('[MQTT Handlers] Setup complete');
};

module.exports = {
  setupMQTTHandlers
};
