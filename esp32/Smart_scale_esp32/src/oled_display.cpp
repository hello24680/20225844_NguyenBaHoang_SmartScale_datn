/*
 * =====================================================================
 * OLED Display - Implementation (U8g2 + Page System)
 * =====================================================================
 */
#include "oled_display.h"
#include "oled_screens.h"

// U8g2 global object — SH1106 128x64, full buffer, hardware I2C
U8G2_SH1106_128X64_NONAME_F_HW_I2C u8g2(U8G2_R0, U8X8_PIN_NONE);

// State
static OledPage current_page = OLED_WELCOME;
static OledContext oled_ctx = {};
static uint32_t page_enter_ts = 0;
static uint32_t last_render_ts = 0;
static bool dirty = true;
static bool initialized = false;

bool oled_init() {
  Serial.println("\n[OLED] Initializing U8g2 (SH1106 128x64)...");
  Wire.begin(OLED_SDA_PIN, OLED_SCL_PIN);
  if (!u8g2.begin()) {
    Serial.println("[OLED] ERROR: begin() failed");
    return false;
  }
  u8g2.setBusClock(400000);            // 400kHz I2C — render nhanh hon
  u8g2.enableUTF8Print();              // cho phep print() chuoi UTF-8
  initialized = true;
  page_enter_ts = millis();
  Serial.println("[OLED] U8g2 ready");
  return true;
}

void oled_set_page(OledPage page) {
  if (page != current_page) {
    current_page = page;
    page_enter_ts = millis();
    dirty = true;
    Serial.printf("[OLED] -> page %d\n", (int)page);
  }
}

void oled_update_context(const OledContext& ctx) {
  oled_ctx = ctx;
}

OledPage oled_current_page() { return current_page; }

// =========================================================================
// Refresh timing per page
// =========================================================================
static uint32_t refresh_interval_ms(OledPage page) {
  switch (page) {
    case OLED_IDLE:        return 500;
    case OLED_WEIGHING:    return 200;
    case OLED_INFO:        return 1000;
    case OLED_BT3_HOLDING: return 200;
    case OLED_BT2_HOLDING: return 200;
    default:               return 0;   // 0 = render once, then stop
  }
}

void oled_render() {
  if (!initialized) return;

  uint32_t now = millis();

  // Auto-transition: WELCOME -> IDLE sau 15s. PHẢI kiểm TRƯỚC guard refresh bên dưới.
  // WELCOME là trang tĩnh (interval=0) -> sau lần render đầu dirty=false, guard
  // "!dirty && !time_due -> return" sẽ chặn; nếu đặt check SAU guard thì không bao giờ
  // chạy tới -> kẹt mãi ở WELCOME (bug 01/06). oled_set_page() tự set dirty -> render IDLE ngay.
  // (COMPLETE -> IDLE do main.cpp tự quản theo bước-xuống, KHÔNG auto ở đây.)
  if (current_page == OLED_WELCOME && (now - page_enter_ts) >= 15000) {
    oled_set_page(OLED_IDLE);
  }

  uint32_t interval = refresh_interval_ms(current_page);
  bool time_due = (interval > 0) && (now - last_render_ts >= interval);
  if (!dirty && !time_due) return;

  // Render timing probe — warn if slow (verified <30ms in normal cases)
  uint32_t render_start = micros();

  // Dispatch
  u8g2.clearBuffer();
  switch (current_page) {
    case OLED_WELCOME:    showWelcome(u8g2, oled_ctx); break;
    case OLED_IDLE:       showIdle(u8g2, oled_ctx); break;
    case OLED_WEIGHING:   showWeighing(u8g2, oled_ctx); break;
    case OLED_COMPLETE:   showComplete(u8g2, oled_ctx); break;
    case OLED_INFO:       showInfo(u8g2, oled_ctx); break;
    case OLED_AP_CONFIG:  showAPConfig(u8g2, oled_ctx); break;
    case OLED_BT3_HOLDING: showBT3Holding(u8g2, oled_ctx); break;
    case OLED_BT2_HOLDING: showBT2Holding(u8g2, oled_ctx); break;
    case OLED_ERROR:      showError(u8g2, oled_ctx); break;
  }
  u8g2.sendBuffer();

  uint32_t render_us = micros() - render_start;
  if (render_us > 30000) {
    Serial.printf("[OLED] WARN: slow render %luus on page %d\n",
                  (unsigned long)render_us, (int)current_page);
  }

  last_render_ts = now;
  dirty = false;
}
