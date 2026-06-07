/*
 * =====================================================================
 * OLED Screens - Implementation
 * =====================================================================
 * Pure render functions. Caller (oled_display.cpp) handles
 * clearBuffer() + sendBuffer(). Each function ONLY draws.
 */
#include "oled_screens.h"
#include <WiFi.h>

// =========================================================================
// Drawing helpers (private to this file)
// =========================================================================

// Ve WiFi icon 3-bar tai (x, y). RSSI thresholds: -80/-60 dBm.
// Khong connected -> ve chu "X".
static void drawWifiIcon(U8G2 &u8g2, int x, int y, bool connected, int rssi) {
  if (!connected) {
    u8g2.setFont(u8g2_font_5x7_tr);
    u8g2.drawStr(x + 3, y, "X");
    return;
  }
  int bars = 1;
  if (rssi > -60) bars = 3;
  else if (rssi > -80) bars = 2;
  for (int i = 0; i < 3; i++) {
    int h = 2 + i * 2;
    if (i < bars) {
      u8g2.drawBox(x + i * 4, y - h, 3, h);
    } else {
      u8g2.drawFrame(x + i * 4, y - h, 3, h);
    }
  }
}

// Ve Battery icon + % text tai (x, y).
static void drawBatteryIcon(U8G2 &u8g2, int x, int y, uint8_t pct) {
  // Body 14x7 + cap 2x3
  u8g2.drawFrame(x, y - 5, 14, 7);
  u8g2.drawBox(x + 14, y - 3, 2, 3);
  int fill = (pct * 12) / 100;
  if (fill > 0) u8g2.drawBox(x + 1, y - 4, fill, 5);

  // % ben phai icon (5x7 font)
  char buf[6];
  snprintf(buf, sizeof(buf), "%d%%", pct);
  u8g2.setFont(u8g2_font_5x7_tr);
  u8g2.drawStr(x + 18, y, buf);
}

// Ve text Vietnamese centered tai y (baseline)
static void drawCenteredUTF8(U8G2 &u8g2, int y, const char *text) {
  int w = u8g2.getUTF8Width(text);
  u8g2.setCursor((128 - w) / 2, y);
  u8g2.print(text);
}

// =========================================================================
// P0 — WELCOME
// =========================================================================
void showWelcome(U8G2 &u8g2, const OledContext &ctx) {
  // Logo: cung song toa ra tu 1 diem tren ban can (dong bo logo he thong)
  // Tam tin hieu (16,33); 3 cung nua-tren ban kinh 6/11/16; cham giua + thanh nen bo goc.
  const int lx = 16, ly = 33;
  u8g2.drawCircle(lx, ly, 6,  U8G2_DRAW_UPPER_LEFT | U8G2_DRAW_UPPER_RIGHT);
  u8g2.drawCircle(lx, ly, 11, U8G2_DRAW_UPPER_LEFT | U8G2_DRAW_UPPER_RIGHT);
  u8g2.drawCircle(lx, ly, 16, U8G2_DRAW_UPPER_LEFT | U8G2_DRAW_UPPER_RIGHT);
  u8g2.drawDisc(lx, ly, 1);              // cham nguon tin hieu
  u8g2.drawRBox(lx - 12, 37, 24, 4, 1);  // thanh nen (ban can)

  // Tieu de "Smart Scale"
  u8g2.setFont(u8g2_font_7x13B_mf);
  u8g2.drawStr(40, 14, "Smart Scale");

  // Version
  u8g2.setFont(u8g2_font_5x7_tr);
  u8g2.drawStr(40, 24, "v0.3.0");

  // DeviceID
  u8g2.drawStr(40, 38, "ID:");
  u8g2.drawStr(58, 38, ctx.device_id ? ctx.device_id : "scale-xxxxxx");

  // Duong gach
  u8g2.drawHLine(0, 50, 128);

  // Status Vietnamese
  u8g2.setFont(u8g2_font_unifont_t_vietnamese2);
  u8g2.setCursor(2, 62);
  u8g2.print("Đang khởi động...");
}

// =========================================================================
// P1 — IDLE (default)
// =========================================================================
void showIdle(U8G2 &u8g2, const OledContext &ctx) {
  // Top bar
  u8g2.setFont(u8g2_font_5x7_tr);
  u8g2.drawStr(0, 8, "Smart Scale");
  drawWifiIcon(u8g2, 80, 9, ctx.wifi_connected, ctx.wifi_rssi);
  drawBatteryIcon(u8g2, 100, 9, ctx.battery_pct);
  u8g2.drawHLine(0, 12, 128);

  // Center "Sẵn sàng" (Vietnamese)
  u8g2.setFont(u8g2_font_unifont_t_vietnamese2);
  drawCenteredUTF8(u8g2, 30, "Sẵn sàng");

  // Hint "Bước lên cân" — hoặc số record offline chưa gửi (nếu có)
  if (ctx.buffered_count > 0) {
    char obuf[24];
    snprintf(obuf, sizeof(obuf), "Offline record: %d", ctx.buffered_count);
    u8g2.setFont(u8g2_font_6x10_tf);
    drawCenteredUTF8(u8g2, 47, obuf);
  } else {
    drawCenteredUTF8(u8g2, 47, "Bước lên cân");
  }

  // Bottom bar
  u8g2.drawHLine(0, 53, 128);
  u8g2.setFont(u8g2_font_5x7_tr);
  u8g2.drawStr(0, 62, ctx.device_id ? ctx.device_id : "scale-xxxxxx");

  // Uptime — TODO Phase 6+: NTP time thay vi uptime
  uint32_t sec = millis() / 1000;
  char tbuf[10];
  snprintf(tbuf, sizeof(tbuf), "%02lu:%02lu:%02lu",
           (unsigned long)(sec / 3600),
           (unsigned long)((sec / 60) % 60),
           (unsigned long)(sec % 60));
  u8g2.drawStr(90, 62, tbuf);
}

