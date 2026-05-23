/*
 * MQTT Client Module
 *
 * Topic contract:
 *   device --> broker : scale_v1/{deviceId}/data  (weight + config_ack, dispatched by "type")
 *   broker --> device : scale_v1/{deviceId}/cmd
 */

#ifndef MQTT_CLIENT_H
#define MQTT_CLIENT_H

#include <Arduino.h>
#include <PubSubClient.h>
#include <WiFi.h>

bool mqtt_init();
bool mqtt_connect();
void mqtt_loop();
void mqtt_publish_weight(float weight, const char* weightStatus);
void mqtt_publish_config_response(bool success, const char* message);
void mqtt_publish_wifi_response(bool success, const char* message, const char* ssid);
void mqtt_publish_config_to_be();
bool mqtt_is_connected();

#endif
