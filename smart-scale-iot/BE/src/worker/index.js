/**
 * MQTT Worker — entry point.
 * Tiến trình độc lập với Express:
 *   - Connect MQTT broker
 *   - Subscribe scale_v1/+/data
 *   - Dispatch theo data.type → handlers.js
 *
 * Chạy: npm run worker (production) hoặc npm run dev:worker (nodemon)
 */

require('dotenv').config();
const mqtt = require('mqtt');
const prisma = require('../config/prisma.client');
const { MQTT } = require('../config/constants');
const {
  handleWeight,
  handleConfigAck,
  handleWifiAck,
  handleDeviceLog,
  handleHeartbeat,
  handleConfigData,
} = require('./handlers');

const broker = process.env.MQTT_BROKER || 'broker.hivemq.com';
const port = process.env.MQTT_PORT || 1883;

const options = {
  clientId: `worker_${Math.random().toString(16).slice(2, 10)}`,
  clean: true,
  reconnectPeriod: 1000,
};
if (process.env.MQTT_USERNAME) options.username = process.env.MQTT_USERNAME;
if (process.env.MQTT_PASSWORD) options.password = process.env.MQTT_PASSWORD;

console.log(`[Worker] Connecting to ${broker}:${port}...`);
const client = mqtt.connect(`mqtt://${broker}:${port}`, options);

client.on('connect', () => {
  console.log('[Worker] Connected to broker');
  client.subscribe(MQTT.dataSub, (err) => {
    if (err) console.error('[Worker] Subscribe error:', err);
    else console.log(`[Worker] Subscribed: ${MQTT.dataSub}`);
  });
});

client.on('message', async (topic, message) => {
  if (!MQTT.dataTopicRegex.test(topic)) return;

  let data;
  try {
    data = JSON.parse(message.toString());
  } catch (err) {
    console.error('[Worker] JSON parse error:', err.message);
    return;
  }

  try {
    switch (data.type) {
      case 'weight':       return await handleWeight(data);
      case 'config_ack':   return await handleConfigAck(data);
      case 'wifi_ack':     return await handleWifiAck(data);
      case 'device_log':   return await handleDeviceLog(data);
      case 'heartbeat':    return await handleHeartbeat(data);
      case 'config_data':  return await handleConfigData(data); // legacy boot snapshot
      default:
        // Backward compat: packet không có "type" mà có "weight" → coi như weight
        if (data.weight !== undefined) return await handleWeight(data);
        console.warn('[Worker] Unknown type:', data.type);
    }
  } catch (err) {
    console.error('[Worker] Handler error:', err.message);
  }
});

client.on('error', (e) => console.error('[Worker] MQTT error:', e.message));
client.on('reconnect', () => console.log('[Worker] Reconnecting...'));
client.on('offline', () => console.log('[Worker] Offline'));

const shutdown = async (signal) => {
  console.log(`[Worker] ${signal} — shutting down...`);
  client.end();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
