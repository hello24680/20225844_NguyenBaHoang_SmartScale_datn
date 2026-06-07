/*
 * MQTT Client Module (v4 — schema match design)
 *
 * Topic contract:
 *   device --> broker : scale_v1/{deviceId}/data  (5 type: weight | config_ack | wifi_ack | device_log | heartbeat)
 *   broker --> device : scale_v1/{deviceId}/cmd
 *
 * v4 changes:
 *   - LWT set khi connect (broker auto publish device_log E_DISCONNECT khi mất kết nối)
 *   - Weight packet bỏ name/caliFactor/offset (DB-authoritative, không cần ESP32 gửi)
 *   - Thêm device_log + heartbeat publishers
 *   - WiFi rollback support: wifi_ack có reason + revertedTo
 *   - Heartbeat scheduler 60s
 */

#include "mqtt_client.h"
#include "device_config.h"
#include "wifi_config.h"
#include "scale_sensor.h"
#include <WiFiClient.h>
#include <ArduinoJson.h>

extern void start_weighing();

// MQTT_BROKER + MQTT_PORT đã định nghĩa #define trong constants.h (transitively qua scale_sensor.h)

// Heartbeat interval (60s)
static const unsigned long HEARTBEAT_INTERVAL_MS = 60000;

static WiFiClient wifiClient;
static PubSubClient mqttClient(wifiClient);

// Topic ở mức device — build trong mqtt_init() theo deviceId
static String topicData;   // scale_v1/{deviceId}/data
static String topicCmd;    // scale_v1/{deviceId}/cmd

// Heartbeat throttle
static unsigned long lastHeartbeat = 0;

// LWT payload — broker auto publish khi ESP32 mất kết nối bất ngờ
static String buildLwtPayload() {
  DeviceConfig config = device_get_config();
  StaticJsonDocument<200> doc;
  doc["type"] = "device_log";
  doc["deviceId"] = config.deviceId;
  doc["level"] = "warn";
  doc["code"] = "E_DISCONNECT";
  doc["message"] = "Unexpected disconnect";
  String out;
  serializeJson(doc, out);
  return out;
}

// MQTT callback — dispatch theo action
static void mqtt_callback(char* topic, byte* payload, unsigned int length) {
  String message = "";
  for (unsigned int i = 0; i < length; i++) {
    message += (char)payload[i];
  }

  Serial.print("[MQTT] <<< ");
  Serial.print(topic);
  Serial.print(": ");
  Serial.println(message);

  if (String(topic) != topicCmd) return;

  StaticJsonDocument<400> doc;
  DeserializationError err = deserializeJson(doc, message);
  if (err) {
    Serial.println("[MQTT] JSON parse failed");
    return;
  }

  const char* action = doc["action"];
  if (!action) {
    Serial.println("[MQTT] cmd missing 'action'");
    return;
  }

  // ─── weigh ───
  if (String(action) == "weigh") {
    Serial.println("[MQTT] Cmd: weigh");
    start_weighing();
  }
  // ─── update_config ───
  else if (String(action) == "update_config") {
    Serial.println("[MQTT] Cmd: update_config");

    String newName = doc["name"].isNull() ? "" : String((const char*)doc["name"]);
    float caliFactor = doc["caliFactor"] | 0.0f;
    long offset = doc["offset"] | 0L;

    // Pass current name nếu cmd không gửi (tránh ghi đè rỗng)
    DeviceConfig current = device_get_config();
    if (newName.length() == 0) newName = current.name;

    device_update_config(newName, caliFactor, offset);

    // ACK
    mqtt_publish_config_ack(true, "Config updated");
  }
  // ─── update_wifi (với rollback) ───
  else if (String(action) == "update_wifi") {
    Serial.println("[MQTT] Cmd: update_wifi");

    const char* ssid = doc["ssid"];
    const char* password = doc["password"];

    if (!ssid || !password) {
      mqtt_publish_wifi_ack(false, "", "missing_ssid_or_password");
      return;
    }

    // Backup SSID hiện tại
    String oldSsid = WiFi.SSID();

    bool ok = wifi_update_credentials(String(ssid), String(password));

    // Reconnect MQTT (đứt khi WiFi disconnect)
    if (ok) {
      Serial.println("[MQTT] WiFi OK, reconnecting MQTT...");
      int retries = 0;
      while (!mqttClient.connected() && retries < 20) {
        mqtt_connect();
        delay(500);
        retries++;
      }
      if (mqttClient.connected()) {
        delay(300);
        mqtt_publish_wifi_ack(true, ssid, nullptr);
      } else {
        Serial.println("[MQTT] WiFi OK but MQTT reconnect failed");
      }
    } else {
      // WiFi mới fail → wifi_update_credentials đã rollback nội bộ (kết nối lại WiFi cũ)
      Serial.println("[MQTT] WiFi failed, rolled back. Reconnecting MQTT...");
      int retries = 0;
      while (!mqttClient.connected() && retries < 20) {
        mqtt_connect();
        delay(500);
        retries++;
      }
      if (mqttClient.connected()) {
        delay(300);
        mqtt_publish_wifi_ack(false, oldSsid.c_str(), "new_ssid_failed");
      }
    }
  }
  // ─── restart ───
  else if (String(action) == "restart") {
    Serial.println("[MQTT] Cmd: restart");
    mqtt_publish_device_log("info", "RESTART", "Restart requested by admin");
    delay(500);
    ESP.restart();
  }
  // ─── factory_reset ───
  else if (String(action) == "factory_reset") {
    Serial.println("[MQTT] Cmd: factory_reset");
    mqtt_publish_device_log("warn", "FACTORY_RESET", "Factory reset requested by admin");
    delay(500);
    // device_factory_reset() — nếu có, hoặc clear NVS thủ công
    // Hiện không implement đầy đủ, chỉ log
  }
  // ─── sync_config_from_db ───
  else if (String(action) == "sync_config_from_db") {
    Serial.println("[MQTT] Cmd: sync_config_from_db");
    // BE đã gửi config kèm cmd này, hoặc ESP32 chủ động pull
    // Trong design v4, admin update đã trigger publish nên không cần sync riêng
    mqtt_publish_config_ack(true, "Sync from DB acknowledged");
  }
  else {
    Serial.print("[MQTT] Unknown action: ");
    Serial.println(action);
  }
}

