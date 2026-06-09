/*
 * =====================================================================
 * OLED Screens - Pure render functions
 * =====================================================================
 * Each function: u8g2 buffer was cleared BEFORE call (in oled_display.cpp).
 * Function ONLY draws. sendBuffer() also handled by caller.
 */
#ifndef OLED_SCREENS_H
#define OLED_SCREENS_H

#include <U8g2lib.h>
#include "oled_display.h"  // for OledContext

void showWelcome  (U8G2 &u8g2, const OledContext &ctx);
void showIdle     (U8G2 &u8g2, const OledContext &ctx);
void showWeighing (U8G2 &u8g2, const OledContext &ctx);
void showComplete (U8G2 &u8g2, const OledContext &ctx);
void showInfo     (U8G2 &u8g2, const OledContext &ctx);
void showAPConfig   (U8G2 &u8g2, const OledContext &ctx);
void showBT3Holding (U8G2 &u8g2, const OledContext &ctx);
void showBT2Holding (U8G2 &u8g2, const OledContext &ctx);
void showError      (U8G2 &u8g2, const OledContext &ctx);

#endif
