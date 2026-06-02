/*
 * =====================================================================
 * Scale Sensor Module - Header
 * =====================================================================
 * Functions-based HX711 load cell management
 * Handles weight reading and tare operations
 */

#ifndef SCALE_SENSOR_H
#define SCALE_SENSOR_H

#include <Arduino.h>
#include <HX711.h>
#include "constants.h"

// Initialize the scale sensor
bool scale_init();

// Tare the scale (reset to zero)
void scale_tare();

// Get current weight reading
float scale_get_weight();

// Đọc cân với N mẫu, KHÔNG in debug (poll auto-detect: N=1; chốt số: N=WEIGHT_SAMPLES)
float scale_get_weight_n(uint8_t samples);

// Read raw ADC once (no averaging) — for hardware debug
long scale_read_raw();

// Check if HX711 is ready (no blocking) — for fault detection
bool scale_is_ready_check();

// Apply new calibration factor at runtime (gọi khi MQTT update_config caliFactor)
void scale_apply_calibration(float factor);

// Apply offset trim (raw ADC) — cộng lên trên zero của tare; gọi khi update_config / boot
void scale_apply_offset(long offset);

#endif // SCALE_SENSOR_H
