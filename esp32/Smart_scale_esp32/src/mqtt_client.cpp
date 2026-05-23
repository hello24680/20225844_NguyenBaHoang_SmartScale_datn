/*
 * MQTT Client Module
 *
 * Topic contract:
 *   device --> broker : scale_v1/{deviceId}/data  (weight + config_ack, dispatched by "type")
 *   broker --> device : scale_v1/{deviceId}/cmd   (actions: weigh / update_config / update_wifi)
 */

#include "mqtt_client.h"
#include "device_config.h"
#include "wifi_config.h"
#include <WiFiClient.h>
#include <ArduinoJson.h>

extern void start_weighing();

// MQTT Configuration
const char* MQTT_BROKER = "broker.hivemq.com";
const int MQTT_PORT = 1883;

static WiFiClient wifiClient;
static PubSubClient mqttClient(wifiClient);

// Topic ở mức device — build trong mqtt_init() theo deviceId
static String topicData;   // scale_v1/{deviceId}/data
static String topicCmd;    // scale_v1/{deviceId}/cmd

// MQTT callback
static void mqtt_callback(char* topic, byte* payload, unsigned int length) {
  String message = "";
  for (unsigned int i = 0; i < length; i++) {
    message += (char)payload[i];
  }

  Serial.print("[MQTT] <<< ");
  Serial.print(topic);
  Serial.print(": ");
  Serial.println(message);

  // Handle commands (weigh / update_config / update_wifi)
  if (String(topic) == topicCmd) {
    StaticJsonDocument<300> doc;
    DeserializationError error = deserializeJson(doc, message);

    if (error) {
      Serial.println("[MQTT] JSON parse failed");
      return;
    }

    const char* action = doc["action"];

    if (String(action) == "weigh") {
      Serial.println("[MQTT] Cmd: weigh");
      start_weighing();
    }
    else if (String(action) == "update_config") {
      Serial.println("[MQTT] Cmd: update_config");

      const char* name = doc["name"];
      float caliFactor = doc["caliFactor"];
      long offset = doc["offset"];

      device_update_config(String(name), caliFactor, offset);

      // ACK + config snapshot trên cùng topic data (phân biệt qua field "type")
      mqtt_publish_config_response(true, "Configuration updated successfully");
      delay(100);
      mqtt_publish_config_to_be();
    }
    else if (String(action) == "update_wifi") {
      Serial.println("[MQTT] Cmd: update_wifi");

      const char* ssid = doc["ssid"];
      const char* password = doc["password"];

      bool success = wifi_update_credentials(String(ssid), String(password));

      if (success) {
        Serial.println("[MQTT] Waiting for MQTT reconnection...");
        int reconnect_attempts = 0;
        while (!mqttClient.connected() && reconnect_attempts < 20) {
          mqtt_connect();
          delay(500);
          reconnect_attempts++;
        }

        if (mqttClient.connected()) {
          delay(500);
          mqtt_publish_wifi_response(true, "Connected to WiFi successfully", ssid);
          Serial.println("[MQTT] WiFi response sent!");
        } else {
          Serial.println("[MQTT] Failed to reconnect MQTT after WiFi change");
        }
      } else {
        mqtt_publish_wifi_response(false, "Failed to connect to WiFi", ssid);
      }
    }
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

  Serial.println("[MQTT] Initialized");
  return true;
}

// Connect to MQTT broker
bool mqtt_connect() {
  if (mqttClient.connected()) {
    return true;
  }

  Serial.print("[MQTT] Connecting to ");
  Serial.print(MQTT_BROKER);
  Serial.print(":");
  Serial.println(MQTT_PORT);

  DeviceConfig config = device_get_config();
  String clientId = "scale_" + config.deviceId;

  if (mqttClient.connect(clientId.c_str())) {
    Serial.println("[MQTT] Connected!");

    if (mqttClient.subscribe(topicCmd.c_str())) {
      Serial.print("[MQTT] Subscribed: ");
      Serial.println(topicCmd);
    } else {
      Serial.println("[MQTT] Subscribe failed!");
    }

    return true;
  } else {
    Serial.print("[MQTT] Connection failed, rc=");
    Serial.println(mqttClient.state());
    return false;
  }
}

// Handle MQTT loop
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
  }
}

