/*
 * Offline weight buffer (F-WIFI-04)
 * - Append khi mất MQTT → /buffer.jsonl (LittleFS), mỗi dòng 1 JSON record.
 * - Replay FIFO khi MQTT online → mqtt_publish_weight_buffered (QoS0 + bool check).
 * - Checkpoint seq/sent trong NVS (namespace "scale_buf"): seq=id kế tiếp, sent=seq cao nhất đã gửi.
 * - Invariant: dòng sent (seq<=sent) là prefix, dòng chưa gửi (seq>sent) là suffix (vì append tăng seq, replay tiến sent từ thấp lên).
 * - Append chỉ chạy offline, replay chỉ chạy online → không đua ghi.
 * - KHÔNG thread-safe (dùng static) — an toàn vì chỉ gọi từ main loop (single-threaded).
 * - Reboot giữa lúc append có thể tạo "gap" seq (record đó mất) — chấp nhận, vô hại cho dedup.
 */
#include "offline_buffer.h"
#include "constants.h"
#include "mqtt_client.h"
#include <LittleFS.h>
#include <Preferences.h>
#include <ArduinoJson.h>

static const char* BUF_FILE = "/buffer.jsonl";
static const char* BUF_TMP  = "/buffer.tmp";
static const char* BUF_NS   = "scale_buf";

static Preferences bufPrefs;
static int g_pending = 0;   // cache số record chưa gửi (seq > sent)

// ---- NVS helpers (uint32) ----
static uint32_t nvs_get_u32(const char* key) {
  bufPrefs.begin(BUF_NS, true);
  uint32_t v = bufPrefs.getULong(key, 0);
  bufPrefs.end();
  return v;
}
static void nvs_put_u32(const char* key, uint32_t v) {
  bufPrefs.begin(BUF_NS, false);
  bufPrefs.putULong(key, v);
  bufPrefs.end();
}

// Viết lại file: chỉ giữ dòng JSON hợp lệ có seq > sentSeq (bỏ dòng đã gửi + dòng rách),
// nếu số dòng chưa gửi > keepMax thì bỏ bớt dòng cũ nhất (seq nhỏ nhất). Atomic: temp + rename.
// Cập nhật g_pending = số dòng còn lại. (2-pass streaming, không giữ mảng RAM.)
static void compact(uint32_t sentSeq, int keepMax) {
  if (!LittleFS.exists(BUF_FILE)) { g_pending = 0; return; }

  // Pass 1: đếm dòng chưa gửi
  int unsent = 0;
  {
    File f = LittleFS.open(BUF_FILE, "r");
    if (!f) { g_pending = 0; return; }
    while (f.available()) {
      String line = f.readStringUntil('\n'); line.trim();
      if (line.length() == 0) continue;
      StaticJsonDocument<192> doc;
      if (deserializeJson(doc, line)) continue;
      if (((uint32_t)(doc["seq"] | 0)) > sentSeq) unsent++;
    }
    f.close();
  }
  int skipFront = (unsent > keepMax) ? (unsent - keepMax) : 0;

  // Pass 2: stream sang tmp, bỏ dòng đã gửi + skipFront dòng cũ nhất
  File in  = LittleFS.open(BUF_FILE, "r");
  File out = LittleFS.open(BUF_TMP, "w");
  if (!in || !out) { if (in) in.close(); if (out) out.close(); return; }
  int seen = 0, written = 0;
  while (in.available()) {
    String line = in.readStringUntil('\n'); line.trim();
    if (line.length() == 0) continue;
    StaticJsonDocument<192> doc;
    if (deserializeJson(doc, line)) continue;
    if (((uint32_t)(doc["seq"] | 0)) <= sentSeq) continue;  // đã gửi → bỏ
    if (seen++ < skipFront) continue;                        // drop oldest
    out.print(line); out.print('\n'); written++;
  }
  out.flush(); out.close(); in.close();
  LittleFS.remove(BUF_FILE);
  LittleFS.rename(BUF_TMP, BUF_FILE);
  g_pending = written;
}

