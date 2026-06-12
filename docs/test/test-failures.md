# Nhật ký ca kiểm thử THẤT BẠI & lỗi tìm được — Smart Scale IoT

> File này gom **các ca test từng fail và các lỗi thật tìm được qua kiểm thử**, kèm nguyên nhân gốc + cách xử lý + bài học. Mục đích: tư liệu cho mục Kiểm thử (4.4) và Chương 5 của quyển ĐATN — chứng minh quy trình kiểm thử có giá trị thật (tìm ra lỗi, dẫn tới sửa code), không phải bảng toàn "Đạt".

## Tổng quan

| # | Ca / Lỗi | Tầng phát hiện | Phân loại nguyên nhân | Trạng thái |
|---|----------|----------------|----------------------|-----------|
| 1 | BB-05: đăng ký nhận email sai định dạng | Hộp đen (API production) | Lỗi code BE — thiếu validate | ✅ Vá (OTP, `e12dd7d`) |
| 2 | C-BE-10a: kỳ vọng 200, API trả 202 | Kiểm thử thành phần | Lỗi TÀI LIỆU (swagger cũ) — API đúng | ✅ Sửa swagger (`8ebe6c7`) |
| 3 | BB-14 lần 1: so sánh weight === 60 fail | Hộp đen | Lỗi Ở TEST — Decimal serialize thành chuỗi | ✅ Sửa assertion |
| 4 | Lần cân đầu sau boot sai ~15.6 kg | Test phần cứng thật | Lỗi firmware — thiếu tare-on-boot | ✅ Vá (`f2a6892`) |
| 5 | Đặt cân xuống sàn sau bật nguồn → kẹt màn COMPLETE | Test phần cứng thật | Lỗi firmware — state machine thiếu lối thoát | ✅ Vá (`c35d05c`) |
| 6 | E01_HX711 báo động giả (chớp màn lỗi rồi tự hết) | Test phần cứng thật | Lỗi firmware — nhầm cờ data-ready với mất thiết bị | ✅ Vá (`ee25fcf`) |
| 7 | F5 / mở link trực tiếp trang con → 404 | Kiểm thử hệ thống trên production (ST-10) | Lỗi TẦNG TRIỂN KHAI — nginx thiếu SPA fallback | ⏳ chờ thầy thêm `try_files` |
| 8 | Quét QR claim → 404 | Kiểm thử hệ thống trên production | Lỗi code FE — link QR thiếu base `/scale` | ✅ Vá (`766975b`) |
| 9 | Ảnh nền parabol biến mất trên production | Người dùng thật báo (iPhone + PC) | Lỗi code FE — đường dẫn asset tuyệt đối | ✅ Vá (`bfc5687`) |

## Chi tiết từng ca

### 1. BB-05 — BE chấp nhận email sai định dạng khi đăng ký (12/06)
- **Triệu chứng:** ca hộp đen gửi `POST /auth/register` với email `bb-khong-phai-email` kỳ vọng 400, **thực tế 201** — tài khoản được tạo thật trên production.
- **Nguyên nhân gốc:** `authService.register` chỉ kiểm tồn tại + độ dài mật khẩu; việc validate định dạng được "ngầm giao" cho FE (`input type="email"`) — kẻ gọi thẳng API đi vòng qua được.
- **Xử lý:** vá triệt để bằng tính năng OTP đăng ký: regex định dạng ở cả `send-register-code` lẫn `register`, và email phải NHẬN ĐƯỢC mã mới đăng ký được. Chạy lại: BB-05/34/35/36 Pass.
- **Bài học:** kiểm thử hộp đen đánh thẳng API (bỏ qua UI) lộ ra giả định "tầng trên đã chặn rồi" — validate phải nằm ở nơi dữ liệu đi vào hệ thống.

