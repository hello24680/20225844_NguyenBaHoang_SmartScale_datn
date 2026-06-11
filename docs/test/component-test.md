# Kiểm thử thành phần (Component Test) — Smart Scale IoT

> Phạm vi: kiểm thử **từng khối hệ thống độc lập** (ESP32 / Backend / Frontend), khối khác được giả lập hoặc chạy tối thiểu. Mục tiêu: chứng minh mỗi thành phần đúng đặc tả riêng trước khi ghép end-to-end.
> Cột *Kết quả*: ✅ Pass / ❌ Fail (kèm ghi chú).
>
> **Lần chạy 10/06/2026:** khối Backend chạy tự động bằng script node (REST qua fetch + ESP32 GIẢ LẬP bằng MQTT publish thật tới mqtt.toolhub.app) — **29/30 assertion PASS** cho 11/13 ca (C-BE-02, C-BE-12 cần hộp thư thật nên chưa chạy); 1 assertion lệch do kỳ vọng 200 trong khi API trả **202 Accepted** (đúng thiết kế — đã sửa swagger). Khối ESP32 + FE chờ chạy tay (phần cứng/trình duyệt).

## 1. ESP32 (độc lập — chỉ cần cân + nguồn; MQTT/WiFi tuỳ ca)

**Chuẩn bị:** nạp firmware + `pio run -t uploadfs` (trang portal); Serial monitor 115200.

| Mã | Khối | Kịch bản | Các bước | Kỳ vọng | Kết quả |
|----|------|----------|----------|---------|---------|
| C-FW-01 | Boot | Khởi động sạch | Cấp nguồn khi cân rỗng trên sàn | OLED Welcome → IDLE; boot tare tự chạy; số đọc ≈ 0 | ⏳ chờ phần cứng |
| C-FW-02 | Auto-detect | Cân tự động | Bước lên cân, đứng yên | IDLE → SETTLING → COMPLETE; số chốt khi ổn định (5 mẫu trong band 0.05) | ⏳ chờ phần cứng |
| C-FW-03 | Auto-detect | Lần cân ĐẦU sau boot | Boot xong cân ngay 1 vật đã biết | Đúng ngay lần 1 (không lệch baseline) | ⏳ chờ phần cứng |
| C-FW-04 | Recovery | Kẹt COMPLETE do tải kết cấu | Bật nguồn trước → đặt cân xuống sàn (nhảy ~1.5 kg) | Sau ~25 s tự re-tare → về IDLE, cân lại được | ⏳ chờ phần cứng |
| C-FW-05 | Stepoff | Reset sau khi cân | Bước xuống sau COMPLETE | Giữ <0.25 kg đủ 1.5 s → re-tare → IDLE | ⏳ chờ phần cứng |
| C-FW-06 | OLED | Đủ các màn | Lần lượt: idle/cân/hoàn thành/giữ BT2/giữ BT3/info/AP | Mỗi trạng thái đúng màn, chữ Việt rõ | ⏳ chờ phần cứng |
| C-FW-07 | BT2 | Toggle online/offline | Tap BT2 khi online / khi offline | Chuyển trạng thái thật (ngắt/nối WiFi); OLED hiện "OFFLINE (BT2)" | ⏳ chờ phần cứng |
| C-FW-08 | BT2 | Giữ 5 s reboot | Giữ BT2: màn "Giữ để khởi động" + thanh chạy | Nhả <5 s → huỷ; đủ 5 s → reboot | ⏳ chờ phần cứng |
| C-FW-09 | BT3 | AP config | Giữ BT3 5 s → nối WiFi `SmartScale-XXXX`/12345678 → mở 192.168.4.1 | Portal hiện; lưu WiFi mới → reboot nối STA; tap BT3 → thoát AP | ⏳ chờ phần cứng |
| C-FW-10 | Offline buffer | Mất mạng vẫn cân | Tắt WiFi/broker, cân 3 lượt | 3 record vào buffer (LittleFS), OLED hiện số lượt chờ | ⏳ chờ phần cứng |
| C-FW-11 | WiFi mất giữa chừng | Tự retry rồi offline | Tắt router khi đang online | Retry ~2.5 phút → OFFLINE; bật router → tự nối lại | ⏳ chờ phần cứng |
| C-FW-12 | Lỗi cảm biến | E01 HX711 | Rút dây DT/SCK của HX711 ~15 s | Màn lỗi E01 hiện (không false-positive khi chỉ chớp) | ⏳ chờ phần cứng |

## 2. Backend (độc lập — BE + PostgreSQL + broker; ESP32 giả lập bằng `mosquitto_pub`)

**Chuẩn bị:** `npm run dev` + `npm run dev:worker`; `.env` đủ; lệnh giả lập ESP32:
`mosquitto_pub -h mqtt.toolhub.app -p 1883 -u <user> -P <pass> -t "scale_v1/<deviceId>/data" -m '<json>'`

