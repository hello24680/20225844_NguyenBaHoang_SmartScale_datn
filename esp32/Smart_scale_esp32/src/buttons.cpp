#include "buttons.h"
#include "constants.h"

static const uint32_t DEBOUNCE_MS = 50;

// BT2 — edge tap (giu nguyen model cu)
static bool bt2_last = HIGH;
static uint32_t bt2_last_change = 0;

// BT3 — press/hold/release model (de phan biet tap vs long-press 5s)
static uint32_t bt3_press_start = 0;
static bool bt3_long_fired = false;
static bool bt3_tap_event  = false;
static bool bt3_long_event = false;

void buttons_init() {
  pinMode(BT2_PIN, INPUT_PULLUP);
  pinMode(BT3_PIN, INPUT_PULLUP);
  bt2_last = digitalRead(BT2_PIN);
  Serial.println("[Buttons] BT2=IO32, BT3=IO33 (INPUT_PULLUP)");
}

static bool tapped_helper(int pin, bool &last, uint32_t &last_change) {
  bool now = digitalRead(pin);
  uint32_t t = millis();
  if (now != last && (t - last_change) > DEBOUNCE_MS) {
    last_change = t;
    bool was_release = (last == HIGH);
    last = now;
    return was_release && (now == LOW);
  }
  return false;
}

bool bt2_tapped() { return tapped_helper(BT2_PIN, bt2_last, bt2_last_change); }

// Goi moi loop(). Latch tap_event khi nha (<5s) va long_event khi giu du 5s.
void buttons_tick() {
  bool pressed = (digitalRead(BT3_PIN) == LOW);
  uint32_t now = millis();

  if (pressed && bt3_press_start == 0) {
    bt3_press_start = now;
    bt3_long_fired = false;
  } else if (pressed && !bt3_long_fired && (now - bt3_press_start >= BT3_LONGPRESS_MS)) {
    bt3_long_fired = true;
    bt3_long_event = true;                       // latch long-press
  } else if (!pressed && bt3_press_start != 0) {
    uint32_t held = now - bt3_press_start;
    if (!bt3_long_fired && held > DEBOUNCE_MS) {  // debounce: bo qua bounce <50ms
      bt3_tap_event = true;                       // tap = nha truoc 5s
    }
    bt3_press_start = 0;
  }
}

bool bt3_tapped()       { bool e = bt3_tap_event;  bt3_tap_event  = false; return e; }
bool bt3_long_pressed() { bool e = bt3_long_event; bt3_long_event = false; return e; }
uint32_t bt3_hold_ms()  { return bt3_press_start ? (millis() - bt3_press_start) : 0; }
