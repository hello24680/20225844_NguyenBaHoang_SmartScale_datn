/*
 * =====================================================================
 * ESP32 Smart Scale - Hardware Constants (TEMPLATE)
 * =====================================================================
 * SETUP: copy file này thành `constants.h` rồi điền WiFi + MQTT credentials thật:
 *     cp include/constants.example.h include/constants.h
 * `constants.h` đã được .gitignore (chứa mật khẩu) → KHÔNG commit.
 * =====================================================================
 */

#ifndef CONSTANTS_H
#define CONSTANTS_H

// ===== HX711 LOAD CELL PINS =====
// Hardware schematic (ESP32-WROOM-32):
//   DT       -> GPIO 25
//   SCK      -> GPIO 26
//   PW_HX711 -> GPIO 4  (HIGH = power on HX711, LOW = sleep)
//
// Note: GPIO 5 is a strapping pin (affects SDIO boot mode) so the power-enable
// line uses GPIO 4 instead. HX711 + 4 loadcells draw ~5 mA, well under the
// 20 mA per-pin ESP32 limit.
#define HX711_DOUT_PIN      25      // Data pin from HX711
#define HX711_SCK_PIN       26      // Clock pin to HX711
#define HX711_PWR_PIN       4       // Power-enable pin (HIGH = on, LOW = sleep)

// ===== OLED DISPLAY I2C =====
// Hardware verified 25/05/2026: chip SH1106 1.3" (chip family SH110X), 128x64.
// Driven by U8g2 lib via U8G2_SH1106_128X64_NONAME_F_HW_I2C constructor.
#define OLED_SDA_PIN        21      // I2C Data pin
#define OLED_SCL_PIN        22      // I2C Clock pin
#define OLED_ADDRESS        0x3C    // I2C address (0x78 8-bit = 0x3C 7-bit; try 0x3D if not working)
#define OLED_RESET          -1      // Reset pin (-1 if not used)
#define SCREEN_WIDTH        128     // OLED display width in pixels
#define SCREEN_HEIGHT       64      // OLED display height in pixels

// ===== SCALE CALIBRATION =====
// #define CALIBRATION_FACTOR  19676.0f    // HX711 calibration factor for 200kg load cell
// #define CALIBRATION_FACTOR  500.0f    // HX711 calibration factor for 200kg load cell
#define CALIBRATION_FACTOR  20498.12f

// ===== WIFI FALLBACK CONFIGURATION =====
// Used when WiFi config fails or as backup. ĐIỀN WiFi của bạn:
#define DEFAULT_WIFI_SSID       "YOUR_WIFI_SSID"       // <-- điền SSID
#define DEFAULT_WIFI_PASSWORD   "YOUR_WIFI_PASSWORD"   // <-- điền mật khẩu WiFi

// ===== MQTT BROKER CONFIGURATION =====
#define MQTT_BROKER             "mqtt.toolhub.app"     // broker host
#define MQTT_PORT               1883                   // MQTT port (1883 for non-SSL)
#define MQTT_USERNAME           "YOUR_MQTT_USERNAME"   // <-- điền username MQTT
#define MQTT_PASSWORD           "YOUR_MQTT_PASSWORD"   // <-- điền mật khẩu MQTT

// ===== WEIGHING SETTINGS =====
#define TARE_COUNTDOWN_SEC  5           // Countdown time for user to clear scale (5 seconds)
#define WEIGHT_SAMPLES      10          // Number of samples to average for each reading (increased for stability)
#define STABILIZATION_TIME  3000        // Time to wait for scale stabilization after placing item (ms)

// ===== AUTO-DETECT WEIGHING (F-CORE-01) =====
#define WEIGHT_THRESHOLD_KG    0.5f     // ngưỡng phát hiện có vật/người (cũng = MIN hợp lệ)
#define NOISE_BAND_KG          0.05f    // |delta| 2 mẫu liên tiếp <= đây => coi là ổn định
#define STABLE_COUNT           5        // số mẫu liên tiếp trong band -> chốt số
#define POLL_INTERVAL_MS       150      // giãn cách poll khi IDLE/SETTLING/COMPLETE
#define MAX_SETTLE_MS          8000     // quá hạn chưa ổn -> publish "unstable"
#define STEPOFF_THRESHOLD_KG   0.25f    // < ngưỡng này coi như đã bước xuống
#define STEPOFF_DEBOUNCE_MS    1500     // giữ gần-0 đủ lâu mới reset/re-zero
#define OCCUPIED_PROMPT_MS     60000    // 1 phút đứng yên -> OLED nhắc bước xuống
#define MAX_REASONABLE_KG      250.0f   // vượt -> reject (vật rơi/sự cố)
#define IDLE_REZERO_MS         30000    // idle drift gần-0 kéo dài -> tự tare lại
#define BT2_LONGPRESS_MS       3000     // giữ BT2 = tare

// ===== WIFI / AP / OFFLINE TIMINGS =====
#define STA_CONNECT_TIMEOUT_MS      15000   // STA first-try timeout
#define DEFAULT_CONNECT_TIMEOUT_MS  10000   // fallback DEFAULT_WIFI (dev)
#define STA_RECONNECT_TIMEOUT_MS    150000  // mất mạng: retry 2.5' rồi OFFLINE
#define AP_TIMEOUT_MS               300000  // AP: 5' không cấu hình → reboot
#define BT3_LONGPRESS_MS            5000    // giữ BT3 5s → AP
#define ENABLE_DEFAULT_WIFI         1       // 1=dev (dùng DEFAULT_WIFI), 0=production

// ===== OFFLINE BUFFER (F-WIFI-04) =====
#define MAX_BUFFER_RECORDS   100     // record offline tối đa (đầy → drop oldest)
#define REPLAY_THROTTLE_MS   150     // giãn cách gửi lại mỗi record khi replay (ms)

#endif
