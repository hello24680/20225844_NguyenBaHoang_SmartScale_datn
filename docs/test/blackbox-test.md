# Kiểm thử hộp đen (Black-box) — Smart Scale IoT

> Kỹ thuật: **phân vùng tương đương** (equivalence partitioning) + **giá trị biên** (boundary value analysis) — ca test thiết kế CHỈ từ đặc tả (swagger + spec chức năng), không nhìn code. Chạy thẳng vào **hệ thống production** `https://api.toolhub.app/scale/api/v1` + MQTT broker thật → đồng thời kiểm chứng cả tầng deploy (nginx, PM2, worker).
>
> **Cách chạy:** `node docs/test/scripts/bb-api.test.cjs` (từ thư mục gốc repo; cần mạng + `BE/.env`). Dữ liệu test riêng (`bbdev*`, `bb-*@example.test`) — **tự dọn** khi xong, không đụng dữ liệu thật.
>
> **Lần chạy 12/06/2026: 32/33 PASS — 1 FAIL là lỗi thật tìm được (BB-05, xem cuối file).**

## 1. Đăng ký `POST /auth/register` — biên độ dài mật khẩu (min = 6)

| Mã | Phân vùng / biên | Đầu vào | Kỳ vọng (spec) | Kết quả |
|----|------------------|---------|----------------|---------|
| BB-01 | Biên min−1 | password 5 ký tự | 400 | ✅ Pass (12/06) |
| BB-02 | Vùng hợp lệ | email mới + password 8 + name | 201, token, role=user | ✅ Pass (12/06) |
| BB-03 | Email đã tồn tại | đăng ký lại cùng email | 400 | ✅ Pass (12/06) |
| BB-04 | Thiếu trường bắt buộc | không có email | 400 | ✅ Pass (12/06) |
| BB-05 | Email sai định dạng | `bb-khong-phai-email` | 400 | ❌ **FAIL — trả 201** (xem mục Phát hiện) |

## 2. Đăng nhập `POST /auth/login` + `GET /auth/me`

| Mã | Phân vùng | Đầu vào | Kỳ vọng | Kết quả |
|----|-----------|---------|---------|---------|
| BB-06 | Đúng thông tin | email + password đúng | 200 + token | ✅ Pass (12/06) |
| BB-07 | Sai mật khẩu | password sai | 401 (message chung, không lộ email tồn tại) | ✅ Pass (12/06) |
| BB-08 | Email không tồn tại | email lạ | 401 (cùng message với BB-07) | ✅ Pass (12/06) |
| BB-09 | Thiếu trường | không gửi password | 401 | ✅ Pass (12/06) |
| BB-10 | Token hợp lệ | GET /auth/me + Bearer đúng | 200, đúng email | ✅ Pass (12/06) |
| BB-11 | Không token | GET /auth/me trần | 401 | ✅ Pass (12/06) |
| BB-12 | Token rác | Bearer `rac.rac.rac` | 401 | ✅ Pass (12/06) |

## 3. Lịch sử cân `GET /weights` — biên limit/offset (fixture: user mới có đúng 3 record)

| Mã | Phân vùng / biên | Đầu vào | Kỳ vọng | Kết quả |
|----|------------------|---------|---------|---------|
| BB-13 | Phân quyền dữ liệu | token user thường | 200, chỉ 3 record CỦA MÌNH | ✅ Pass (12/06) |
| BB-14 | limit trong vùng | `?limit=2` | đúng 2 record mới nhất (sort desc) | ✅ Pass (12/06) |
| BB-15 | offset | `?limit=2&offset=2` | 1 record còn lại | ✅ Pass (12/06) |
| BB-16 | limit không phải số | `?limit=abc` | không lỗi — dùng default 50 | ✅ Pass (12/06) |
| BB-17 | Biên limit=0 | `?limit=0` | không lỗi — default 50 | ✅ Pass (12/06) |
| BB-18 | limit âm | `?limit=-1` | không được 5xx (xử lý an toàn) | ✅ Pass (12/06) — 200, Prisma hiểu là "N cuối" |
| BB-19 | Phân quyền hành động | user thường DELETE /weights/:id | 403 (chỉ admin) | ✅ Pass (12/06) |
| BB-20 | Không token | GET /weights trần | 401 | ✅ Pass (12/06) |

