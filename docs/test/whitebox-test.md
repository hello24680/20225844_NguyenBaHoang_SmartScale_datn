# Kiểm thử hộp trắng (White-box) — Smart Scale IoT

> Kỹ thuật: **phủ nhánh (branch coverage)** — ca test thiết kế từ CẤU TRÚC BÊN TRONG code (đọc từng `if`/guard/luồng rẽ), khác hộp đen (chỉ nhìn vào đặc tả). Mỗi ca dưới đây gắn với một nhánh cụ thể trong source.
>
> **Cách chạy:** `node docs/test/scripts/wb-be.test.cjs` và `node docs/test/scripts/wb-fe.test.mjs` (từ thư mục gốc repo). Script chạm DB thật bằng dữ liệu test riêng (`wbtest000001`, `wb-*@example.test`) và **tự dọn** khi xong.
>
> **Lần chạy 12/06/2026 (sau khi thêm OTP đăng ký): BE 33/33 + FE 17/17 = 50/50 PASS.** Ca firmware (WB-FW-*) cần phần cứng — chạy tay cùng đợt U-FW.

## 1. Backend — `docs/test/scripts/wb-be.test.cjs` (33 assertion)

| Mã | Hàm / file | Nhánh được phủ | Kỳ vọng | Kết quả |
|----|-----------|----------------|---------|---------|
| WB-BE-01 (a–g) | `requireAuth` + `requireAdmin` — `middlewares/auth.middleware.js` | 7 nhánh: không header · header không có `Bearer ` · token rác (verify throw) · token hợp lệ (next + gắn `req.user`) · token hết hạn · role user · role admin | 401 / 401 / 401 "Token không hợp lệ" / next / 401 / 403 / next | ✅ 7/7 Pass (12/06) |
| WB-BE-02 (a–b) | `handleWeight` — guard đầu hàm | Thiếu `deviceId` → return sớm; `weight` NaN → return TRƯỚC upsert device | Không tạo device/record nào | ✅ 2/2 Pass (12/06) |
| WB-BE-03 (a–d) | `handleWeight` — nhánh replay (`seq` có mặt) | Tạo record guest; lặp cùng `(deviceId, seq)` → upsert bỏ qua; `offlineSec=7200` → backdate đúng 2h; **biên `offlineSec=0`** → đi nhánh realtime (`> 0` là so sánh chặt) | 1 record/lần; idempotent; lệch đúng 7200s; timestamp ≈ now | ✅ 4/4 Pass (12/06) — backdate lệch đo được 7200s |
| WB-BE-04 (a–c) | `handleWeight` — nhánh live (không `seq`) | Không ticket → guest; ticket còn hạn → gắn `userId` + ticket bị xoá trong transaction; ticket HẾT HẠN (`expiresAt < now`) → coi như không có | userId null / userId đúng + ticket consumed / userId null | ✅ 3/3 Pass (12/06) |
| WB-BE-05 (a–h) | `authService.register` (có OTP) | 8 nhánh: password 5 ký tự (**biên min−1**) · thiếu name · email sai định dạng · thiếu mã OTP · chưa từng gửi mã · mã sai · password 6 ký tự (**biên min**) + mã đúng · email trùng (check TRƯỚC mã) | throw "≥ 6" / "Thiếu" / "không hợp lệ" / "Thiếu mã" / "hết hạn hoặc chưa" / "không đúng" / tạo OK + mã bị consume / "đã được đăng ký" | ✅ 8/8 Pass (12/06) |
| WB-BE-08 (a–d) | `authService.sendRegisterCode` | 4 nhánh chặn TRƯỚC bước gửi mail (không gửi mail thật): thiếu email · sai định dạng · email đã tồn tại · lần 4/15phút | throw "Thiếu email" / "không hợp lệ" / "đã được đăng ký" / rate-limit | ✅ 4/4 Pass (12/06) |
| WB-BE-06 | `authService.forgotPassword` — nhánh rate limit | 3 lần/15phút/email: lần 1–3 qua, lần 4 bị chặn (dùng email không tồn tại → không gửi mail thật) | 3×`{sent:true}` rồi throw "quá nhiều lần" | ✅ Pass (12/06) |
| WB-BE-07 (a–d) | `verifyResetCode` / `resetPassword` | Mã sai · mã đúng còn hạn · newPassword <6 (check TRƯỚC check mã) · mã hết hạn | throw "không đúng" / `{valid:true}` / throw "≥ 6" / throw "hết hạn" | ✅ 4/4 Pass (12/06) |