void buffer_init() {
  // LittleFS đã mount trong setup() (main.cpp). Recover + cập nhật g_pending.
  uint32_t sent = nvs_get_u32("sent");
  compact(sent, MAX_BUFFER_RECORDS);   // bỏ dòng rách/đã gửi, cắt nếu quá cap
  Serial.printf("[Buffer] init: pending=%d, LittleFS %u/%u bytes\n",
                g_pending, (unsigned)LittleFS.usedBytes(), (unsigned)LittleFS.totalBytes());
}

bool buffer_append(float weight, const char* status) {
  // 1. Reserve seq (tăng trước → ghi fail chỉ thủng 1 số, tránh tái dùng seq gây trùng giả)
  uint32_t seq = nvs_get_u32("seq");
  nvs_put_u32("seq", seq + 1);

  // 2. Nếu đầy thì compact (drop oldest), chừa chỗ cho 1 dòng mới
  if (g_pending >= MAX_BUFFER_RECORDS) {
    compact(nvs_get_u32("sent"), MAX_BUFFER_RECORDS - 1);
  }

  // 3. Append 1 dòng JSON
  File f = LittleFS.open(BUF_FILE, "a");
  if (!f) { Serial.println("[Buffer] append: open fail"); return false; }
  StaticJsonDocument<192> doc;
  doc["seq"] = seq;
  doc["ms"]  = (uint32_t)millis();
  doc["w"]   = serialized(String(weight, 3));   // số 3 chữ số thập phân
  doc["st"]  = status;
  String line; serializeJson(doc, line);
  f.print(line); f.print('\n');
  f.flush(); f.close();
  g_pending++;
  Serial.printf("[Buffer] append seq=%u w=%.3f (pending=%d)\n", seq, weight, g_pending);
  return true;
}

void buffer_replay_tick() {
  if (g_pending <= 0) return;
  if (!mqtt_is_connected()) return;

  static uint32_t lastReplay = 0;
  uint32_t now = millis();
  if (now - lastReplay < REPLAY_THROTTLE_MS) return;
  lastReplay = now;

  if (!LittleFS.exists(BUF_FILE)) { g_pending = 0; return; }
  uint32_t sent = nvs_get_u32("sent");

  // Tìm record chưa gửi đầu tiên (seq > sent, nhỏ nhất = dòng đầu của suffix)
  File f = LittleFS.open(BUF_FILE, "r");
  if (!f) return;
  bool found = false;
  uint32_t rseq = 0, rms = 0; float rw = 0; String rst = "stable";
  while (f.available()) {
    String line = f.readStringUntil('\n'); line.trim();
    if (line.length() == 0) continue;
    StaticJsonDocument<192> doc;
    if (deserializeJson(doc, line)) continue;
    uint32_t s = doc["seq"] | 0;
    if (s <= sent) continue;
    rseq = s; rms = doc["ms"] | 0; rw = doc["w"] | 0.0f;
    rst = String((const char*)(doc["st"] | "stable"));
    found = true; break;
  }
  f.close();

  if (!found) {                      // hết record chưa gửi → xoá file (đang online, không append đồng thời)
    LittleFS.remove(BUF_FILE);
    g_pending = 0;
    Serial.println("[Buffer] replay done, file cleared");
    return;
  }

  // offlineSec an toàn reboot/wrap: nếu rms > now (đã reboot, millis reset) → 0
  uint32_t offlineSec = (rms > now) ? 0 : (now - rms) / 1000;

  if (mqtt_publish_weight_buffered(rw, rst.c_str(), offlineSec, rseq)) {
    nvs_put_u32("sent", rseq);
    if (g_pending > 0) g_pending--;
    Serial.printf("[Buffer] replayed seq=%u w=%.3f offlineSec=%u (pending=%d)\n",
                  rseq, rw, offlineSec, g_pending);
    if (g_pending == 0) {            // gửi hết → dọn file ngay (đang online, không append đồng thời)
      LittleFS.remove(BUF_FILE);
      Serial.println("[Buffer] replay done, file cleared");
    }
  } else {
    Serial.println("[Buffer] replay publish fail, retry next tick");
  }
}

int buffer_pending() { return g_pending; }
