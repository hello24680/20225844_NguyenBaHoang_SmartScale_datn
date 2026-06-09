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
#define ENABLE_NETWORK 1   // 01/06: brownout truoc day do nguon USB yeu -> dung pin du phong/nguon khoe la het. Bat lai mang.

#if ENABLE_NETWORK
  #include "wifi_config.h"
  #include "mqtt_client.h"
  #include "offline_buffer.h"
  #include <WiFi.h>
  #include <LittleFS.h>
#endif

// =====================================================================
// STATE MACHINE FOR NON-BLOCKING WEIGHING
// =====================================================================
enum WeighState {
  W_IDLE,        // trống, sẵn sàng (poll phát hiện vật)
  W_SETTLING,    // có vật, chờ ổn định
  W_COMPLETE     // đã chốt + publish, chờ bước xuống
};

// Global state
WeighState current_state = W_IDLE;
unsigned long state_start_time = 0;
float last_weight = 0.0f;
bool weighing_in_progress = false;     // busy flag (wifi_config doc qua extern)
bool raw_debug_active = false;

// Auto-detect runtime vars
static uint32_t last_poll_ms = 0;
static uint8_t  settle_run = 0;          // so mau lien tiep trong band
static bool     settle_have_prev = false;
static float    settle_prev = 0.0f;
static uint8_t  g_settle_progress = 0;   // 0..5 cho progress bar OLED
static uint32_t occupied_since = 0;      // moc vao COMPLETE (dem 60s nhac buoc xuong)
static uint32_t stepoff_since = 0;       // moc weight ve gan-0 (debounce reset)
static uint32_t idle_drift_since = 0;    // moc idle drift (auto-zero)
bool g_ask_stepoff = false;              // -> OledContext.ask_stepoff

// HX711 fault detection (only checked in IDLE). is_ready() chop false thoang
// qua la binh thuong (giua cac mau / nhieu) — phai xac nhan mat HAN nhieu giay
// moi coi la loi, tranh man ERROR nhay len roi tu het (bao dong gia).
static uint8_t hx711_fault_count = 0;
static uint32_t last_fault_check = 0;
static const uint8_t HX711_FAULT_LIMIT = 15;  // ~15s confirmed-down moi bao loi

// Device ID thuc tu device_config (MAC-based) — set 1 lan trong setup()
static String g_device_id;

// =====================================================================
// FUNCTION DECLARATIONS
// =====================================================================
void process_state_machine();
void start_weighing();
void enter_settling();
void finish_weighing(const char* status);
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

  // Ap cali + offset da luu (NVS) len cam bien sau khi init (giu qua reboot)
  {
    DeviceConfig cfg = device_get_config();
    scale_apply_calibration(cfg.caliFactor);
    scale_apply_offset(cfg.offset);
    scale_tare();   // lay moc 0 that luc boot (can rong) -> lan can dau da dung
  }

#if ENABLE_NETWORK
  if (!LittleFS.begin(true)) Serial.println("[FS] LittleFS mount FAILED");
  buffer_init();  // recover /buffer.jsonl (sau khi mount)
  wifi_setup();   // non-blocking: STA try, hoac AP neu first-boot/force_ap
  mqtt_init();    // mqtt_connect() goi trong mqtt_loop khi WiFi len
#else
  Serial.println("[Mode] HARDWARE TEST MODE — network/MQTT/web disabled");
#endif

  Serial.println("=======================================");
  Serial.println("System Ready!");
  Serial.println("=======================================\n");
  Serial.println("Commands (dev console):");
  Serial.println("  'w' - Can ngay (force re-weigh)");
  Serial.println("  't' - Tare (re-zero)");
  Serial.println("  'r' - Toggle raw read (do nguong)");
  Serial.println("  'g' - Doc can 1 lan (kg)");
#if ENABLE_NETWORK
  Serial.println("  'q' - Enter AP config mode");
  Serial.print("  Web Interface: http://"); Serial.println(wifi_get_ip());
#endif
  Serial.println("  BT2 tap=on/offline / hold 5s=reboot | BT3 tap=page / hold 5s=AP (tap in AP=exit)");
  Serial.println("---------------------------------------\n");
}