// =========================================================================
// P3 — WEIGHING (active state machine)
// =========================================================================
void showWeighing(U8G2 &u8g2, const OledContext &ctx) {
  // Title (Vietnamese)
  u8g2.setFont(u8g2_font_unifont_t_vietnamese2);
  u8g2.setCursor(0, 10);
  u8g2.print("Đang cân...");
  u8g2.drawHLine(0, 12, 128);

  // HUGE weight 1 decimal (font helvR24 — chi chu so)
  u8g2.setFont(u8g2_font_helvR24_tn);
  char wbuf[10];
  snprintf(wbuf, sizeof(wbuf), "%.1f", ctx.current_weight);
  int wbw = u8g2.getStrWidth(wbuf);
  int wx = (128 - wbw - 22) / 2;     // chua 22px cho "kg"
  if (wx < 0) wx = 0;
  u8g2.drawStr(wx, 40, wbuf);

  // Unit "kg"
  u8g2.setFont(u8g2_font_7x13_mf);
  u8g2.drawStr(wx + wbw + 4, 40, "kg");

  // Progress bar 14 segments fill theo stable_count/5
  u8g2.drawHLine(0, 50, 128);
  uint8_t sc = ctx.stable_count > 5 ? 5 : ctx.stable_count;
  uint8_t segments = sc * 14 / 5;
  if (segments > 14) segments = 14;
  for (int i = 0; i < 14; i++) {
    if (i < segments) {
      u8g2.drawBox(2 + i * 6, 56, 4, 6);
    } else {
      u8g2.drawFrame(2 + i * 6, 56, 4, 6);
    }
  }

  // Status text ben phai (5x7)
  u8g2.setFont(u8g2_font_5x7_tr);
  const char* status;
  if (sc == 0)      status = "Bat dau";
  else if (sc < 3)  status = "Do...";
  else if (sc < 5)  status = "Sap xong";
  else              status = "Stable";
  u8g2.drawStr(90, 62, status);
}

// =========================================================================
// P4 — COMPLETE (auto back to IDLE after 3s)
// =========================================================================
void showComplete(U8G2 &u8g2, const OledContext &ctx) {
  // Title (Vietnamese, co glyph check)
  u8g2.setFont(u8g2_font_unifont_t_vietnamese2);
  u8g2.setCursor(0, 10);
  u8g2.print("Hoàn thành");
  u8g2.drawHLine(0, 12, 128);

  // HUGE weight 2 decimal
  u8g2.setFont(u8g2_font_helvR24_tn);
  char wbuf[10];
  snprintf(wbuf, sizeof(wbuf), "%.2f", ctx.current_weight);
  int wbw = u8g2.getStrWidth(wbuf);
  int wx = (128 - wbw - 22) / 2;
  if (wx < 0) wx = 0;
  u8g2.drawStr(wx, 40, wbuf);

  // Unit
  u8g2.setFont(u8g2_font_7x13_mf);
  u8g2.drawStr(wx + wbw + 4, 40, "kg");

  // Dòng dưới: CHỈ nhắc bước xuống khi đứng quá lâu.
  // OLED không quan tâm đã lưu hay chưa (không hiển thị claim/saved status).
  u8g2.drawHLine(0, 50, 128);
  if (ctx.ask_stepoff) {
    u8g2.setFont(u8g2_font_unifont_t_vietnamese2);
    u8g2.setCursor(0, 62);
    u8g2.print("Moi buoc xuong");        // không dấu, vừa màn 128px
  }
}