### 2. C-BE-10a — kỳ vọng 200 nhưng API trả 202 Accepted (10/06)
- **Triệu chứng:** assertion `POST /admin/devices/:id/config` kỳ vọng HTTP 200, API trả **202** → 1/30 assertion fail.
- **Nguyên nhân gốc:** lệnh đổi config là **bất đồng bộ** (BE chỉ publish MQTT, ESP32 xác nhận sau bằng `config_ack`) — API trả 202 "đã nhận để xử lý" là ĐÚNG ngữ nghĩa; sai nằm ở swagger viết 200 từ trước.
- **Xử lý:** sửa swagger (202 cho config/wifi, 201 cho register) thay vì sửa API.
- **Bài học:** ca fail không mặc nhiên là lỗi code — ở đây kiểm thử tìm ra lỗi **tài liệu đặc tả**, và buộc làm rõ ngữ nghĩa async của hệ thống.

### 3. BB-14 lần chạy đầu — so sánh `weight === 60` fail (12/06)
- **Triệu chứng:** ca biên `?limit=2` fail dù API trả đúng 2 record.
- **Nguyên nhân gốc:** cột `weight` là `Decimal(6,3)` — Prisma serialize Decimal ra JSON thành **chuỗi** `"60"`, so sánh chặt với số 60 luôn false. Lỗi nằm Ở SCRIPT TEST, không phải API.
- **Xử lý:** assertion đổi thành `Number(data[0].weight) === 60` + ghi chú hợp đồng dữ liệu vào tài liệu test ("client phải Number() trước khi tính toán" — FE đã làm đúng từ trước).
- **Bài học:** kiểm thử cũng có thể sai; debug ca fail phải xác định **lỗi ở đâu** (code / tài liệu / test) trước khi sửa.

### 4. Lần cân ĐẦU TIÊN sau khi bật nguồn luôn sai (~46.34 kg thay vì 61.93 kg) (09/06)
- **Triệu chứng:** test phần cứng thật — lần cân đầu sau boot ra 46.34 kg; từ lần 2 trở đi đúng 61.93 kg.
- **Nguyên nhân gốc:** firmware không tare lúc boot — `setup()` chỉ áp cali+offset, thiếu baseline raw của loadcell (≈ −15.59 kg). Bằng chứng số học khớp tuyệt đối: 61.93 − 15.59 = 46.34. Chỉ khi bước xuống lần đầu (`scale_tare()` ở stepoff) baseline mới đúng.
- **Xử lý:** thêm `scale_tare()` vào `setup()` (tare-on-boot, điều kiện boot khi cân rỗng).
- **Bài học:** lỗi chỉ lộ khi test thiết bị thật theo kịch bản "vừa cắm điện đã cân" — unit test logic không thể bắt được vì phụ thuộc trạng thái phần cứng.

### 5. Đặt cân xuống sàn SAU khi bật nguồn → đo 1.5 kg + kẹt màn COMPLETE vĩnh viễn (09/06)
- **Triệu chứng:** bật nguồn trên tay rồi mới đặt cân xuống → tải trọng thân cân (~1.5 kg) bị auto-detect coi là "có người" → cân → vào COMPLETE và không bao giờ thoát (điều kiện thoát w < 0.25 kg, nhưng 1.5 kg không bao giờ mất).
- **Nguyên nhân gốc:** state machine không có lối thoát cho "tải không rời bàn cân" — thiết kế ngầm giả định mọi vật sẽ được nhấc ra.
- **Xử lý:** auto-recover: kẹt ở COMPLETE ≥ 25 s → tự re-tare + về IDLE (`COMPLETE_RECOVER_MS`).
- **Bài học:** người dùng thật thao tác "sai thứ tự" theo cách thiết kế không lường — kiểm thử thăm dò (exploratory) trên thiết bị thật bắt được lớp lỗi này.

### 6. Màn lỗi E01_HX711 chớp lên bất ngờ rồi tự hết — báo động giả (07/06)
- **Triệu chứng:** đang dùng bình thường, OLED thi thoảng nháy màn "Lỗi cảm biến" rồi tự phục hồi.
- **Nguyên nhân gốc:** mã kiểm tra lỗi dùng `is_ready()` — đây là cờ "data ready" của HX711, chớp false là BÌNH THƯỜNG giữa các chu kỳ đọc; ngưỡng 3 lần × 1 s quá nhạy → nhận nhầm "chưa sẵn sàng nhất thời" thành "mất cảm biến".
- **Xử lý:** thêm `hx711_confirmed_down()` retry 6×50 ms + nâng ngưỡng lên 15 lần liên tiếp (~15 s mất hẳn mới báo) + vá tràn số uint8_t phát hiện kèm.
- **Bài học:** với phần cứng, phải phân biệt "lỗi thật" và "trạng thái nhất thời" — và một lần debug lộ thêm lỗi phụ (overflow) gần đó.