## 2. Frontend — `docs/test/scripts/wb-fe.test.mjs` (17 assertion)

| Mã | Hàm / file | Nhánh được phủ | Kỳ vọng | Kết quả |
|----|-----------|----------------|---------|---------|
| WB-FE-01 (a–d) | `convertWeightUnit` — `utils/weightHandlers.js` | 4 nhánh: cùng đơn vị · kg→lbs · lbs→kg · **cặp đơn vị lạ → fallthrough** trả nguyên | 70 / 154.32 / 70 / 70 | ✅ 4/4 Pass (12/06) |
| WB-FE-02 (a–f) | `filterRealWeighIns` | 6 nhánh/biên: <3 bản ghi → bỏ lọc median · ≥3 → lọc <50% median · **biên == floor (giữ, so sánh ≥)** · unstable loại trước · <2 kg loại ở guard · **biên == 2 kg (giữ)** | đúng số record giữ/loại từng ca | ✅ 6/6 Pass (12/06) |
| WB-FE-03 (a–c) | `calculateStats` — `utils/weightUtils.js` | Mảng rỗng → 0 hết · null → 0 hết (nhánh `!history`) · bình thường → newest = phần tử đầu, max/min toàn mảng | đúng từng giá trị | ✅ 3/3 Pass (12/06) |
| WB-FE-04 (a–d) | `formatWeight` ×2 biến thể (weightUtils: nhánh đơn vị; weightHandlers: tham số decimals) | kg → toFixed(2) · lbs → ×2.20462 · default = kg · decimals=1 | '61.93' / '22.05' / '61.93' / '62.0' | ✅ 4/4 Pass (12/06) |

## 3. ESP32 Firmware (phân tích nhánh từ source — cần phần cứng để chạy động)

| Mã | Vị trí nhánh | Nhánh được phủ | Cách kích hoạt / kỳ vọng | Kết quả |
|----|--------------|----------------|--------------------------|---------|
| WB-FW-01 | `buffer_replay_tick()` | Chỉ replay khi `pending > 0` **và** MQTT connected; throttle giữa 2 lần gửi | Ngắt mạng cân 2 lượt → nối lại: gửi đúng thứ tự, cách ≥150 ms | ⏳ chờ phần cứng |
| WB-FW-02 | `update_wifi` handler | Nhánh connect FAIL → revert SSID cũ + publish `wifi_ack{success:false, revertedTo}` | Gửi update_wifi với SSID không tồn tại từ FE | ⏳ chờ phần cứng |
| WB-FW-03 | State machine COMPLETE→IDLE | Nhánh tự re-tare khi mốc 0 bị lệch sau weigh-complete (fix c35d05c) | Cân xong giữ vật trên bàn cân → nhấc ra: về 0 không cần reboot | ⏳ chờ phần cứng |
| WB-FW-04 | Khởi động WiFi | 3 nhánh ưu tiên: NVS có credentials → dùng; không có → `DEFAULT_WIFI_SSID`; fail hết → AP mode | Xoá NVS / đổi constants / che router để ép từng nhánh | ⏳ chờ phần cứng |

## Ghi chú
- Các hàm BE/FE được chọn đã phủ **100% nhánh chính** (mỗi `if`/guard ít nhất 1 ca đi vào + 1 ca đi vòng); hàm format/render thuần hiển thị không liệt kê hết.
- Khác biệt với `unit-test.md`: unit test kiểm "hàm cho kết quả đúng với đầu vào thường"; hộp trắng ở đây nhắm **từng nhánh rẽ + giá trị biên của điều kiện** (vd `offlineSec=0`, ticket vừa hết hạn, password đúng 6 ký tự).
- Script chạy lặp lại được (idempotent) — tự dọn trước và sau khi chạy.