// =========================================================================
// P2 — INFO (BT3 tap from IDLE)
// =========================================================================
void showInfo(U8G2 &u8g2, const OledContext &ctx) {
  // Top bar
  u8g2.setFont(u8g2_font_5x7_tr);
  u8g2.drawStr(0, 8, "< Info");
  drawWifiIcon(u8g2, 80, 9, ctx.wifi_connected, ctx.wifi_rssi);
  drawBatteryIcon(u8g2, 100, 9, ctx.battery_pct);
  u8g2.drawHLine(0, 12, 128);

  // 4 dong info (6x10 ASCII)
  u8g2.setFont(u8g2_font_6x10_tf);
  char buf[40];

  u8g2.setCursor(0, 24);
  u8g2.print("ID: ");
  u8g2.print(ctx.device_id ? ctx.device_id : "scale-xxxxxx");

  u8g2.setCursor(0, 34);
  u8g2.print("IP: ");
  if (ctx.wifi_connected) {
    u8g2.print(ctx.local_ip);
  } else {
    u8g2.print("--");
  }

  u8g2.setCursor(0, 44);
  snprintf(buf, sizeof(buf), "WiFi:%s",
           ctx.wifi_ssid ? ctx.wifi_ssid : "--");
  u8g2.print(buf);
  snprintf(buf, sizeof(buf), " %ddBm", ctx.wifi_rssi);
  u8g2.print(buf);

  // Uptime
  uint32_t sec = millis() / 1000;
  uint32_t d = sec / 86400;
  uint32_t h = (sec % 86400) / 3600;
  uint32_t m = (sec % 3600) / 60;
  u8g2.setCursor(0, 54);
  snprintf(buf, sizeof(buf), "Up: %ud %uh %um",
           (unsigned int)d, (unsigned int)h, (unsigned int)m);
  u8g2.print(buf);

  // Footer hint
  u8g2.drawHLine(0, 56, 128);
  u8g2.setFont(u8g2_font_5x7_tr);
  u8g2.drawStr(0, 64, "BT3 tap: Back");
  u8g2.drawStr(95, 64, "v0.3.0");
}

// =========================================================================
// P5 — AP_CONFIG (override khi vao AP mode)
// =========================================================================
void showAPConfig(U8G2 &u8g2, const OledContext &ctx) {
  u8g2.setFont(u8g2_font_6x12_tr);

  // Title
  u8g2.setCursor(0, 10);
  u8g2.print("--- Access Point ---");
  u8g2.drawHLine(0, 12, 128);

  // SSID + Pass + IP
  u8g2.setCursor(0, 26);
  u8g2.print("AP: ");
  u8g2.print(WiFi.softAPSSID());

  u8g2.setCursor(0, 38);
  u8g2.print("Pass: 12345678");

  u8g2.setCursor(0, 50);
  u8g2.print("IP: 192.168.4.1");

  // Footer Vietnamese
  u8g2.drawHLine(0, 53, 128);
  u8g2.setFont(u8g2_font_unifont_t_vietnamese2);
  u8g2.setCursor(0, 64);
  u8g2.print("Mở 192.168.4.1");
}

// =========================================================================
// BT3_HOLDING — giu BT3 de vao AP (progress 5s)
// =========================================================================
void showBT3Holding(U8G2 &u8g2, const OledContext &ctx) {
  u8g2.setFont(u8g2_font_unifont_t_vietnamese2);
  u8g2.setCursor(0, 14);
  u8g2.print("Giữ để vào AP...");
  u8g2.drawHLine(0, 18, 128);

  uint8_t filled = ctx.stable_count > 5 ? 5 : ctx.stable_count;  // 0..5 (~giay da giu)
  u8g2.drawFrame(4, 30, 100, 14);
  if (filled > 0) u8g2.drawBox(6, 32, filled * 19, 10);

  u8g2.setFont(u8g2_font_7x13B_mf);
  char buf[8];
  snprintf(buf, sizeof(buf), "%ds", 5 - filled);
  u8g2.drawStr(108, 41, buf);

  u8g2.setFont(u8g2_font_5x7_tr);
  u8g2.drawStr(0, 62, "Nha truoc 5s = huy");
}

// =========================================================================
// P6 — ERROR (override khi HX711/WiFi fail nghiem trong)
// =========================================================================
void showError(U8G2 &u8g2, const OledContext &ctx) {
  // Title (Vietnamese)
  u8g2.setFont(u8g2_font_unifont_t_vietnamese2);
  u8g2.setCursor(0, 12);
  u8g2.print("LỖI THIẾT BỊ");
  u8g2.drawHLine(0, 14, 128);

  // Ma loi
  u8g2.setFont(u8g2_font_7x13B_mf);
  u8g2.setCursor(0, 30);
  u8g2.print("Ma: ");
  u8g2.print(ctx.error_code ? ctx.error_code : "E??");

  // Message lookup theo code
  u8g2.setFont(u8g2_font_unifont_t_vietnamese2);
  const char* msg = "Lỗi không xác định";
  if (ctx.error_code) {
    if      (strstr(ctx.error_code, "E01")) msg = "Cảm biến HX711 lỗi";
    else if (strstr(ctx.error_code, "E02")) msg = "Mất kết nối WiFi";
    else if (strstr(ctx.error_code, "E03")) msg = "Mất kết nối server";
    else if (strstr(ctx.error_code, "E04")) msg = "Pin yếu, cắm sạc";
  }
  u8g2.setCursor(0, 46);
  u8g2.print(msg);

  // Footer
  u8g2.drawHLine(0, 53, 128);
  u8g2.setFont(u8g2_font_5x7_tr);
  u8g2.drawStr(0, 62, "Lien he admin");
}