### 7. F5 / mở link trực tiếp trang con trên production → 404 (11/06, ST-10)
- **Triệu chứng:** `toolhub.app/scale/dashboard` bấm F5 → 404 nginx; điều hướng nội bộ trong app vẫn chạy.
- **Nguyên nhân gốc:** SPA route ảo chỉ tồn tại trong React Router; nginx của thầy chưa có `try_files ... /scale/index.html` nên đường dẫn con không map vào file thật nào. Dev không bao giờ thấy vì Vite dev server có sẵn fallback.
- **Xử lý:** đã gửi thầy đề nghị thêm `try_files`; phương án dự phòng HashRouter (~5 phút) nếu thầy bận. **Đang chờ.**
- **Bài học:** có lớp lỗi CHỈ tồn tại ở tầng triển khai — kiểm thử hệ thống phải chạy trên hạ tầng thật (ST-10), không thay được bằng dev server.

### 8. Quét QR claim → 404 (11/06)
- **Triệu chứng:** quét sticker QR trên cân bằng điện thoại → trang 404.
- **Nguyên nhân gốc (2 tầng):** (i) bug code thật — `QrCard.jsx` sinh link bằng `window.location.origin` trần → `toolhub.app/claim/...` THIẾU `/scale`, link sai hoàn toàn; (ii) kể cả link đúng vẫn dính lỗi #7 (deep-link cần SPA fallback).
- **Xử lý:** (i) vá bằng `origin + import.meta.env.BASE_URL`; (ii) chờ thầy như #7. QR đã in từ link cũ phải in lại.
- **Bài học:** một triệu chứng có thể có NHIỀU nguyên nhân xếp tầng — sửa tầng một vẫn phải kiểm tầng hai.

### 9. Ảnh nền parabol biến mất trên production (12/06)
- **Triệu chứng:** người dùng thật báo: cả iPhone lẫn PC trên production chỉ thấy màu nền trơn, không có ảnh parabol mờ (dev local vẫn có).
- **Nguyên nhân gốc:** `AuthBackdrop.jsx` viết cứng `src="/parabol_bkhn.png"`. Vite chỉ rewrite URL trong `index.html` theo base, KHÔNG rewrite chuỗi trong JSX → production đòi `toolhub.app/parabol_bkhn.png` (thiếu `/scale`) → 404 im lặng. Quét cùng họ tìm thêm 2 chỗ trong `ErrorBoundary.jsx`.
- **Xử lý:** dùng `import.meta.env.BASE_URL` cho asset/link; quy ước mới: mọi đường dẫn public asset trong JSX phải qua BASE_URL.
- **Bài học:** cùng họ với #8 — lớp lỗi "base path khác giữa dev và production"; một bug được báo cáo nên quét cả codebase tìm anh em của nó.

## Rút ra cho quyển (gợi ý dùng ở 4.4 + Chương 5)
- 9 ca fail → **7 lỗi code/hạ tầng thật được sửa, 1 lỗi tài liệu, 1 lỗi test** — minh chứng kiểm thử nhiều tầng có "răng".
- Phân bố tầng phát hiện đáng chú ý: lỗi 4–6 CHỈ bắt được bằng thiết bị thật; lỗi 7–9 CHỈ bắt được trên hạ tầng production; lỗi 1–3 bắt bằng test tự động đánh API. → lập luận "vì sao cần đủ unit + component + system + hộp trắng/hộp đen".
- Mỗi lỗi đều có: bằng chứng định lượng (vd 61.93−15.59=46.34) → chẩn đoán gốc rễ → sửa tối thiểu → chạy lại xác nhận — đúng quy trình debug có hệ thống, viết được thành đoạn "phương pháp" trong quyển.
