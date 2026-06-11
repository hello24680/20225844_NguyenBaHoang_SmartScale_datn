// Scale Sensor Module - Implementation

#include "scale_sensor.h"

// Global HX711 object
static HX711 scale;
static bool initialized = false;

// Offset trim (raw ADC) cong THEM len zero cua tare: HX711 offset thuc = s_tare_base + s_offset_trim
static long s_offset_trim = 0;   // gia tri offset tu Device Settings
static long s_tare_base   = 0;   // raw zero lan tare gan nhat

bool scale_init() {
  Serial.println("\n[Scale] Initializing HX711...");
  Serial.printf("[Scale] DOUT=GPIO%d, SCK=GPIO%d, PWR=GPIO%d\n",
                HX711_DOUT_PIN, HX711_SCK_PIN, HX711_PWR_PIN);

  // PCB v2: chân PW của HX711 nối qua GPIO — phải set HIGH nếu không HX711 mất nguồn (raw luôn = 0)
  pinMode(HX711_PWR_PIN, OUTPUT);
  digitalWrite(HX711_PWR_PIN, HIGH);
  delay(200); // chờ HX711 boot sau khi cấp nguồn

  // Initialize HX711
  scale.begin(HX711_DOUT_PIN, HX711_SCK_PIN);

  // Wait for HX711 to stabilize after power-on
  Serial.println("[Scale] Waiting for HX711 to stabilize...");
  delay(2000);

  // Diagnostic: healthy HX711 idles DOUT HIGH, pulses LOW ~10 Hz; always LOW => wiring/power issue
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

float scale_get_weight_n(uint8_t samples) {
  if (!initialized) return 0.0f;
  if (samples < 1) samples = 1;
  // DOUT chua ready lai ~100ms sau moi lan doc -> doi toi 1s truoc khi doc, qua 1s moi coi la mat (tra 0)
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

// Apply calibration factor runtime (không cần reboot) — gọi sau device_update_config()
void scale_apply_calibration(float factor) {
  if (!initialized) {
    Serial.println("[Scale] apply_calibration skipped: not initialized");
    return;
  }
  scale.set_scale(factor);
  Serial.print("[Scale] Calibration factor applied: ");
  Serial.println(factor);
}

// Apply offset trim từ config — dịch offset hiện tại theo trim mới, không cần tare lại
void scale_apply_offset(long offset) {
  s_offset_trim = offset;
  if (!initialized) return;
  scale.set_offset(s_tare_base + s_offset_trim);
  Serial.print("[Scale] Offset trim applied: ");
  Serial.println(offset);
}
