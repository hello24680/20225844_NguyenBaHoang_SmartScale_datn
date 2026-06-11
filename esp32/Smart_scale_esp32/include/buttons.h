// Buttons BT2 (IO32) + BT3 (IO33) — active LOW (INPUT_PULLUP), RTC GPIO (wake deep sleep duoc)
#ifndef BUTTONS_H
#define BUTTONS_H

#include <Arduino.h>

#define BT2_PIN 32   // IO32 — tap=toggle Online/Offline · giữ 5s=reboot mềm
#define BT3_PIN 33   // IO33 — "MENU" button (OLED page toggle)

void buttons_init();
void buttons_tick();        // goi moi loop() — cap nhat trang thai BT3 (press/hold/release)
bool bt3_tapped();          // tap = nha truoc BT3_LONGPRESS_MS; true 1 lan
bool bt3_long_pressed();    // true 1 lan khi giu BT3 >= BT3_LONGPRESS_MS
uint32_t bt3_hold_ms();     // thoi gian dang giu BT3 (0 neu nha) — cho OLED progress
bool bt2_tapped();          // tap = nhả trước BT2_LONGPRESS_MS; true 1 lần
bool bt2_long_pressed();    // true 1 lần khi giữ BT2 >= BT2_LONGPRESS_MS
uint32_t bt2_hold_ms();     // thời gian đang giữ BT2 (0 nếu nhả)

#endif
