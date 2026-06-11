# Kiểm thử hệ thống (System / End-to-End Test) — Smart Scale IoT

> Phạm vi: kiểm thử **toàn bộ luồng nghiệp vụ** chạy xuyên suốt ESP32 → MQTT broker → Backend (worker + API) → PostgreSQL → Frontend. Tất cả thành phần chạy **thật** (không giả lập).
> **Chuẩn bị chung:** cân ESP32 đã nạp firmware + online; BE chạy đủ 2 tiến trình (API + worker — chỉ MỘT worker duy nhất); FE chạy; tài khoản admin + user thường; điện thoại để quét QR.
> Cột *Kết quả*: ✅ Pass / ❌ Fail (kèm ghi chú, ảnh chụp nếu fail).
>
> **Lần chạy 10/06/2026:** logic lõi của ST-01/02/03 (gắn vé→user, tiêu vé, guest, chống trùng seq, backdate) đã được xác nhận ở mức component với ESP32 giả lập (xem `component-test.md` C-BE-03/04). Các ST cần **cân thật** chờ chạy tay. ST-10 đã thăm dò hạ tầng (kết quả bên dưới).

## Luồng chính

### ST-01 — Cân khách (guest, không claim)
| Bước | Thao tác | Kỳ vọng |
|------|----------|---------|
| 1 | Không ai giữ chỗ; bước lên cân, đứng yên | OLED: SETTLING → COMPLETE, hiện số kg |
| 2 | Quan sát log worker | `Weight saved ... userId=guest` |
| 3 | Mở Dashboard (admin) → Làm mới | Lượt cân mới xuất hiện, không gắn user |
| 4 | Mở `/board` (TV) | Bảng công khai có lượt mới |

**Kết quả:** ……………

### ST-02 — Claim QR: lượt cân gắn đúng người + email
| Bước | Thao tác | Kỳ vọng |
|------|----------|---------|
| 1 | User (đã bật thông báo email) quét QR của cân → trang claim → "Giữ chỗ" | Đếm ngược 30 s, cân báo bận với user khác |
| 2 | Bước lên cân trong 30 s | Cân chốt số; vé bị tiêu (xoá khỏi `claim_tickets`) |
| 3 | FE poll status | Hiện "đã ghi nhận" + số kg đúng |
| 4 | Kiểm tra History của user | Lượt cân gắn đúng user, không phải guest |
| 5 | Kiểm tra hộp thư | Email kết quả cân về trong ~1 phút |

**Kết quả:** ……………

### ST-03 — Cân offline + đồng bộ lại (không mất, không trùng)
| Bước | Thao tác | Kỳ vọng |
|------|----------|---------|
| 1 | Ngắt WiFi (tắt router hoặc tap BT2 ép offline) | OLED hiện OFFLINE |
| 2 | Cân 3 lượt khác nhau | Mỗi lượt vào buffer; OLED đếm số lượt chờ |
| 3 | Khôi phục mạng (bật router / tap BT2) | Replay tự chạy; buffer về 0 |
| 4 | Kiểm tra DB/History | Đúng 3 record (không trùng nhờ `seq`), timestamp lùi đúng lúc cân (offlineSec) |
| 5 | Lặp lại bước 1–3 nhưng reboot cân giữa chừng | Buffer sống qua reboot (LittleFS), replay vẫn đủ |

**Kết quả:** ……………

### ST-04 — Admin đổi cấu hình cân từ xa (round-trip ack)
| Bước | Thao tác | Kỳ vọng |
|------|----------|---------|
| 1 | Admin → Device Settings → đổi tên + caliFactor → Lưu | FE báo "pending" |
| 2 | Quan sát Serial ESP32 | Nhận cmd `update_config`, áp dụng + lưu NVS |
| 3 | Chờ ack | FE chuyển trạng thái synced (✓); `config_synced_at` cập nhật |
| 4 | Reboot cân | Cấu hình mới còn nguyên (đọc từ NVS) |

**Kết quả:** ……………

### ST-05 — Đổi WiFi từ xa + rollback khi sai
| Bước | Thao tác | Kỳ vọng |
|------|----------|---------|
| 1 | Admin gửi SSID/pass ĐÚNG | ESP32 nối mạng mới, `wifi_ack success` → FE synced |
| 2 | Admin gửi SSID/pass SAI | ESP32 thử thất bại → tự quay về WiFi cũ, `wifi_ack` fail kèm lý do → FE báo lỗi, `device_logs` có dòng rollback |

**Kết quả:** ……………

