#include "buttons.h"

static bool bt2_last = HIGH;
static bool bt3_last = HIGH;
static uint32_t bt2_last_change = 0;
static uint32_t bt3_last_change = 0;
static const uint32_t DEBOUNCE_MS = 50;

void buttons_init() {
  pinMode(BT2_PIN, INPUT_PULLUP);
  pinMode(BT3_PIN, INPUT_PULLUP);
  // Read initial state — tranh phat hien "press" gia khi vua boot
  bt2_last = digitalRead(BT2_PIN);
  bt3_last = digitalRead(BT3_PIN);
  Serial.println("[Buttons] BT2=IO32, BT3=IO33 (INPUT_PULLUP, debounce 50ms)");
}

static bool tapped_helper(int pin, bool &last, uint32_t &last_change) {
  bool now = digitalRead(pin);
  uint32_t t = millis();
  if (now != last && (t - last_change) > DEBOUNCE_MS) {
    last_change = t;
    bool was_release = (last == HIGH);
    last = now;
    // Edge HIGH->LOW = press start
    return was_release && (now == LOW);
  }
  return false;
}

bool bt3_tapped() { return tapped_helper(BT3_PIN, bt3_last, bt3_last_change); }
bool bt2_tapped() { return tapped_helper(BT2_PIN, bt2_last, bt2_last_change); }
