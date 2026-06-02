/*
 * MQTT Client Module (v4 — schema match design)
 *
 * Topic contract:
 *   device --> broker : scale_v1/{deviceId}/data  (5 type: weight | config_ack | wifi_ack | device_log | heartbeat)
 *   broker --> device : scale_v1/{deviceId}/cmd   (actions: weigh | update_config | update_wifi | restart | factory_reset | sync_config_from_db)
 */

#ifndef MQTT_CLIENT_H
#define MQTT_CLIENT_H

#include <Arduino.h>
#include <PubSubClient.h>
#include <WiFi.h>

bool mqtt_init();
bool mqtt_connect();
void mqtt_loop();
bool mqtt_is_connected();

// Publishers (đúng schema v4)
void mqtt_publish_weight(float weight, const char* weightStatus);
// Publish 1 record offline replay (kèm seq + offlineSec thật). Trả về kết quả publish() (QoS0).
bool mqtt_publish_weight_buffered(float weight, const char* weightStatus, uint32_t offlineSec, uint32_t seq);
void mqtt_publish_config_ack(bool success, const char* message);
void mqtt_publish_wifi_ack(bool success, const char* ssid, const char* reason);
void mqtt_publish_device_log(const char* level, const char* code, const char* message);
void mqtt_publish_heartbeat();

// Heartbeat scheduler (gọi mỗi loop, tự throttle 60s)
void mqtt_tick_heartbeat();

// Backward compat aliases (sẽ deprecate)
void mqtt_publish_config_response(bool success, const char* message);
void mqtt_publish_wifi_response(bool success, const char* message, const char* ssid);
void mqtt_publish_config_to_be();

#endif
