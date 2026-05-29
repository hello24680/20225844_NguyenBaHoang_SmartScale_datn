/*
 * =====================================================================
 * ESP32 Smart Scale - Main Application (Simplified)
 * =====================================================================
 * Features:
 * - HX711 Load Cell for weight measurement
 * - OLED Display 128x64 SH1106 1.3" (driven by U8g2, multi-page system)
 * - State-machine weighing: confirm -> tare countdown -> weigh -> display
 *
 * Process:
 * 1. User confirms via Serial ('w' or Enter) or BT3 (future)
 * 2. System shows 5-second countdown to clear scale
 * 3. After countdown, system tares (sets zero)
 * 4. User places item on scale, system reads stable weight
 * 5. Weight displays on OLED (COMPLETE page) + Serial + MQTT publish
 */

#include <Arduino.h>
#include "constants.h"
#include "scale_sensor.h"
#include "oled_display.h"
#include "oled_screens.h"
#include "buttons.h"
#include "device_config.h"

// Set to 0 to disable WiFi / MQTT / web server (hardware bring-up mode)
// Set to 1 for full system (network + cloud + web UI)
#define ENABLE_NETWORK 1

#if ENABLE_NETWORK
  #include "wifi_config.h"
  #include "mqtt_client.h"
  #include <WiFi.h>
#endif

// =====================================================================
// STATE MACHINE FOR NON-BLOCKING WEIGHING
// =====================================================================
enum WeighState {
  W_IDLE,               // Waiting for user to start (renamed to avoid clash with OLED_IDLE)
  W_TARE_COUNTDOWN,
  W_TARING,
  W_WEIGH_COUNTDOWN,
  W_WEIGHING,
  W_COMPLETE
};

// Global state
WeighState current_state = W_IDLE;
unsigned long state_start_time = 0;
int countdown_value = 0;
float last_weight = 0.0f;
bool weighing_in_progress = false;
bool raw_debug_active = false;

// HX711 fault counter (incremented when not_ready, only checked in IDLE)
static uint8_t hx711_fault_count = 0;
static uint32_t last_fault_check = 0;

// Device ID thuc tu device_config (MAC-based) — set 1 lan trong setup()
static String g_device_id;

// =====================================================================
// FUNCTION DECLARATIONS
// =====================================================================
void process_state_machine();
void start_weighing();
void handle_serial_input();
void update_oled_context_live();
void check_hx711_fault();
void handle_bt3_nav();

// =====================================================================
// SETUP
// =====================================================================
void setup() {
  Serial.begin(115200);
  delay(500);

  Serial.println("\n\n=======================================");
  Serial.println("    ESP32 SMART SCALE - U8g2 Page System");
  Serial.println("=======================================\n");

  // Initialize OLED Display (U8g2 SH1106 128x64)
  if (!oled_init()) {
    Serial.println("[FATAL] OLED initialization failed!");
    Serial.println("Check I2C connections and address");
    while (1) { delay(1000); }
  }

  // Initialize buttons (BT2=IO32, BT3=IO33)
  buttons_init();

  // Cache device id thuc (MAC-based) tu device_config cho OLED/context
  g_device_id = device_get_config().deviceId;

  // Show WELCOME page (auto -> IDLE after 3s)
  OledContext welcome_ctx = {};
  welcome_ctx.device_id = g_device_id.c_str();
  oled_update_context(welcome_ctx);
  oled_set_page(OLED_WELCOME);

  // Initialize Scale Sensor
  if (!scale_init()) {
    Serial.println("[FATAL] Scale initialization failed!");
    Serial.println("Check HX711 connections (DOUT, SCK pins)");
    OledContext err_ctx = {};
    err_ctx.error_code = "E01_HX711";
    err_ctx.device_id = g_device_id.c_str();
    oled_update_context(err_ctx);
    oled_set_page(OLED_ERROR);
    // Stay in error loop but keep rendering OLED
    while (1) { oled_render(); delay(100); }
  }

#if ENABLE_NETWORK
  wifi_setup();   // non-blocking: STA try, hoac AP neu first-boot/force_ap
  mqtt_init();    // mqtt_connect() goi trong mqtt_loop khi WiFi len
#else
  Serial.println("[Mode] HARDWARE TEST MODE — network/MQTT/web disabled");
#endif

  Serial.println("=======================================");
  Serial.println("System Ready!");
  Serial.println("=======================================\n");
  Serial.println("Commands:");
  Serial.println("  'w' or Enter - Start weighing");
  Serial.println("  'r'          - Toggle continuous raw read (debug)");
#if ENABLE_NETWORK
  Serial.println("  'q'          - Enter AP config mode");
  Serial.print("  Web Interface: http://"); Serial.println(wifi_get_ip());
#endif
  Serial.println("  BT3 tap      - Toggle Idle <-> Info page");
  Serial.println("---------------------------------------\n");
}

