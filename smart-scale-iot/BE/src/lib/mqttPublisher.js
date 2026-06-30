// MQTT publisher phía Express — publish-only cmd cho ESP32 (subscribe do worker);
// best-effort: broker không reachable → publishCmd() trả false cho caller xử lý.

const mqtt = require('mqtt');
const { MQTT } = require('../config/constants');

let client = null;
let connected = false;

const init = () => {
  const broker = process.env.MQTT_BROKER || 'broker.hivemq.com';
  const port = process.env.MQTT_PORT || 1883;
  const url = `mqtt://${broker}:${port}`;

  const options = {
    clientId: `express_${Math.random().toString(16).slice(2, 10)}`,
    clean: true,
    reconnectPeriod: 5000,
  };
  if (process.env.MQTT_USERNAME) options.username = process.env.MQTT_USERNAME;
  if (process.env.MQTT_PASSWORD) options.password = process.env.MQTT_PASSWORD;

  console.log(`[mqttPublisher] Connecting to ${url}...`);
  client = mqtt.connect(url, options);

  client.on('connect', () => {
    connected = true;
    console.log('[mqttPublisher] Connected');
  });
  client.on('error', (err) => console.error('[mqttPublisher] Error:', err.message));
  client.on('reconnect', () => console.log('[mqttPublisher] Reconnecting...'));
  client.on('offline', () => { connected = false; console.log('[mqttPublisher] Offline'); });
};

const publishCmd = (deviceId, payload) => {
  if (!client || !connected) {
    console.warn(`[mqttPublisher] Not connected, dropping cmd for ${deviceId}:`, payload.action);
    return false;
  }
  const topic = MQTT.cmdTopic(deviceId);
  client.publish(topic, JSON.stringify(payload), { qos: 1 }, (err) => {
    if (err) console.error(`[mqttPublisher] Publish failed ${topic}:`, err.message);
  });
  return true;
};

const isConnected = () => connected;

const shutdown = () => {
  if (client) client.end();
};

module.exports = { init, publishCmd, isConnected, shutdown };