| Mã | Khối | Kịch bản | Các bước | Kỳ vọng | Kết quả |
|----|------|----------|----------|---------|---------|
| C-BE-01 | Auth | Đăng ký/đăng nhập | POST `/api/v1/auth/register` rồi `/login` | 200 + `{token, user}`; sai pass → 401 | ✅ Pass (10/06) |
| C-BE-02 | Auth | OTP quên mật khẩu | POST `/forgot-password` → check mail → `/verify-reset-code` → `/reset-password` | Mã 4 số về email, hết hạn 5 phút, đổi được mật khẩu | ⏳ cần hộp thư thật |
| C-BE-03 | Worker | type `weight` (live) | Publish `{"type":"weight","deviceId":"...","weight":61.9,"weightStatus":"stable"}` | Record mới trong `weight_records`, userId=null (guest) | ✅ Pass (10/06) |
| C-BE-04 | Worker | type `weight` (replay, seq) | Publish 2 lần cùng `seq` + `offlineSec` | 1 record duy nhất, timestamp lùi đúng | ✅ Pass (10/06) |
| C-BE-05 | Worker | `heartbeat` | Publish `{"type":"heartbeat","deviceId":"...","rssi":-55,"uptime":600}` | `devices.last_seen/rssi/uptime_sec` cập nhật, status=online | ✅ Pass (10/06) |
| C-BE-06 | Worker | `config_ack` / `wifi_ack` fail | Publish ack success=false kèm reason | Pending clear, `wifi_sync_failed=true`, có dòng `device_logs` | ✅ Pass (10/06) |
| C-BE-07 | Weights API | Phân quyền dữ liệu | GET `/weights` bằng token user vs admin | User chỉ thấy của mình; admin thấy tất cả | ✅ Pass (10/06) |
| C-BE-08 | Claim API | Reserve/cancel/status | POST `/claim/reserve` → GET `/claim/status` → DELETE `/claim/reserve` | Vé 30s; busy khi user khác giữ (409); cancel xoá vé | ✅ Pass (10/06) |
| C-BE-09 | Admin API | Quyền admin | Gọi `/admin/stats/overview` bằng token user thường | 403; bằng admin → 200 đủ KPI | ✅ Pass (10/06) |
| C-BE-10 | Admin → MQTT | update_config publish | POST `/admin/devices/:id/config` (đổi caliFactor) | DB lưu + cmd xuất hiện trên topic `scale_v1/{id}/cmd` (sub bằng mosquitto_sub) | ✅ Pass (10/06) — trả 202 Accepted |
| C-BE-11 | Public board | Không cần auth | GET `/public/board/recent` không token | 200, chỉ field ẩn danh (id/weight/status/timestamp) | ✅ Pass (10/06) |
| C-BE-12 | Email cân | Notify throttle | 2 record stable cùng user trong <2 phút | Chỉ 1 email gửi (throttle 1/2′/user) | ⏳ cần hộp thư thật |
| C-BE-13 | Xoá tài khoản | DELETE `/users/me` | Gọi với token user có record | User+info+vé xoá; `weight_records.user_id` → NULL (giữ làm guest) | ✅ Pass (10/06) |

## 3. Frontend (độc lập — FE dev + BE local; không cần cân thật)

**Chuẩn bị:** `npm run dev` (FE) trỏ `VITE_API_URL` về BE local; tài khoản seed admin/user.

| Mã | Khối | Kịch bản | Các bước | Kỳ vọng | Kết quả |
|----|------|----------|----------|---------|---------|
| C-FE-01 | Login | Đăng nhập + remember | Login với "Ghi nhớ" bật/tắt | Bật: token ở localStorage (sống qua đóng browser); tắt: sessionStorage | ⏳ chờ trình duyệt |
| C-FE-02 | Trang auth | Bố cục + điều hướng | /login /register /forgot-password /reset-password | Card canh giữa màn hình; link qua lại đúng | ⏳ chờ trình duyệt |
| C-FE-03 | Dashboard | Dữ liệu + làm mới | Mở dashboard, bấm Làm mới | Số mới nhất + biểu đồ 7/30/90 ngày; poll 60 s | ⏳ chờ trình duyệt |
| C-FE-04 | History | Lọc + phân trang | Lọc khoảng ngày/trạng thái/tìm kiếm | Kết quả đúng bộ lọc, nút xoá lọc hoạt động | ⏳ chờ trình duyệt |
| C-FE-05 | Profile | Sửa hồ sơ + avatar | Đổi tên, upload avatar/cover | Lưu OK (toast), reload còn nguyên | ⏳ chờ trình duyệt |
| C-FE-06 | Settings | Theme + ngôn ngữ + đơn vị | Đổi dark/light/system, EN↔VI, kg↔lb | Áp ngay toàn app, persist sau reload | ⏳ chờ trình duyệt |
| C-FE-07 | Settings | Xoá tài khoản bằng câu | Gõ sai/đúng "Xóa tất cả thông tin Tài khoản"; thử dán | Sai → nút khoá; dán bị chặn; đúng → xoá + logout | ⏳ chờ trình duyệt |
| C-FE-08 | Admin | Analytics + device settings | Vào /admin/analytics, /admin/devices bằng admin | KPI/biểu đồ/health đúng; user thường không thấy menu admin | ⏳ chờ trình duyệt |
| C-FE-09 | Claim | Quét QR giữ chỗ | Mở trang claim từ QR, bấm giữ chỗ | Đếm ngược 30 s; huỷ được; user khác thấy busy | ⏳ chờ trình duyệt |
| C-FE-10 | Board TV | /board công khai | Mở /board chưa đăng nhập, bấm "Toàn màn hình" ở /login | Bảng N lượt mới nhất tự cập nhật, fullscreen OK | ⏳ chờ trình duyệt |
| C-FE-11 | Robust | BE tắt / route sai | Tắt BE rồi thao tác; vào URL bậy | Báo lỗi nhẹ nhàng (không màn trắng); 404 page cho route sai | ⏳ chờ trình duyệt |
| C-FE-12 | i18n | Phủ bản dịch | Duyệt nhanh mọi trang ở cả EN và VI | Không key thô (dạng `area.name`) lọt ra giao diện | ⏳ chờ trình duyệt |