// Initialize MQTT
bool mqtt_init() {
  Serial.println("\n[MQTT] Init...");

  DeviceConfig config = device_get_config();
  Serial.print("[MQTT] Device ID: ");
  Serial.println(config.deviceId);

  topicData = "scale_v1/" + config.deviceId + "/data";
  topicCmd  = "scale_v1/" + config.deviceId + "/cmd";

  Serial.print("[MQTT] Data topic: ");
  Serial.println(topicData);
  Serial.print("[MQTT] Cmd  topic: ");
  Serial.println(topicCmd);

  mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
  mqttClient.setCallback(mqtt_callback);
  mqttClient.setBufferSize(512);  // default 256 hơi nhỏ cho cmd JSON

  Serial.println("[MQTT] Initialized");
  return true;
}

// Connect to MQTT broker (with LWT)
bool mqtt_connect() {
  if (mqttClient.connected()) return true;

  Serial.print("[MQTT] Connecting to ");
  Serial.print(MQTT_BROKER);
  Serial.print(":");
  Serial.println(MQTT_PORT);

  DeviceConfig config = device_get_config();
  String clientId = "scale_" + config.deviceId;
  String lwt = buildLwtPayload();

  // PubSubClient.connect(clientId, user, pass, willTopic, willQoS, willRetain, willMessage)
  if (mqttClient.connect(
        clientId.c_str(),
        MQTT_USERNAME, MQTT_PASSWORD,
        topicData.c_str(), 1, false,
        lwt.c_str()
      )) {
    Serial.println("[MQTT] Connected (with LWT set)");

    if (mqttClient.subscribe(topicCmd.c_str())) {
      Serial.print("[MQTT] Subscribed: ");
      Serial.println(topicCmd);
    } else {
      Serial.println("[MQTT] Subscribe failed!");
    }

    // Publish 1 heartbeat ngay khi connect lại (báo "online")
    mqtt_publish_heartbeat();
    lastHeartbeat = millis();

    return true;
  } else {
    Serial.print("[MQTT] Connection failed, rc=");
    Serial.println(mqttClient.state());
    return false;
  }
}

// Handle MQTT loop + heartbeat scheduler
void mqtt_loop() {
  if (!mqttClient.connected()) {
    static unsigned long lastReconnect = 0;
    unsigned long now = millis();

    if (now - lastReconnect > 5000) {
      lastReconnect = now;
      Serial.println("[MQTT] Reconnecting...");
      mqtt_connect();
    }
  } else {
    mqttClient.loop();
    mqtt_tick_heartbeat();
  }
}

// Tick heartbeat — gọi nội bộ trong mqtt_loop, hoặc từ main.cpp loop
void mqtt_tick_heartbeat() {
  if (!mqttClient.connected()) return;
  unsigned long now = millis();
  if (now - lastHeartbeat >= HEARTBEAT_INTERVAL_MS) {
    mqtt_publish_heartbeat();
    lastHeartbeat = now;
  }
}

bool mqtt_is_connected() { return mqttClient.connected(); }

// ─── Publishers (schema v4) ───────────────────────────────────────────────────

void mqtt_publish_weight(float weight, const char* weightStatus) {
  if (!mqttClient.connected()) {
    Serial.println("[MQTT] weight: not connected");
    return;
  }

  DeviceConfig config = device_get_config();

  // Schema v4: chỉ type/deviceId/weight/weightStatus + offlineSec (BE source-of-truth cho name/cali/offset)
  StaticJsonDocument<256> doc;
  doc["type"] = "weight";
  doc["deviceId"] = config.deviceId;
  doc["weight"] = serialized(String(weight, 3));
  doc["weightStatus"] = weightStatus;
  doc["offlineSec"] = 0;  // Phase 8 (LittleFS) sẽ điền giá trị thật nếu replay

  String payload;
  serializeJson(doc, payload);

  if (mqttClient.publish(topicData.c_str(), payload.c_str())) {
    Serial.print("[MQTT] >>> weight: ");
    Serial.println(payload);
  } else {
    Serial.println("[MQTT] weight publish failed");
  }
}

