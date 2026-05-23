/**
 * Hằng số dùng chung cho Backend.
 * Gom các giá trị hay bị hardcode rải rác về 1 nơi.
 */

// Calibration factor mặc định của loadcell HX711 (khớp default trong schema.prisma)
const DEFAULT_CALI_FACTOR = -20498.12;

// Thiết bị coi là "online" nếu lastSeen nằm trong khoảng này (5 phút)
const DEVICE_OFFLINE_THRESHOLD_MS = 5 * 60 * 1000;

// REST prefix
const API_PREFIX = '/api/v1';

// MQTT topic naming convention: scale_v1/{deviceId}/{data|cmd}
const MQTT = {
  dataSub: 'scale_v1/+/data',                            // BE worker subscribe
  dataTopicRegex: /^scale_v1\/[^/]+\/data$/,             // match data topic
  cmdTopic: (deviceId) => `scale_v1/${deviceId}/cmd`,    // BE publish lệnh
};

module.exports = {
  DEFAULT_CALI_FACTOR,
  DEVICE_OFFLINE_THRESHOLD_MS,
  API_PREFIX,
  MQTT,
};