// Publish weight data (cả FE và BE đều subscribe scale_v1/#, nhận chung 1 packet)
void mqtt_publish_weight(float weight, const char* weightStatus) {
  if (!mqttClient.connected()) {
    Serial.println("[MQTT] Not connected");
    return;
  }

  DeviceConfig config = device_get_config();

  StaticJsonDocument<400> doc;
  doc["type"] = "weight";
  doc["deviceId"] = config.deviceId;
  doc["name"] = config.name;
  doc["status"] = "online";
  doc["weight"] = serialized(String(weight, 3));
  doc["weightStatus"] = weightStatus;
  doc["caliFactor"] = serialized(String(config.caliFactor, 2));
  doc["offset"] = config.offset;

  String payload;
  serializeJson(doc, payload);

  if (mqttClient.publish(topicData.c_str(), payload.c_str())) {
    Serial.print("[MQTT] >>> data (weight): ");
    Serial.println(payload);
  } else {
    Serial.println("[MQTT] data publish failed!");
  }
}

// Check if connected
bool mqtt_is_connected() {
  return mqttClient.connected();
}

// Publish config ACK (success/fail + message) — dùng cùng topic data, type="config_ack"
void mqtt_publish_config_response(bool success, const char* message) {
  if (!mqttClient.connected()) {
    Serial.println("[MQTT] Not connected");
    return;
  }

  StaticJsonDocument<200> doc;
  doc["type"] = "config_ack";
  doc["success"] = success;
  doc["message"] = message;

  String payload;
  serializeJson(doc, payload);

  if (mqttClient.publish(topicData.c_str(), payload.c_str())) {
    Serial.print("[MQTT] >>> data (config_ack): ");
    Serial.println(payload);
  } else {
    Serial.println("[MQTT] config_ack publish failed!");
  }
}

// Publish WiFi update ACK — dùng cùng topic data, type="wifi_ack"
void mqtt_publish_wifi_response(bool success, const char* message, const char* ssid) {
  if (!mqttClient.connected()) {
    Serial.println("[MQTT] Not connected");
    return;
  }

  StaticJsonDocument<200> doc;
  doc["type"] = "wifi_ack";
  doc["success"] = success;
  doc["message"] = message;
  if (success && ssid != nullptr) {
    doc["ssid"] = ssid;
  }

  String payload;
  serializeJson(doc, payload);

  if (mqttClient.publish(topicData.c_str(), payload.c_str())) {
    Serial.print("[MQTT] >>> data (wifi_ack): ");
    Serial.println(payload);
  } else {
    Serial.println("[MQTT] wifi_ack publish failed!");
  }
}

// Publish toàn bộ config snapshot lên data topic (BE worker dùng để sync DB) — type="config_data"
void mqtt_publish_config_to_be() {
  if (!mqttClient.connected()) {
    Serial.println("[MQTT] Not connected");
    return;
  }

  DeviceConfig config = device_get_config();

  StaticJsonDocument<300> doc;
  doc["type"] = "config_data";
  doc["deviceId"] = config.deviceId;
  doc["name"] = config.name;
  doc["caliFactor"] = serialized(String(config.caliFactor, 2));
  doc["offset"] = config.offset;

  String payload;
  serializeJson(doc, payload);

  if (mqttClient.publish(topicData.c_str(), payload.c_str())) {
    Serial.print("[MQTT] >>> data (config_data): ");
    Serial.println(payload);
  } else {
    Serial.println("[MQTT] config_data publish failed!");
  }
}
