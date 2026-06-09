/*
 * =====================================================================
 * OLED Display Module - U8g2 + Page System
 * =====================================================================
 * SH1106 1.3" 128x64 driven via U8g2. Multi-page state machine.
 * Render functions live in oled_screens.cpp (pure, stateless).
 */
#ifndef OLED_DISPLAY_H
#define OLED_DISPLAY_H

#include <Arduino.h>
#include <Wire.h>
#include <U8g2lib.h>
#include "constants.h"

// =========================================================================
// Page enum + Context struct
// =========================================================================
enum OledPage {
  OLED_WELCOME,
  OLED_IDLE,
  OLED_WEIGHING,
  OLED_COMPLETE,
  OLED_INFO,       // toggle Idle <-> Info via BT3 tap
  OLED_AP_CONFIG,  // override khi vao AP mode
  OLED_BT3_HOLDING,// giu BT3 -> progress 5s vao AP
  OLED_BT2_HOLDING,// giu BT2 -> progress 5s khoi dong (reboot)
  OLED_ERROR       // override khi HX711 fail / WiFi fail keo dai
};

struct OledContext {
  float current_weight;
  bool is_stable;
  uint8_t stable_count;          // 0..5 progress trong WEIGHING
  const char* claimed_username;  // NULL = guest, dung cho COMPLETE
  const char* error_code;        // "E01_HX711", "E02_WIFI", ... dung cho ERROR
  const char* device_id;         // dung cho WELCOME + IDLE + INFO
  bool wifi_connected;
  int8_t wifi_rssi;              // -127 neu offline
  uint8_t battery_pct;           // 0..100
  const char* wifi_ssid;
  IPAddress local_ip;
  bool ask_stepoff;              // true => COMPLETE hiện "Moi buoc xuong"
  int buffered_count;            // số record offline chưa gửi (hiện ở IDLE)
  bool manual_offline;           // true = ép offline thủ công (BT2) → hiện nhãn riêng
};

// =========================================================================
// Public API
// =========================================================================
bool oled_init();

// Doi page hien tai, mark dirty (force render ke tiep)
void oled_set_page(OledPage page);

// Render page hien tai theo refresh strategy. Goi moi loop().
void oled_render();

// Update context fields (call from main.cpp loop)
void oled_update_context(const OledContext& ctx);

// Page hien tai (cho main.cpp doc khi xu ly BT3)
OledPage oled_current_page();

#endif // OLED_DISPLAY_H
