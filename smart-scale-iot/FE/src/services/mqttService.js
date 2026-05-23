/**
 * MQTT Service - functional, no OOP.
 *
 * Topic contract:
 *   device --> broker : scale_v1/{deviceId}/data  (FE subscribes scale_v1/# to read all)
 *   broker --> device : scale_v1/{deviceId}/cmd
 *
 * Data packets are dispatched by the "type" field:
 *   - "weight"      real-time weight update
 *   - "config_ack"  reply to update_config command
 *   - "wifi_ack"    reply to update_wifi command
 *   - "config_data" config snapshot (consumed by BE worker, not displayed)
 */

import mqtt from 'mqtt';

const MQTT_CONFIG = {
  broker: import.meta.env.VITE_MQTT_BROKER || 'ws://broker.hivemq.com:8000/mqtt',
  subscribeAll: 'scale_v1/#',
  options: {
    clientId: `scale_fe_${Math.random().toString(16).slice(2, 8)}`,
    clean: true,
    reconnectPeriod: 10000,
    keepalive: 30,
    connectTimeout: 30000
  }
};

let mqttClient = null;
let weightCallback = null;
let configResponseCallback = null;
let activeDeviceId = null; // set qua setActiveDeviceId() sau khi FE biết deviceId từ /api/v1/device

const dataTopicRegex = /^scale_v1\/[^/]+\/data$/;
const cmdTopic = (deviceId) => `scale_v1/${deviceId}/cmd`;

export const setActiveDeviceId = (deviceId) => {
  activeDeviceId = deviceId;
  console.log('[MQTT] Active deviceId set to:', deviceId);
};

export const connectMqtt = () => {
  return new Promise((resolve, reject) => {
    if (mqttClient?.connected) {
      console.log('[MQTT] Already connected');
      resolve(mqttClient);
      return;
    }

    console.log('[MQTT] Connecting to broker:', MQTT_CONFIG.broker);
    mqttClient = mqtt.connect(MQTT_CONFIG.broker, MQTT_CONFIG.options);

    mqttClient.on('connect', () => {
      console.log('[MQTT] Connected successfully');

      mqttClient.subscribe(MQTT_CONFIG.subscribeAll, (err) => {
        if (err) {
          console.error('[MQTT] Subscribe error:', err);
        } else {
          console.log('[MQTT] Subscribed to:', MQTT_CONFIG.subscribeAll);
        }
      });

      resolve(mqttClient);
    });

    mqttClient.on('error', (err) => {
      console.error('[MQTT] Connection error:', err);
      reject(err);
    });

    mqttClient.on('message', handleMessage);
    mqttClient.on('reconnect', () => console.log('[MQTT] Reconnecting...'));
    mqttClient.on('offline', () => console.log('[MQTT] Client offline'));
  });
};

const handleMessage = (topic, payload) => {
  if (!dataTopicRegex.test(topic)) return;

  let data;
  try {
    data = JSON.parse(payload.toString());
  } catch (err) {
    console.error('[MQTT] Parse error:', err);
    return;
  }

  // Backward compat: packet không có "type" mà có "weight" coi là weight
  const type = data.type || (data.weight !== undefined ? 'weight' : null);

  if (type === 'weight') {
    if (weightCallback) weightCallback(data);
  } else if (type === 'config_ack' || type === 'wifi_ack') {
    if (configResponseCallback) configResponseCallback(data);
  }
  // config_data: bỏ qua, BE worker xử lý
};

const publishCmd = (action, extra = {}, qos = 0) => {
  if (!mqttClient?.connected) {
    console.error('[MQTT] Not connected');
    return false;
  }
  if (!activeDeviceId) {
    console.error('[MQTT] No active deviceId — gọi setActiveDeviceId() trước');
    return false;
  }

  const topic = cmdTopic(activeDeviceId);
  const payload = JSON.stringify({ action, ...extra });

  mqttClient.publish(topic, payload, { qos }, (err) => {
    if (err) console.error('[MQTT] Publish error:', err);
    else console.log(`[MQTT] >>> ${topic}:`, payload);
  });

  return true;
};

export const sendWeighCommand = () => publishCmd('weigh', {}, 0);

export const sendConfigUpdate = (config) => publishCmd('update_config', {
  name: config.name,
  caliFactor: parseFloat(config.caliFactor),
  offset: parseInt(config.offset)
}, 1);

export const sendWifiUpdate = (wifi) => publishCmd('update_wifi', {
  ssid: wifi.ssid,
  password: wifi.password
}, 1);

export const onWeightUpdate = (callback) => {
  weightCallback = callback;
  return () => { weightCallback = null; };
};

export const onConfigResponse = (callback) => {
  configResponseCallback = callback;
  return () => { configResponseCallback = null; };
};

export const disconnectMqtt = () => {
  if (mqttClient) {
    mqttClient.end();
    mqttClient = null;
    console.log('[MQTT] Disconnected');
  }
};

export const isConnected = () => mqttClient?.connected || false;
