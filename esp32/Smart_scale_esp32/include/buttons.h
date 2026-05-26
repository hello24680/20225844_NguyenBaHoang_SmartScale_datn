/*
 * =====================================================================
 * Buttons - BT2 (IO32) + BT3 (IO33) tap detection
 * =====================================================================
 * Active LOW (INPUT_PULLUP). tapped() returns true ONCE per press edge.
 * Both pins are RTC GPIO -> co the wake ESP32 tu deep sleep (Phase 7+).
 */
#ifndef BUTTONS_H
#define BUTTONS_H

#include <Arduino.h>

#define BT2_PIN 32   // IO32 — "ACTION" button (force re-weigh / tare — Phase 6+)
#define BT3_PIN 33   // IO33 — "MENU" button (OLED page toggle)

void buttons_init();
bool bt3_tapped();   // edge-triggered, returns true once per press
bool bt2_tapped();   // edge-triggered, reserved future use

#endif
