/*
 * =====================================================================
 * Scale Sensor Module - Implementation
 * =====================================================================
 */

#include "scale_sensor.h"

// Global HX711 object
static HX711 scale;
static bool initialized = false;

// Offset "trim" tu config: cong THEM len tren zero cua tare (ton tai qua moi lan tare).
// HX711 offset thuc = base_tare + s_offset_trim. (Don vi: raw ADC.)
static long s_offset_trim = 0;   // gia tri offset tu Device Settings
static long s_tare_base   = 0;   // raw zero lan tare gan nhat

/**
 * Initialize the scale sensor
 */
bool scale_init() {
  Serial.println("\n[Scale] Initializing HX711...");
  Serial.printf("[Scale] DOUT=GPIO%d, SCK=GPIO%d, PWR=GPIO%d\n",
                HX711_DOUT_PIN, HX711_SCK_PIN, HX711_PWR_PIN);

  // PCB v2: chân PW của HX711 nối qua GPIO, KHÔNG phải VCC trực tiếp.
  // Phải set HIGH nếu không HX711 sẽ không có nguồn → raw luôn = 0.
  pinMode(HX711_PWR_PIN, OUTPUT);
  digitalWrite(HX711_PWR_PIN, HIGH);
  delay(200); // chờ HX711 boot sau khi cấp nguồn

  // Initialize HX711
  scale.begin(HX711_DOUT_PIN, HX711_SCK_PIN);

  // Wait for HX711 to stabilize after power-on
  Serial.println("[Scale] Waiting for HX711 to stabilize...");
  delay(2000);

  // Diagnostic: read DOUT line level. If always LOW => probably wiring/power issue.
  // Healthy HX711: DOUT idles HIGH (not ready) and pulses LOW (data ready) ~10 Hz.
  int high_count = 0;
  for (int i = 0; i < 200; i++) {
    if (digitalRead(HX711_DOUT_PIN) == HIGH) high_count++;
    delay(2);
  }
  Serial.printf("[Scale Debug] DOUT was HIGH in %d/200 samples\n", high_count);
  if (high_count == 0) {
    Serial.println("[Scale] WARN: DOUT stuck LOW — check wiring/power/load cell!");
  }

  // Check if scale is ready
  if (!scale.is_ready()) {
    Serial.println("[Scale] ERROR: HX711 not ready!");
    return false;
  }

  // Set calibration factor
  scale.set_scale(CALIBRATION_FACTOR);
  Serial.print("[Scale] Calibration factor: ");
  Serial.println(CALIBRATION_FACTOR);

  Serial.println("[Scale] Initialization complete\n");
  initialized = true;
  return true;
}

/**
 * Tare the scale (reset to zero)
 */
void scale_tare() {
  if (!initialized) {
    Serial.println("[Scale] ERROR: Scale not initialized!");
    return;
  }

  Serial.println("[Scale] Taring scale...");
  // Tare thu cong = doc raw zero roi cong trim offset (giu trim qua moi lan re-zero)
  s_tare_base = scale.read_average(10);
  scale.set_offset(s_tare_base + s_offset_trim);
  delay(500);
  Serial.printf("[Scale] Tare complete (base=%ld + trim=%ld)\n", s_tare_base, s_offset_trim);
}

/**
 * Get current weight reading
 */
float scale_get_weight() {
  if (!initialized) {
    Serial.println("[Scale] ERROR: Scale not initialized!");
    return 0.0f;
  }

  if (!scale.is_ready()) {
    Serial.println("[Scale] WARNING: Scale not ready");
    return 0.0f;
  }

  // Get raw value for debugging
  long raw_value = scale.read_average(WEIGHT_SAMPLES);
  Serial.print("[Scale Debug] Raw value: ");
  Serial.println(raw_value);

  // Get weight with averaging
  float weight = scale.get_units(WEIGHT_SAMPLES);
  Serial.print("[Scale Debug] Converted weight: ");
  Serial.print(weight, 4);
  Serial.println(" kg");

  return weight;
}

float scale_get_weight_n(uint8_t samples) {
  if (!initialized) return 0.0f;
  if (samples < 1) samples = 1;
  // KHONG dung "!is_ready() -> return 0" truc tiep: sau khi vua doc 1 mau live,
  // DOUT chua ready lai ngay (~100ms) -> chot se tra 0.0 sai (bug 01/06).
  // Doi toi 1s cho HX711 san sang roi moi doc; that su mat ket noi -> tra 0.
  uint32_t t0 = millis();
  while (!scale.is_ready()) {
    if (millis() - t0 > 1000) return 0.0f;
    delay(1);
  }
  return scale.get_units(samples);   // get_units đã trừ offset (tare)
}

long scale_read_raw() {
  if (!initialized || !scale.is_ready()) return 0;
  return scale.read();
}

bool scale_is_ready_check() {
  if (!initialized) return false;
  return scale.is_ready();
}

/**
 * Apply new calibration factor runtime (without reboot).
 * Gọi sau khi device_update_config() lưu caliFactor mới vào NVS.
 */
void scale_apply_calibration(float factor) {
  if (!initialized) {
    Serial.println("[Scale] apply_calibration skipped: not initialized");
    return;
  }
  scale.set_scale(factor);
  Serial.print("[Scale] Calibration factor applied: ");
  Serial.println(factor);
}

/**
 * Apply offset trim từ config (Device Settings) — cộng lên trên zero của tare.
 * Dịch offset hiện tại theo phần chênh trim, không cần tare lại.
 */
void scale_apply_offset(long offset) {
  s_offset_trim = offset;
  if (!initialized) return;
  scale.set_offset(s_tare_base + s_offset_trim);
  Serial.print("[Scale] Offset trim applied: ");
  Serial.println(offset);
}