// =====================================================================
// MAIN LOOP (NON-BLOCKING)
// =====================================================================
void loop() {
  buttons_tick();   // cap nhat BT3 press/hold/release truoc khi doc event

#if ENABLE_NETWORK
  wifi_tick();      // state machine non-blocking (STA/RECONNECT/OFFLINE/AP)
  if (wifi_is_connected()) {
    wifi_handle_weigh_server();
    mqtt_loop();
  }
#endif

  handle_serial_input();

  if (raw_debug_active && current_state == W_IDLE) {
    static unsigned long last_raw_print = 0;
    if (millis() - last_raw_print > 200) {
      last_raw_print = millis();
      long raw = scale_read_raw();
      Serial.printf("[Raw] %ld\n", raw);
    }
  }

  process_state_machine();

  // OLED layer
  handle_bt3_nav();
  check_hx711_fault();
  update_oled_context_live();
  oled_render();

  delay(10);
}

// =====================================================================
// WEIGHING CONTROL
// =====================================================================
void start_weighing() {
  if (weighing_in_progress) {
    Serial.println("[Weighing] BUSY - Already weighing!");
    return;
  }
  Serial.println("\n[Weighing] Starting weighing process...");
  current_state = W_TARE_COUNTDOWN;
  countdown_value = TARE_COUNTDOWN_SEC;
  state_start_time = millis();
  weighing_in_progress = true;
  last_weight = 0.0f;
}

void handle_serial_input() {
  if (Serial.available() > 0) {
    char cmd = Serial.read();
    while (Serial.available() > 0) Serial.read();

    if (cmd == 'w' || cmd == 'W' || cmd == '\n' || cmd == '\r') {
      start_weighing();
    } else if (cmd == 'r' || cmd == 'R') {
      raw_debug_active = !raw_debug_active;
      Serial.printf("[Debug] Continuous raw read: %s\n", raw_debug_active ? "ON" : "OFF");
    }
#if ENABLE_NETWORK
    else if (cmd == 'q' || cmd == 'Q') {
      Serial.println("\n[System] Entering AP config mode...");
      wifi_enter_ap();   // v2: non-blocking AP (giong BT3 long-press)
    }
#endif
  }
}

// =====================================================================
// STATE MACHINE
// =====================================================================
void process_state_machine() {
  unsigned long now = millis();
  unsigned long elapsed = now - state_start_time;

  switch (current_state) {
    case W_IDLE:
      // OLED tu o IDLE/INFO page (user nav). Khong can update.
      break;

    case W_TARE_COUNTDOWN:
      if (elapsed >= 1000) {
        countdown_value--;
        if (countdown_value > 0) {
          Serial.print("[Tare Countdown] "); Serial.println(countdown_value);
          state_start_time = now;
        } else {
          Serial.println("[Countdown] 0 - Taring now!\n");
          current_state = W_TARING;
          state_start_time = now;
        }
      }
      break;

    case W_TARING:
      scale_tare();
      Serial.println("[Weighing] Tare complete. Place item on scale.\n");
      current_state = W_WEIGH_COUNTDOWN;
      countdown_value = 5;
      state_start_time = now;
      break;

    case W_WEIGH_COUNTDOWN:
      if (elapsed >= 1000) {
        countdown_value--;
        if (countdown_value > 0) {
          Serial.print("[Place Item] "); Serial.println(countdown_value);
          state_start_time = now;
        } else {
          Serial.println("[Place Item] Weighing now...\n");
          current_state = W_WEIGHING;
          state_start_time = now;
          // Chuyen OLED sang trang WEIGHING
          oled_set_page(OLED_WEIGHING);
        }
      }
      break;

    case W_WEIGHING:
      if (elapsed < STABILIZATION_TIME) {
        // Update progress bar via stable_count derived tu elapsed
        // Map 0..STABILIZATION_TIME -> 0..5 segment
        // (context update lam o update_oled_context_live)
      } else {
        Serial.println("[Weighing] Reading weight...");
        last_weight = scale_get_weight();
        Serial.print("[Result] Weight: ");
        Serial.print(last_weight, 2);
        Serial.println(" kg");
        Serial.println("[Weighing] Complete!\n");

        // Push COMPLETE context + chuyen OLED
        OledContext c = {};
        c.current_weight = last_weight;
        c.is_stable = true;
        c.claimed_username = NULL;   // TODO Phase 6+: claim mechanism
        c.device_id = g_device_id.c_str();
        oled_update_context(c);
        oled_set_page(OLED_COMPLETE);

        current_state = W_COMPLETE;
        state_start_time = now;
      }
      break;

    case W_COMPLETE:
      // OLED tu chuyen ve IDLE sau 3s (handled in oled_render)
      // O day cho 5s de publish MQTT roi reset state
      if (elapsed >= 5000) {
#if ENABLE_NETWORK
        mqtt_publish_weight(last_weight, "stable");
#endif
        current_state = W_IDLE;
        weighing_in_progress = false;
        Serial.println("---------------------------------------");
        Serial.println("Ready for next weighing (press 'w' or use web)");
        Serial.println("---------------------------------------\n");
      }
      break;
  }
}

