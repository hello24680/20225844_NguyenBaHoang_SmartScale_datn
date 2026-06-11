# Kiểm thử đơn vị (Unit Test) — Smart Scale IoT

> Phạm vi: kiểm thử các **hàm/đơn vị nhỏ nhất** của từng phân hệ, độc lập với phần cứng và mạng.
> Dự án không dùng framework test tự động (firmware không có test runner, BE/FE chưa cấu hình jest/vitest) → các ca dưới đây chạy **thủ công** bằng Node REPL/script, Serial monitor hoặc DevTools console. Cột *Kết quả* điền khi chạy: ✅ Pass / ❌ Fail (kèm ghi chú).

## 1. ESP32 Firmware (chạy qua Serial monitor @115200, cân để bàn)

| Mã | Đơn vị | Kịch bản | Đầu vào / thao tác | Kỳ vọng | Kết quả |
|----|--------|----------|--------------------|---------|---------|
| U-FW-01 | `scale_tare()` | Lấy mốc 0 khi cân rỗng | Cân rỗng, gõ lệnh tare (hoặc reboot) | Số đọc sau tare ≈ 0.00 (±0.05 kg) | |
| U-FW-02 | `scale_apply_offset()` | Offset là "trim" cộng lên mốc tare | Đặt offset qua FE/NVS rồi tare lại | Số đọc = 0 + trim; trim không mất sau re-tare | |
| U-FW-03 | `scale_get_weight_n()` | Trung bình n mẫu ổn định | Đặt vật chuẩn (vd 5 kg) | Sai số ≤ 1% so với khối lượng chuẩn | |
| U-FW-04 | `buffer_append()` | Ghi 1 record offline | Ngắt MQTT, cân 1 lượt | Serial báo ghi buffer OK; `buffer_pending()` tăng 1 | |
| U-FW-05 | `buffer_replay_tick()` | Replay FIFO có throttle | Nối lại MQTT sau U-FW-04 | Gửi lại đúng thứ tự, cách nhau ≥150 ms, pending về 0 | |
| U-FW-06 | `buttons` (tick/tap/long) | Phân biệt tap và giữ | Tap BT2 nhanh; giữ BT2 5s | Tap → toggle online/offline; giữ đủ 5s → reboot; nhả sớm → huỷ | |
| U-FW-07 | Debounce nút | Chống rung phím | Bấm nhả rất nhanh nhiều lần | Không sinh sự kiện ảo (tap < 50 ms bị bỏ) | |
| U-FW-08 | `vnDraw()` | Chữ tiếng Việt có dấu trên OLED | Vào các màn có chữ "Giữ để khởi động", "Mời bước xuống" | Dấu hiển thị đủ glyph, không "sọc" | |

## 2. Backend (chạy bằng `node -e` từ thư mục `smart-scale-iot/BE`, cần `.env`)

| Mã | Đơn vị | Kịch bản | Cách chạy (ví dụ) | Kỳ vọng | Kết quả |
|----|--------|----------|-------------------|---------|---------|
| U-BE-01 | `lib/password.js` | Hash + verify round-trip (có pepper) | `node -e "const p=require('./src/lib/password');p.hashPassword('abc123').then(h=>p.verifyPassword('abc123',h)).then(console.log)"` | In `true` | |
| U-BE-02 | `lib/password.js` | Sai mật khẩu → false | Như trên nhưng verify `'sai'` | In `false` | |
| U-BE-03 | `utils/maskEmail.js` | Che email | `node -e "console.log(require('./src/utils/maskEmail')('abcdef@gmail.com'))"` | Dạng `ab****@gmail.com` (giữ ký tự đầu, che giữa) | |
| U-BE-04 | `utils/generateSecret.js` | Sinh secret ngẫu nhiên | Gọi 2 lần liên tiếp | 2 giá trị khác nhau, đúng độ dài | |
| U-BE-05 | `lib/rateLimiter.js` | Chặn gọi dồn dập | Gọi cùng key 2 lần liền | Lần 1 cho qua, lần 2 bị chặn trong cửa sổ throttle | |
| U-BE-06 | `claimService.reserve` | Vé giữ chỗ TTL 30s | Reserve rồi đọc bảng `claim_tickets` | Vé có `expires_at` ≈ now+30s; cùng user reserve lại → upsert (vẫn 1 dòng) | |
| U-BE-07 | `handlers.handleWeight` | Chống trùng replay theo `seq` | Gọi 2 lần cùng `{deviceId, seq}` | Chỉ 1 record trong DB (upsert bỏ qua lần 2) | |
| U-BE-08 | `handlers.handleWeight` | `offlineSec` backdate | Gửi `offlineSec: 3600` | `timestamp` của record lùi ~1 giờ so với hiện tại | |
| U-BE-09 | JWT middleware | Token sai/thiếu | Gọi API có auth với token rác | HTTP 401, không crash | |

## 3. Frontend (chạy trong DevTools console của `npm run dev`, hoặc `node` với ESM)

| Mã | Đơn vị | Kịch bản | Đầu vào | Kỳ vọng | Kết quả |
|----|--------|----------|---------|---------|---------|
| U-FE-01 | `convertWeightUnit()` | kg → lbs | `(70, 'kg', 'lbs')` | ≈ 154.32 | |
| U-FE-02 | `convertWeightUnit()` | Cùng đơn vị | `(70, 'kg', 'kg')` | 70 (trả nguyên) | |
| U-FE-03 | `formatWeight()` | Làm tròn 2 chữ số | `(61.9345)` | `'61.93'` | |
| U-FE-04 | `filterRealWeighIns()` | Lọc lượt cân rác theo median | Mảng có lượt 2 kg lẫn các lượt ~60 kg | Lượt 2 kg bị loại (<50% median) | |
| U-FE-05 | `theme.applyTheme()` | Áp class dark | `applyTheme('dark')` | `<html>` có class `dark`; trả `'dark'` | |
| U-FE-06 | i18n `t()` | Fallback vi → en → key | Key chỉ có en; key không tồn tại | Trả bản en; trả nguyên key | |
| U-FE-07 | `apiClient` unwrap | BE trả `{success:false}` | Mock response lỗi | Throw Error có `message` từ BE | |
| U-FE-08 | Phrase xoá tài khoản | So khớp chính xác (case-sensitive) | Gõ thiếu chữ hoa "Tài" | Nút Xoá vẫn disabled; gõ đúng → enabled | |

## Ghi chú
- Các ca U-BE-06/07/08 chạm DB thật (`scale_hoangnb`) — chạy xong nên xoá record/vé test tạo ra.
- Nếu sau này thêm framework test (jest/vitest/PlatformIO unity), chuyển các ca trên thành test tự động theo đúng mã TC.