bool mqtt_publish_weight_buffered(float weight, const char* weightStatus, uint32_t offlineSec, uint32_t seq) {
  if (!mqttClient.connected()) return false;

  DeviceConfig config = device_get_config();
  StaticJsonDocument<256> doc;
  doc["type"] = "weight";
  doc["deviceId"] = config.deviceId;
  doc["weight"] = serialized(String(weight, 3));
  doc["weightStatus"] = weightStatus;
  doc["offlineSec"] = offlineSec;   // thật (server backdate timestamp)
  doc["seq"] = seq;                 // BE dedup theo (deviceId, seq)

  String payload;
  serializeJson(doc, payload);

  bool ok = mqttClient.publish(topicData.c_str(), payload.c_str());  // PubSubClient = QoS0
  if (ok) { Serial.print("[MQTT] >>> weight(replay): "); Serial.println(payload); }
  else    { Serial.println("[MQTT] weight(replay) publish failed"); }
  return ok;
}

void mqtt_publish_config_ack(bool success, const char* message) {
  if (!mqttClient.connected()) return;

  DeviceConfig config = device_get_config();
  StaticJsonDocument<256> doc;
  doc["type"] = "config_ack";
  doc["deviceId"] = config.deviceId;
  doc["success"] = success;
  doc["message"] = message ? message : "";
  doc["appliedAt"] = (uint32_t)(millis() / 1000);

  String payload;
  serializeJson(doc, payload);
  mqttClient.publish(topicData.c_str(), payload.c_str());
  Serial.print("[MQTT] >>> config_ack: ");
  Serial.println(payload);
}

void mqtt_publish_wifi_ack(bool success, const char* ssid, const char* reason) {
  if (!mqttClient.connected()) return;

  DeviceConfig config = device_get_config();
  StaticJsonDocument<256> doc;
  doc["type"] = "wifi_ack";
  doc["deviceId"] = config.deviceId;
  doc["success"] = success;

  if (success) {
    doc["ssid"] = ssid ? ssid : "";
  } else {
    doc["reason"] = reason ? reason : "unknown";
    doc["revertedTo"] = ssid ? ssid : ""; // ssid arg ở đây = oldSsid khi success=false
  }

  String payload;
  serializeJson(doc, payload);
  mqttClient.publish(topicData.c_str(), payload.c_str());
  Serial.print("[MQTT] >>> wifi_ack: ");
  Serial.println(payload);
}

void mqtt_publish_device_log(const char* level, const char* code, const char* message) {
  if (!mqttClient.connected()) return;

  DeviceConfig config = device_get_config();
  StaticJsonDocument<384> doc;
  doc["type"] = "device_log";
  doc["deviceId"] = config.deviceId;
  doc["level"] = level ? level : "info";
  if (code) doc["code"] = code;
  doc["message"] = message ? message : "";

  String payload;
  serializeJson(doc, payload);
  mqttClient.publish(topicData.c_str(), payload.c_str());
  Serial.print("[MQTT] >>> device_log: ");
  Serial.println(payload);
}

void mqtt_publish_heartbeat() {
  if (!mqttClient.connected()) return;

  DeviceConfig config = device_get_config();
  StaticJsonDocument<200> doc;
  doc["type"] = "heartbeat";
  doc["deviceId"] = config.deviceId;
  doc["uptime"] = (uint32_t)(millis() / 1000);
  doc["rssi"] = WiFi.RSSI();
  doc["freeHeap"] = ESP.getFreeHeap();

  String payload;
  serializeJson(doc, payload);
  mqttClient.publish(topicData.c_str(), payload.c_str());
  // Verbose log throttled (đã in [MQTT] connect log ban đầu)
}

// ─── Backward-compat aliases (giữ để code cũ còn link) ────────────────────────

void mqtt_publish_config_response(bool success, const char* message) {
  mqtt_publish_config_ack(success, message);
}

void mqtt_publish_wifi_response(bool success, const char* message, const char* ssid) {
  // Diff signature: gọi mqtt_publish_wifi_ack với arg mapping
  if (success) {
    mqtt_publish_wifi_ack(true, ssid, nullptr);
  } else {
    mqtt_publish_wifi_ack(false, ssid, message);
  }
}

void mqtt_publish_config_to_be() {
  // Deprecated: BE-authoritative, không cần ESP32 push config snapshot.
  // Giữ stub để link không vỡ; sẽ dọn sau khi caller đã chuyển sang config_ack.
  Serial.println("[MQTT] config_to_be: deprecated, skipping");
}