// =====================================================================
// OLED HELPERS
// =====================================================================

// Update live context (weight, wifi, battery) moi loop
// OLED chi re-render khi den refresh interval hoac dirty flag set.
void update_oled_context_live() {
  OledContext c = {};

  // Weight + stable progress
  c.current_weight = last_weight;
  if (current_state == W_WEIGHING) {
    uint32_t elapsed = millis() - state_start_time;
    // Map elapsed [0..STABILIZATION_TIME] -> stable_count [0..5]
    uint32_t step = STABILIZATION_TIME / 5;
    if (step == 0) step = 1;
    c.stable_count = elapsed / step;
    if (c.stable_count > 5) c.stable_count = 5;
    // Read current weight live cho hien thi (khong block, dung last_weight cache)
    if (scale_is_ready_check()) {
      c.current_weight = scale_get_weight();
      last_weight = c.current_weight;  // cache cho COMPLETE
    }
  } else if (current_state == W_COMPLETE) {
    c.is_stable = true;
    c.claimed_username = NULL;
  }

  c.device_id = g_device_id.c_str();
  c.battery_pct = 87;                // TODO Phase 7: ADC voltage divider
  c.error_code = NULL;

#if ENABLE_NETWORK
  c.wifi_connected = (WiFi.status() == WL_CONNECTED);
  c.wifi_rssi = c.wifi_connected ? WiFi.RSSI() : -127;
  // Fix: WiFi.SSID() tra String tam -> .c_str() dangling. Giu trong static buffer.
  static String s_ssid;
  if (c.wifi_connected) { s_ssid = WiFi.SSID(); c.wifi_ssid = s_ssid.c_str(); }
  else                  { c.wifi_ssid = NULL; }
  c.local_ip = WiFi.localIP();
#else
  c.wifi_connected = false;
  c.wifi_rssi = -127;
  c.wifi_ssid = NULL;
  c.local_ip = IPAddress(0, 0, 0, 0);
#endif

  // BT3 holding progress (cho trang OLED_BT3_HOLDING)
  if (current_state == W_IDLE && bt3_hold_ms() > 800) {
    uint32_t held = bt3_hold_ms();
    c.stable_count = (held / 1000 > 5) ? 5 : (uint8_t)(held / 1000);
  }

  oled_update_context(c);
}

// BT3 tap -> toggle IDLE <-> INFO (chi khi dang o 1 trong 2 page do)
void handle_bt3_nav() {
#if ENABLE_NETWORK
  // Giu BT3 (chi khi IDLE) -> hien progress; du 5s -> set flag + reboot vao AP
  if (bt3_hold_ms() > 800 && current_state == W_IDLE
      && oled_current_page() != OLED_BT3_HOLDING) {
    oled_set_page(OLED_BT3_HOLDING);
  }
  if (bt3_long_pressed() && current_state == W_IDLE) {
    Serial.println("[BT3] long-press -> AP mode (set flag + reboot)");
    mqtt_publish_device_log("info", "BT3_LONGPRESS", "Enter AP by user");
    wifi_set_force_ap_flag();
    delay(200);
    ESP.restart();
  }
#endif

  if (bt3_tapped()) {
    OledPage curr = oled_current_page();
    if (curr == OLED_BT3_HOLDING) {
      oled_set_page(OLED_IDLE);          // giu roi nha truoc 5s -> huy
    } else if (curr == OLED_IDLE) {
      oled_set_page(OLED_INFO);
    } else if (curr == OLED_INFO) {
      oled_set_page(OLED_IDLE);
    }
  }
}

// HX711 fault detection — chi check khi dang IDLE (tranh false positive khi WEIGHING busy)
void check_hx711_fault() {
  if (current_state != W_IDLE) return;

  uint32_t now = millis();
  if (now - last_fault_check < 1000) return;
  last_fault_check = now;

  if (!scale_is_ready_check()) {
    hx711_fault_count++;
    if (hx711_fault_count >= 3 && oled_current_page() != OLED_ERROR) {
      OledContext err = {};
      err.error_code = "E01_HX711";
      err.device_id = g_device_id.c_str();
      oled_update_context(err);
      oled_set_page(OLED_ERROR);
      Serial.println("[Scale] HX711 fault detected -> ERROR page");
    }
  } else {
    if (hx711_fault_count >= 3 && oled_current_page() == OLED_ERROR) {
      Serial.println("[Scale] HX711 recovered -> IDLE");
      oled_set_page(OLED_IDLE);
    }
    hx711_fault_count = 0;
  }
}
