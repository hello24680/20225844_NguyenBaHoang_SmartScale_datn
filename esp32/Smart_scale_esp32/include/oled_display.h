/*
 * =====================================================================
 * OLED Display Module - Header
 * =====================================================================
 * Functions-based SSD1306 OLED display management
 * Handles UI rendering and display updates
 */

#ifndef OLED_DISPLAY_H
#define OLED_DISPLAY_H

#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include "constants.h"

// Pick the driver + matching color macros based on the USE_SH1106 switch
// in constants.h. Both drivers share the Adafruit_GFX drawing API, so the
// rendering code below is identical for either chip.
#ifdef USE_SH1106
  #include <Adafruit_SH110X.h>
  typedef Adafruit_SH1106G OledDisplay;
  #define OLED_WHITE SH110X_WHITE
  #define OLED_BLACK SH110X_BLACK
#else
  #include <Adafruit_SSD1306.h>
  typedef Adafruit_SSD1306 OledDisplay;
  #define OLED_WHITE SSD1306_WHITE
  #define OLED_BLACK SSD1306_BLACK
#endif

// Initialize the display
bool oled_init();

// Show splash screen
void oled_show_splash();

// Show countdown message (for tare countdown)
void oled_show_countdown(int seconds);

// Display weight on OLED
void oled_show_weight(float weight);

// Show a message
void oled_show_message(const char* message);

// Clear display
void oled_clear();

#endif // OLED_DISPLAY_H
