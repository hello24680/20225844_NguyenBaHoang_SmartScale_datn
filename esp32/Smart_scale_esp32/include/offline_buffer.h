#ifndef OFFLINE_BUFFER_H
#define OFFLINE_BUFFER_H

#include <Arduino.h>

// Khởi tạo: validate + recover /buffer.jsonl (LittleFS đã mount ở setup()).
void buffer_init();

// Ghi 1 phép cân offline vào buffer. Trả false nếu ghi lỗi. Gọi khi MQTT offline.
bool buffer_append(float weight, const char* status);

// Gửi lại 1 record/lần (FIFO, throttle) khi MQTT online. Gọi trong loop().
void buffer_replay_tick();

// Số record chưa gửi (cho OLED + acceptance).
int buffer_pending();

#endif // OFFLINE_BUFFER_H
