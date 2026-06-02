#include "buttons.h"
#include "constants.h"

static const uint32_t DEBOUNCE_MS = 50;

// Trạng thái press/hold/release cho 1 nút (C-style struct + free functions)
struct BtnState {
  uint8_t  pin;
  uint32_t longpress_ms;
  uint32_t press_start;
  bool     long_fired;
  bool     tap_event;
  bool     long_event;
};

static BtnState bt2 = { BT2_PIN, BT2_LONGPRESS_MS, 0, false, false, false };
static BtnState bt3 = { BT3_PIN, BT3_LONGPRESS_MS, 0, false, false, false };

void buttons_init() {
  pinMode(BT2_PIN, INPUT_PULLUP);
  pinMode(BT3_PIN, INPUT_PULLUP);
  Serial.println("[Buttons] BT2=IO32, BT3=IO33 (INPUT_PULLUP)");
}

// Latch tap_event khi nhả (<longpress) và long_event khi giữ đủ longpress
static void tick_btn(BtnState &b) {
  bool pressed = (digitalRead(b.pin) == LOW);
  uint32_t now = millis();

  if (pressed && b.press_start == 0) {
    b.press_start = now;
    b.long_fired = false;
  } else if (pressed && !b.long_fired && (now - b.press_start >= b.longpress_ms)) {
    b.long_fired = true;
    b.long_event = true;                          // latch long-press
  } else if (!pressed && b.press_start != 0) {
    uint32_t held = now - b.press_start;
    if (!b.long_fired && held > DEBOUNCE_MS) b.tap_event = true;  // tap = nhả trước longpress
    b.press_start = 0;
  }
}

void buttons_tick() {
  tick_btn(bt2);
  tick_btn(bt3);
}

bool bt2_tapped()       { bool e = bt2.tap_event;  bt2.tap_event  = false; return e; }
bool bt2_long_pressed() { bool e = bt2.long_event; bt2.long_event = false; return e; }
uint32_t bt2_hold_ms()  { return bt2.press_start ? (millis() - bt2.press_start) : 0; }

bool bt3_tapped()       { bool e = bt3.tap_event;  bt3.tap_event  = false; return e; }
bool bt3_long_pressed() { bool e = bt3.long_event; bt3.long_event = false; return e; }
uint32_t bt3_hold_ms()  { return bt3.press_start ? (millis() - bt3.press_start) : 0; }