## 4. Claim thiết bị qua QR `/claim/*` — phân vùng deviceId / mã k

| Mã | Phân vùng | Đầu vào | Kỳ vọng | Kết quả |
|----|-----------|---------|---------|---------|
| BB-21 | Thiếu tham số | availability không deviceId | 400 | ✅ Pass (12/06) |
| BB-22 | Thiết bị không tồn tại | deviceId lạ | 404 | ✅ Pass (12/06) |
| BB-23 | Mã k sai (QR cũ đã xoay) | k không khớp claimSecret | 410 Gone | ✅ Pass (12/06) |
| BB-24 | Mã k đúng | k khớp | 200 available | ✅ Pass (12/06) |
| BB-25 | Chưa đăng nhập | reserve không token | 401 | ✅ Pass (12/06) |
| BB-26 | Reserve hợp lệ | token + deviceId + k đúng | 200, có ticket | ✅ Pass (12/06) |
| BB-27 | Huỷ vé | DELETE /claim/reserve | 200 | ✅ Pass (12/06) |

## 5. Công khai + quên mật khẩu

| Mã | Phân vùng | Đầu vào | Kỳ vọng | Kết quả |
|----|-----------|---------|---------|---------|
| BB-28 | Endpoint công khai | GET /public/board/recent không token | 200 (bảng TV không cần đăng nhập) | ✅ Pass (12/06) |
| BB-29 | Chống dò email | forgot-password với email không tồn tại | vẫn 200 "đã gửi" (không lộ email có/không) | ✅ Pass (12/06) |

## 6. Miền đầu vào MQTT `scale_v1/{deviceId}/data` (qua broker production, worker thật xử lý)

| Mã | Phân vùng / biên | Payload | Kỳ vọng | Kết quả |
|----|------------------|---------|---------|---------|
| BB-30 | Dữ liệu độc hại | JSON hỏng · type lạ · weight thiếu deviceId · weight = chữ | KHÔNG sinh record nào, worker không crash | ✅ Pass (12/06) |
| BB-31 | Biên weight = 0 | `{type:'weight', weight:0}` | vẫn ghi nhận (BE không chặn range — FE lọc hiển thị <2 kg) | ✅ Pass (12/06) |
| BB-32 | Hợp lệ | weight 70.25 + status stable | record đúng weight/status trong DB | ✅ Pass (12/06) |
| BB-33 | Sức sống sau tấn công | gọi API sau loạt payload hỏng | API + worker vẫn sống (200) | ✅ Pass (12/06) |

## 7. Hộp đen mức UI (chạy tay bằng trình duyệt — bổ sung cho mục 1)

| Mã | Kịch bản | Kỳ vọng | Kết quả |
|----|----------|---------|---------|
| BB-UI-01 | Form đăng ký nhập email sai định dạng | FE chặn ngay (input type email + validate) — vì vậy BB-05 khó bị kích hoạt từ UI | ⏳ chờ trình duyệt |
| BB-UI-02 | Quét QR claim bằng điện thoại sau khi xoay mã | QR cũ → trang báo mã hết hiệu lực (410) | ⏳ chờ fallback nginx + re-upload dist |

## Phát hiện qua kiểm thử hộp đen

**BB-05 — BE không kiểm tra định dạng email khi đăng ký** (`authService.register` chỉ check tồn tại + độ dài password). Gọi API trực tiếp với email `bb-khong-phai-email` vẫn tạo tài khoản (201). Mức độ: thấp — UI chặn từ FE, kẻ gọi thẳng API chỉ tự hại mình (không nhận được mail). Hướng xử lý: thêm 1 regex check trong `authService.register`. → Đã ghi vào work-list (việc Phụ).

## Ghi chú
- Hộp đen ở đây chạy trên **production thật** nên kết quả bao luôn: nginx cắt prefix `/scale`, PM2 giữ 2 process sống, worker subscribe đúng topic.
- `weight` trong JSON API là chuỗi (Prisma Decimal 6,3) — client cần `Number()` trước khi so sánh/tính toán (FE đã làm đúng).
- Script chạy lặp lại được — tự dọn dữ liệu test trước và sau.