// =====================================================================
// MAIN LOOP (NON-BLOCKING)
// =====================================================================
void loop() {
  buttons_tick();   // cap nhat BT3 press/hold/release truoc khi doc event

#if ENABLE_NETWORK
  wifi_tick();      // state machine non-blocking (STA/RECONNECT/OFFLINE/AP)
  if (wifi_is_ap()) {
    // AP config mode: CHỈ phục vụ portal (wifi_tick đã lo DNS+web) + render.
    // Bỏ qua cân/nút/HX711 → màn AP ổn định (fix bug auto-detect/BT3 đá văng AP).
    if (bt3_tapped()) { Serial.println("[BT3] tap -> exit AP (reboot)"); delay(150); ESP.restart(); }
    update_oled_context_live();
    oled_render();
    return;
  }
  if (wifi_is_connected()) {
    wifi_handle_weigh_server();
    mqtt_loop();
    if (mqtt_is_connected()) buffer_replay_tick();     // gửi lại record offline
  }
#endif

  handle_serial_input();

  // BT2: tap nhanh = toggle Online/Offline · giữ >0.8s = hiện progress khởi động · đủ 5s = reboot · nhả sớm = huỷ
  if (bt2_hold_ms() > 800 && current_state == W_IDLE
      && oled_current_page() != OLED_BT2_HOLDING) {
    oled_set_page(OLED_BT2_HOLDING);
  }
  if (bt2_tapped() && current_state == W_IDLE) {
    if (oled_current_page() == OLED_BT2_HOLDING) {
      oled_set_page(OLED_IDLE);                       // giữ rồi nhả trước 5s -> huỷ
    }
#if ENABLE_NETWORK
    else {
      wifi_set_offline(!wifi_is_forced_offline());    // tap nhanh -> toggle online/offline
    }
#endif
  }
  if (bt2_long_pressed()) {
    Serial.println("[BT2] long-press -> reboot");
    delay(200);
    ESP.restart();
  }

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
void enter_settling() {
  current_state = W_SETTLING;
  state_start_time = millis();
  weighing_in_progress = true;
  settle_run = 0;
  settle_have_prev = false;
  settle_prev = 0.0f;
  g_settle_progress = 0;
  oled_set_page(OLED_WEIGHING);
  Serial.println("\n[Weighing] Detected -> SETTLING");
}

void finish_weighing(const char* status) {
  current_state = W_COMPLETE;
  state_start_time = millis();
  weighing_in_progress = false;
  occupied_since = millis();
  stepoff_since = 0;
  g_ask_stepoff = false;
  Serial.printf("[Weighing] Complete: %.2f kg (%s)\n", last_weight, status);

  OledContext c = {};
  c.current_weight = last_weight;
  c.is_stable = (strcmp(status, "stable") == 0);
  c.claimed_username = NULL;   // TODO: claim username neu co
  c.device_id = g_device_id.c_str();
  oled_update_context(c);
  oled_set_page(OLED_COMPLETE);

#if ENABLE_NETWORK
  if (mqtt_is_connected()) {
    mqtt_publish_weight(last_weight, status);          // online → gửi live
  } else {
    buffer_append(last_weight, status);                // offline → buffer
    Serial.println("[Weighing] Offline -> buffered");
  }
#endif
}

// Ep can lai (override): MQTT weigh / serial 'w' / BT2 tap. Cho phep tu bat ky state.
void start_weighing() {
  Serial.println("[Weighing] Force re-weigh (override)");
  enter_settling();
}

// Dev console — 4 lenh
void handle_serial_input() {
  if (Serial.available() <= 0) return;
  char cmd = Serial.read();
  while (Serial.available() > 0) Serial.read();

  switch (cmd) {
    case 'w': case 'W':
      start_weighing();                        // can ngay (override)
      break;
    case 't': case 'T':
      scale_tare();                            // re-zero baseline
      Serial.println("[Dev] Tare done");
      break;
    case 'r': case 'R':
      raw_debug_active = !raw_debug_active;     // do nguong
      Serial.printf("[Dev] Raw read: %s\n", raw_debug_active ? "ON" : "OFF");
      break;
    case 'g': case 'G':
      Serial.printf("[Dev] Weight: %.3f kg\n", scale_get_weight_n(WEIGHT_SAMPLES));
      break;
#if ENABLE_NETWORK
    case 'q': case 'Q':
      Serial.println("[Dev] Enter AP config mode");
      wifi_enter_ap();
      break;
#endif
    default:
      break;
  }
}

// =====================================================================
// STATE MACHINE
// =====================================================================
void process_state_machine() {
  uint32_t now = millis();

  // Poll non-blocking: 1 mau moi POLL_INTERVAL_MS
  if (now - last_poll_ms < POLL_INTERVAL_MS) return;
  last_poll_ms = now;
  if (!scale_is_ready_check()) return;
  float w = scale_get_weight_n(1);

  switch (current_state) {
    case W_IDLE:
      if (w < WEIGHT_THRESHOLD_KG) {
        // Auto-zero: drift gan-0 keo dai -> tare lai
        if (fabs(w) > 0.1f) {
          if (idle_drift_since == 0) idle_drift_since = now;
          else if (now - idle_drift_since >= IDLE_REZERO_MS) {
            scale_tare();
            idle_drift_since = 0;
            Serial.println("[Weighing] Idle auto-zero (re-tare)");
          }
        } else {
          idle_drift_since = 0;
        }
      } else {
        idle_drift_since = 0;
        enter_settling();                       // phat hien vat
      }
      break;

    case W_SETTLING: {
      last_weight = w;                          // live cho OLED
      if (w < WEIGHT_THRESHOLD_KG) {            // false-trigger (cham nhe roi bo)
        current_state = W_IDLE;
        oled_set_page(OLED_IDLE);
        break;
      }
      if (w > MAX_REASONABLE_KG) {              // ngoai dai -> reject
#if ENABLE_NETWORK
        mqtt_publish_device_log("info", "OUT_OF_RANGE", "weight > max");
#endif
        current_state = W_IDLE;
        oled_set_page(OLED_IDLE);
        break;
      }
      // On dinh dong: |delta| 2 mau lien tiep
      if (settle_have_prev && fabs(w - settle_prev) <= NOISE_BAND_KG) settle_run++;
      else settle_run = 1;
      settle_prev = w;
      settle_have_prev = true;
      g_settle_progress = (settle_run >= STABLE_COUNT) ? 5
                          : (uint8_t)(settle_run * 5 / STABLE_COUNT);

      bool stable  = (settle_run >= STABLE_COUNT);
      bool timeout = (now - state_start_time >= MAX_SETTLE_MS);
      if (stable || timeout) {
        last_weight = scale_get_weight_n(WEIGHT_SAMPLES);   // chot: trung binh nhieu mau
        finish_weighing(stable ? "stable" : "unstable");
      }
      break;
    }

    case W_COMPLETE:
      if (w < STEPOFF_THRESHOLD_KG) {           // da buoc xuong
        if (stepoff_since == 0) stepoff_since = now;
        else if (now - stepoff_since >= STEPOFF_DEBOUNCE_MS) {
          scale_tare();                         // re-zero cho luot ke
          g_ask_stepoff = false;
          current_state = W_IDLE;
          oled_set_page(OLED_IDLE);
          Serial.println("[Weighing] Stepped off -> IDLE (ready)");
        }
      } else {                                   // con tai tren can
        stepoff_since = 0;
        if (now - occupied_since >= OCCUPIED_PROMPT_MS) g_ask_stepoff = true;
        // Tai dai khong roi (dat can xuong san = tai ket cau / false-trigger): qua
        // COMPLETE_RECOVER_MS -> auto re-tare (nhan tai hien tai lam moc 0) + IDLE -> chong khoa.
        if (now - occupied_since >= COMPLETE_RECOVER_MS) {
          scale_tare();
          g_ask_stepoff = false;
          current_state = W_IDLE;
          oled_set_page(OLED_IDLE);
          Serial.println("[Weighing] COMPLETE stuck -> auto re-tare -> IDLE");
        }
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

  // Weight + progress
  c.current_weight = last_weight;
  if (current_state == W_SETTLING) {
    c.stable_count = g_settle_progress;        // 0..5 (do state machine tinh)
  } else if (current_state == W_COMPLETE) {
    c.is_stable = true;
    c.claimed_username = NULL;
    c.ask_stepoff = g_ask_stepoff;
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
  c.buffered_count = buffer_pending();
  c.manual_offline = wifi_is_forced_offline();
#else
  c.wifi_connected = false;
  c.wifi_rssi = -127;
  c.wifi_ssid = NULL;
  c.local_ip = IPAddress(0, 0, 0, 0);
#endif

  // Hold progress (BT2 khoi dong / BT3 AP) — chung stable_count, chỉ 1 nút giữ tại 1 thời điểm
  uint32_t held = bt3_hold_ms();
  if (held == 0) held = bt2_hold_ms();
  if (current_state == W_IDLE && held > 800) {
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

// Xac nhan HX711 that su mat: poll is_ready() nhieu lan trong ~300ms.
// Cam bien con song se "ready" trong 1-2 chu ky (~100ms); chi tra ve true
// khi false suot ca cua so retry -> loc cac blip giua cac mau / nhieu.
static bool hx711_confirmed_down() {
  for (int i = 0; i < 6; i++) {
    if (scale_is_ready_check()) return false;  // con doc duoc -> khong phai loi
    delay(50);
  }
  return true;  // 6 lan / ~300ms deu khong ready
}

// HX711 fault detection — chi check khi dang IDLE (tranh false positive khi WEIGHING busy).
// Moi giay xac nhan 1 lan; can HX711_FAULT_LIMIT giay lien tiep mat han moi bao ERROR.
void check_hx711_fault() {
  if (current_state != W_IDLE) return;

  uint32_t now = millis();
  if (now - last_fault_check < 1000) return;
  last_fault_check = now;

  if (hx711_confirmed_down()) {
    if (hx711_fault_count < 0xFF) hx711_fault_count++;
    if (hx711_fault_count >= HX711_FAULT_LIMIT && oled_current_page() != OLED_ERROR) {
      OledContext err = {};
      err.error_code = "E01_HX711";
      err.device_id = g_device_id.c_str();
      oled_update_context(err);
      oled_set_page(OLED_ERROR);
      Serial.println("[Scale] HX711 fault confirmed -> ERROR page");
    }
  } else {
    if (oled_current_page() == OLED_ERROR) {
      Serial.println("[Scale] HX711 recovered -> IDLE");
      oled_set_page(OLED_IDLE);
    }
    hx711_fault_count = 0;
  }
}