### ST-06 — Vòng đời tài khoản
| Bước | Thao tác | Kỳ vọng |
|------|----------|---------|
| 1 | Đăng ký tài khoản mới → tự đăng nhập | Vào Dashboard |
| 2 | Đăng xuất → Quên mật khẩu → nhận OTP email → đặt lại | Đăng nhập được bằng mật khẩu mới |
| 3 | Đổi mật khẩu trong Settings (nhập mật khẩu cũ) | Đổi OK; mật khẩu cũ hết hiệu lực |
| 4 | Cân 1 lượt có claim (gắn user này) | Record gắn user |
| 5 | Xoá tài khoản (gõ đúng "Xóa tất cả thông tin Tài khoản") | Tài khoản + hồ sơ + vé xoá; record cũ chuyển guest (userId NULL); đăng nhập lại thất bại |

**Kết quả:** ……………

## Luồng chịu lỗi / phục hồi

### ST-07 — Mốc 0 và tự phục hồi của cân
| Bước | Thao tác | Kỳ vọng |
|------|----------|---------|
| 1 | Đặt cân lên sàn TRƯỚC → bật nguồn → cân ngay | Lần cân ĐẦU đúng (boot tare) |
| 2 | Bật nguồn TRƯỚC → đặt cân xuống sàn | Có thể nhảy ~1.5 kg + COMPLETE, nhưng sau ~25 s tự re-tare → IDLE → cân bình thường |
| 3 | Để cân rỗng yên 30 s+ với drift nhỏ | Auto re-zero (IDLE_REZERO) giữ số đọc ≈ 0 |

**Kết quả:** ……………

### ST-08 — Thành phần chết giữa chừng
| Bước | Thao tác | Kỳ vọng |
|------|----------|---------|
| 1 | Tắt worker, cân 1 lượt, bật lại worker | Lượt cân không vào DB lúc worker chết (QoS0) — hệ vẫn không crash; các lượt sau vào bình thường |
| 2 | Tắt BE API, thao tác FE | FE báo lỗi nhẹ nhàng, không màn trắng; bật lại → tự hồi phục (poll) |
| 3 | Broker rớt (chặn mạng tới broker) | ESP32 chuyển offline-buffer; BE worker tự reconnect; nối lại → replay |

**Kết quả:** ……………

### ST-09 — Tranh chấp claim (2 người cùng 1 cân)
| Bước | Thao tác | Kỳ vọng |
|------|----------|---------|
| 1 | User A giữ chỗ | A đếm ngược 30 s |
| 2 | User B quét QR cùng cân, bấm giữ chỗ | B nhận "đang bận" (409) + số giây còn lại |
| 3 | A không cân, để vé hết hạn | Sau 30 s B giữ chỗ được |

**Kết quả:** ……………

## Triển khai thật (server thầy)

### ST-10 — Smoke test sau deploy (toolhub.app)
| Bước | Thao tác | Kỳ vọng |
|------|----------|---------|
| 1 | Mở `https://api.toolhub.app/scale/` | JSON welcome `{success:true,...}` |
| 2 | `pm2 list` trên server | `smart-scale-api` + `smart-scale-worker` online |
| 3 | Mở `https://toolhub.app/scale` → đăng nhập | Trang login hiện đúng (không trắng), login OK, không lỗi CORS |
| 4 | Refresh tại `/scale/dashboard` | Không 404 (SPA fallback) |
| 5 | Cân thật 1 lượt (ESP32 trỏ broker thật) | Số liệu hiện trên web production trong ≤1 phút |
| 6 | Reboot server (nếu được phép) | PM2 tự kéo 2 tiến trình dậy (`pm2 startup` + `save`) |

**Kết quả:** ⏳ Thăm dò 10/06 (chưa deploy): bước 1 → **502 Bad Gateway** từ `nginx/1.24.0 (Ubuntu)` = proxy `/scale/` ĐÃ cấu hình đúng, chỉ chờ BE chạy ở cổng 6767 trên server (chưa upload code); bước 3 → `toolhub.app/scale` trả **301 redirect** = route FE đã ánh xạ. → Hạ tầng thầy sẵn sàng; chạy lại đủ 6 bước sau khi deploy.

## Tiêu chí nghiệm thu tổng
- [ ] 100% ca ST-01 → ST-06 (luồng chính) Pass.
- [ ] ST-07 → ST-09 (chịu lỗi) Pass hoặc có ghi chú chấp nhận rủi ro rõ ràng.
- [ ] ST-10 Pass trên môi trường production trước ngày demo/bảo vệ.
