# HỆ THỐNG CÂN THÔNG MINH IoT - SMART SCALE IoT SYSTEM

## TÁC GIẢ

- **Họ tên sinh viên**: Nguyễn Bá Hoàng
- **Mã Số Sinh Viên**: 20225844
- **Giảng viên hướng dẫn**: Nguyễn Đức Tiến

## GIỚI THIỆU

Hệ thống cân thông minh IoT là một giải pháp hoàn chỉnh kết hợp phần cứng ESP32, backend server và giao diện web để đo lường, theo dõi và quản lý dữ liệu trọng lượng theo thời gian thực. Hệ thống sử dụng giao thức MQTT để truyền dữ liệu giữa các thành phần, đảm bảo độ trễ thấp và khả năng mở rộng cao.

### Tính năng chính:
- **Đo trọng lượng** với 4 cảm biến Load Cell (cầu Wheatstone) và module HX711 (ADC 24-bit)
- **Tự phát hiện lượt cân và tự về mốc 0** (auto-zero), chốt số khi ổn định, không cần bấm nút
- **Hiển thị tại chỗ** trên màn hình OLED SH1106 1.3" (128x64)
- **Kết nối IoT** qua WiFi với cấu hình Captive Portal (chế độ AP khi chưa có mạng)
- **Truyền dữ liệu MQTT** thời gian thực (kèm nhịp tim/heartbeat và nhật ký thiết bị)
- **Đệm offline**: mất mạng vẫn cân được, lưu tối đa 100 lượt rồi tự gửi lại có chống trùng (seq)
- **Nhận lượt cân bằng mã QR** (claim-first, vé giữ chỗ 30 giây) để gắn lượt cân vào đúng tài khoản
- **Web app** có đăng nhập/đăng ký, quên mật khẩu qua OTP email; dashboard, lịch sử, hồ sơ
- **Bảng dữ liệu công khai** `/board` cho màn hình lớn (TV), không cần đăng nhập
- **Trang quản trị**: theo dõi thiết bị, cấu hình từ xa (calibration/WiFi), thống kê
- **Đa ngôn ngữ** giao diện: Tiếng Việt / English / 日本語
- **Database PostgreSQL** lưu trữ lâu dài với Prisma ORM; **RESTful API** cho tích hợp


- Hình ảnh tổng quan:  
<div align="center">
<img src="docs\Tong_quan.png" width="700"/>
</div>  
<p align="center"><em>Hình 1: Giao diện tổng quan </em></p>


## KIẾN TRÚC HỆ THỐNG

Hệ thống được chia thành 3 thành phần chính:

### 1. **ESP32 Firmware** (Embedded C/C++)
- Vi điều khiển: ESP32 DevKit V1
- Cảm biến: HX711 + Load Cell 200kg
- Hiển thị: OLED SH1106 (I2C)
- Kết nối: WiFi 2.4GHz + MQTT Client
- Framework: Arduino + PlatformIO

### 2. **Backend Server** (Node.js) — 2 tiến trình
- **API server** (`src/server.js`): Express.js + RESTful endpoints (prefix `/api/v1`)
- **MQTT worker** (`src/worker/index.js`): subscribe broker, ghi dữ liệu cân vào DB, gửi email
- Database: PostgreSQL + Prisma ORM
- Xác thực: JWT (jsonwebtoken) + băm mật khẩu (bcrypt); gửi email qua Nodemailer
- Triển khai: PM2 (chạy cả 2 tiến trình 24/7) + nginx reverse proxy

### 3. **Frontend Web** (React)
- Framework: React 19 + Vite 7
- UI Library: TailwindCSS 4 + DaisyUI 5
- Charts: Recharts
- Routing: React Router; State Management: React Context API
- Đa ngôn ngữ: vi / en / ja
- Cập nhật dữ liệu: gọi REST API của BE (polling định kỳ) — không subscribe MQTT phía trình duyệt

- Sơ đồ kiến trúc tổng quan:
<div align="center">
<img src="docs\luong_hoat_dong.png" width="700"/>
</div>  
<p align="center"><em>Hình 2: Luồng hoạt động tổng quan </em></p>

## MÔI TRƯỜNG HOẠT ĐỘNG

### Thiết kế phần cứng

Hệ thống phần cứng được xây dựng xung quanh vi điều khiển ESP32, tích hợp các module cảm biến và hiển thị để đo lường trọng lượng và truyền dữ liệu qua mạng WiFi.

**Các thành phần chính:**

| Thành phần | Mô tả | Vai trò |
|------------|-------|---------|
| **ESP32 DevKit V1** | Vi điều khiển 32-bit, WiFi/BLE | Xử lý trung tâm, điều phối các module, kết nối IoT |
| **Load Cell 200kg** | Cảm biến trọng lượng điện trở | Chuyển đổi lực nén thành tín hiệu điện áp analog |
| **HX711 Module** | ADC 24-bit chuyên dụng | Khuếch đại và chuyển đổi tín hiệu từ Load Cell |
| **OLED SH1106** | Màn hình 128x64, I2C | Hiển thị trọng lượng, trạng thái, menu cấu hình |
| **Nguồn 5V** | Adapter hoặc USB | Cấp nguồn cho toàn bộ hệ thống |

**Giao tiếp:**
- HX711 ↔ ESP32: GPIO (2 dây Data + Clock)
- OLED ↔ ESP32: I2C (SDA/SCL)
- ESP32 ↔ Server: WiFi MQTT over TCP/IP

- Hình ảnh thực tế:
<div align="center">
<img src="docs\phan_cung_thuc_te.jpg" width="700"/>
</div>  
<p align="center"><em>Hình 3: phần cứng thực tế </em></p>


### Thiết kế phần mềm

**ESP32 Firmware:**
```
Smart_scale_esp32/
├── src/
│   ├── main.cpp              # Máy trạng thái chính (IDLE/SETTLING/COMPLETE)
│   ├── scale_sensor.cpp      # Đọc HX711, xử lý tín hiệu ADC, auto-zero
│   ├── oled_display.cpp      # Điều khiển màn hình OLED (U8g2)
│   ├── oled_screens.cpp      # Các màn hình hiển thị (cân, wifi, thông báo)
│   ├── wifi_config.cpp       # Kết nối WiFi + Captive Portal (chế độ AP)
│   ├── mqtt_client.cpp       # Kết nối và publish/subscribe MQTT
│   ├── offline_buffer.cpp    # Đệm lượt cân khi mất mạng (LittleFS) + gửi lại
│   ├── buttons.cpp           # Xử lý nút bấm (debounce, nhấn giữ)
│   └── device_config.cpp     # Lưu/đọc cấu hình (NVS/Preferences)
└── include/
    ├── constants.example.h   # Mẫu cấu hình (chân, calibration, WiFi, MQTT)
    └── constants.h           # Bản thật (tự tạo từ file mẫu — chứa thông tin riêng)
```

**Backend Server:**
```
BE/
├── src/
│   ├── server.js             # Tiến trình API: khởi tạo Express + routes
│   ├── worker/
│   │   ├── index.js          # Tiến trình MQTT worker (subscribe broker)
│   │   ├── handlers.js       # Xử lý 5 loại bản tin từ ESP32
│   │   └── notifier.js       # Gửi email khi có lượt cân (nếu user bật)
│   ├── config/
│   │   ├── index.js          # Đọc biến môi trường (.env)
│   │   ├── constants.js      # Hằng dùng chung + quy ước topic MQTT
│   │   └── prisma.client.js  # Prisma ORM instance
│   ├── controllers/          # auth, user, device, claim, admin, weightData, publicBoard
│   ├── services/             # Truy vấn DB cho từng nhóm chức năng
│   ├── routes/               # Khai báo RESTful endpoints (prefix /api/v1)
│   ├── middlewares/
│   │   ├── auth.middleware.js # Kiểm tra JWT + phân quyền admin
│   │   └── errorHandler.js    # Bắt lỗi tập trung
│   ├── lib/                  # mqttPublisher, mailer, password, rateLimiter...
│   └── utils/                # maskEmail, generateSecret...
├── prisma/
│   ├── schema.prisma         # 6 bảng: users, user_info, devices,
│   │                         #   claim_tickets, weight_records, device_logs
│   ├── seed.js               # Tạo dữ liệu mẫu
│   └── migrations/           # Lịch sử migration
└── ecosystem.config.js       # Cấu hình PM2 (api + worker)
```

**Frontend Application:**
```
FE/
├── src/
│   ├── App.jsx               # Layout gốc (Sidebar/drawer) + nạp dữ liệu
│   ├── routes/index.jsx      # Khai báo route (public / protected / admin)
│   ├── pages/
│   │   ├── Dashboard.jsx         # Trang chính: số cân mới nhất + biểu đồ
│   │   ├── HistoryLog.jsx        # Lịch sử cân, lọc, phân trang
│   │   ├── UserProfile.jsx       # Hồ sơ người dùng
│   │   ├── Settings.jsx          # Tùy chọn (ngôn ngữ, đơn vị, giao diện)
│   │   ├── BoardPage.jsx         # Bảng công khai cho TV (route /board)
│   │   ├── ClaimPage.jsx         # Nhận lượt cân qua QR (/claim/:deviceId)
│   │   ├── LoginPage / RegisterPage
│   │   ├── ForgotPasswordPage / ResetPasswordPage  # Đặt lại mật khẩu qua OTP
│   │   ├── AdminAnalytics.jsx    # Thống kê (admin)
│   │   └── DeviceSettings.jsx    # Quản lý + cấu hình thiết bị (admin)
│   ├── components/           # UI tái sử dụng (Sidebar, PrivateRoute, Icon...)
│   ├── services/             # apiClient (fetch), weightService...
│   ├── hooks/                # useAuth, usePreferences, useToast
│   ├── contexts/             # Auth, Preferences, Toast
│   └── i18n/                 # Đa ngôn ngữ: vi / en / ja
└── public/                   # Tài nguyên tĩnh
```

## SƠ ĐỒ SCHEMATIC

### Kết nối phần cứng ESP32

**Sơ đồ chân kết nối:**

#### 1. HX711 Load Cell Module
| HX711 Pin | ESP32 Pin | Ghi chú |
|-----------|-----------|---------|
| VCC       | GPIO 4    | Chân cấp/bật nguồn HX711 (HIGH = bật, LOW = ngủ) |
| GND       | GND       | Mass chung |
| DT (DOUT) | GPIO 25   | Chân dữ liệu (data out) |
| SCK       | GPIO 26   | Chân xung clock |

**Load Cell (4 dây) ↔ HX711:**
| Load Cell | HX711 |
|-----------|-------|
| Red (E+)  | E+    |
| Black (E-)| E-    |
| White (A-)| A-    |
| Green (A+)| A+    |

> **Lưu ý**: Nếu đấu ngược A+ và A-, giá trị sẽ bị đảo dấu. Cần lấy giá trị tuyệt đối hoặc đổi chân.

#### 2. OLED SH1106 Display (I2C)
| OLED Pin | ESP32 Pin | Ghi chú |
|----------|-----------|---------|
| VCC      | 5V      | Nguồn 5V |
| GND      | GND       | Ground chung |
| SDA      | GPIO 21   | I2C Data (mặc định) |
| SCL      | GPIO 22   | I2C Clock (mặc định) |

**Địa chỉ I2C**: 0x3C (hoặc 0x3D tùy module)

#### 3. Nguồn cấp
- **USB**: Cắm trực tiếp vào cổng USB của ESP32 (5V/500mA)
- **Adapter**: 5V/1A qua chân VIN (khuyến nghị cho ổn định)

- Mô phỏng kết nối:
<div align="center">
<img src="docs\mo_phong_ket_noi.png" width="700"/>
</div>  
<p align="center"><em>Hình 4: Mô phỏng kết nối phần cứng</em></p>

## HƯỚNG DẪN CÀI ĐẶT VÀ CHẠY THỬ

### Bước 1: Chuẩn bị môi trường

#### 1.1. ESP32 Firmware

**Yêu cầu:**
- [VS Code](https://code.visualstudio.com/) + [PlatformIO Extension](https://platformio.org/install/ide?install=vscode)
- Driver USB CP2102 hoặc CH340 (tùy board ESP32)
- Cable USB Type-C hoặc Micro USB

**Cài đặt môi trường:**

```bash
# 1. Cài đặt VS Code
# Tải từ: https://code.visualstudio.com/

# 2. Cài PlatformIO Extension
# Vào Extensions (Ctrl+Shift+X), tìm "PlatformIO IDE" và Install

# 3. Mở project ESP32
# File > Open Folder > Chọn: gr2/esp32/Smart_scale_esp32
```

**Cấu hình trước khi build:**

Tạo file `constants.h` từ mẫu rồi điền thông tin của bạn (WiFi, MQTT, calibration):

```bash
cd esp32/Smart_scale_esp32/include
cp constants.example.h constants.h
```

Sau đó chỉnh sửa [esp32/Smart_scale_esp32/include/constants.h](esp32/Smart_scale_esp32/include/constants.h):

```cpp
// ===== WIFI (dự phòng khi chưa cấu hình qua Captive Portal) =====
#define DEFAULT_WIFI_SSID       "Your_WiFi_Name"
#define DEFAULT_WIFI_PASSWORD   "Your_WiFi_Password"

// ===== MQTT BROKER =====
#define MQTT_BROKER             "broker.hivemq.com"  // Hoặc broker của bạn
#define MQTT_PORT               1883
#define MQTT_USERNAME           ""                   // Nếu broker yêu cầu auth
#define MQTT_PASSWORD           ""

// ===== SCALE CALIBRATION =====
#define CALIBRATION_FACTOR      20498.12f            // Điều chỉnh sau khi cân mẫu chuẩn
```

**Build và Upload:**

```bash
# Trong VS Code với PlatformIO:

# 1. Build (Ctrl+Alt+B)
# Hoặc click icon "✓ Build" ở thanh dưới

# 2. Upload to ESP32 (Ctrl+Alt+U)
# Hoặc click icon "→ Upload"

# 3. Mở Serial Monitor (Baud: 115200)
# Click icon "🔌 Serial Monitor" hoặc Ctrl+Alt+S
```

- Screenshot giao diện PlatformIO khi build thành công:
<div align="center">
<img src="docs\build_thanh_cong.png" width="700"/>
</div>  
<p align="center"><em>Hình 5: Build thành công</em></p>


#### 1.2. Backend Server

**Yêu cầu:**
- [Node.js](https://nodejs.org/) >= 18.x
- [PostgreSQL](https://www.postgresql.org/) >= 14.x
- MQTT Broker (HiveMQ Cloud, Mosquitto, hoặc EMQX)

**Cài đặt:**

```bash
# Di chuyển vào thư mục BE
cd gr2/smart-scale-iot/BE

# Cài đặt dependencies
npm install

# Tạo file .env từ mẫu
cp .env.example .env

# Chỉnh sửa .env với thông tin của bạn, các biến chính:
# DATABASE_URL="postgresql://user:password@localhost:5432/smart_scale"
# MQTT_BROKER=broker.hivemq.com   MQTT_PORT=1883   MQTT_USERNAME=...   MQTT_PASSWORD=...
# PORT=6767
# MAIL_USER / MAIL_PASS / MAIL_FROM      (Gmail App Password — gửi OTP đặt lại mật khẩu)
# PASSWORD_PEPPER=<chuỗi hex ngẫu nhiên>  (node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
# PUBLIC_BOARD_DEVICE_ID=<deviceId hiển thị trên trang /board>
```

**Khởi tạo database:**

```bash
# Chạy migrations (tạo schema)
npx prisma migrate deploy

# Seed dữ liệu mẫu (optional)
npm run seed
```

**Chạy server:**

```bash
# Development — chạy 2 tiến trình ở 2 cửa sổ terminal:
npm run dev          # API server (auto-reload)
npm run dev:worker   # MQTT worker (auto-reload)

# Production — dùng PM2 chạy cả 2 tiến trình:
npm start                          # chỉ API server, hoặc:
pm2 start ecosystem.config.js      # cả API + worker (khuyến nghị)
```

Server API sẽ chạy tại: `http://localhost:6767`

Test API:
```bash
curl http://localhost:6767/
# Response: {"success": true, "message": "Smart Scale IoT Backend API..."}
```

-  Screenshot terminal khi server start thành công:
<div align="center">
<img src="docs\BE_build.png" width="700"/>
</div>  
<p align="center"><em>Hình 6: Build BE</em></p>


#### 1.3. Frontend Web Application

**Yêu cầu:**
- Node.js >= 18.x

**Cài đặt:**

```bash
# Di chuyển vào thư mục FE
cd gr2/smart-scale-iot/FE

# Cài đặt dependencies
npm install

# Tạo file .env từ mẫu
cp .env.example .env

# Chỉnh sửa .env
# VITE_API_URL=http://localhost:6767   (địa chỉ BE)
# (FE lấy dữ liệu qua REST nên không bắt buộc cấu hình MQTT phía trình duyệt)
```

**Chạy development server:**

```bash
npm run dev
```

Ứng dụng sẽ chạy tại: `http://localhost:5173`

**Build production:**

```bash
npm run build
npm run preview  # Preview production build
```

-  Screenshot terminal khi FE start thành công:
<div align="center">
<img src="docs\FE_build.png" width="700"/>
</div>  
<p align="center"><em>Hình 7: Build FE</em></p>

### Bước 2: Vận hành hệ thống

#### 2.1. Khởi động ESP32

1. **Power on**: Cắm nguồn vào ESP32
2. **Auto-connect WiFi**:
   - Nếu đã lưu WiFi trước đó → kết nối tự động
   - Nếu chưa → ESP32 tạo Access Point `SmartScale_XXXXXX`
3. **Cấu hình WiFi** (nếu cần):
   - Kết nối WiFi điện thoại/laptop vào AP `SmartScale_XXXXXX`
   - Trình duyệt tự động mở (Captive Portal)
   - Chọn WiFi và nhập password
   - ESP32 sẽ kết nối và lưu cấu hình

4. **MQTT Connection**:
   - Sau khi có Internet, ESP32 kết nối đến MQTT broker
   - OLED hiển thị: `WiFi: Connected`, `MQTT: Connected`

#### 2.2. Quy trình cân đo

**Tự động (không cần bấm nút):**

1. Khi cân trống, thiết bị tự giữ mốc 0 (auto-zero)
2. Đặt vật / bước lên cân → thiết bị tự phát hiện và bắt đầu đo
3. Chờ số ổn định, thiết bị tự chốt kết quả
4. OLED hiển thị khối lượng; kết quả tự gửi lên server qua MQTT
5. Lấy vật ra → thiết bị tự về mốc 0, sẵn sàng lượt sau

> Để gắn lượt cân vào tài khoản: quét mã QR trên thiết bị (hoặc trang quản trị) để
> nhận "vé" trước khi cân (cơ chế claim-first, vé giữ chỗ 30 giây).

#### 2.3. Xem lịch sử và thống kê

**Trên Web Dashboard:**

- **Tab Dashboard**: 
  - Xem biểu đồ 50 lần đo gần nhất
  - Theo dõi trọng lượng real-time
  - Thống kê lịch sử cân, trạng thái thiết bị cân

<div align="center">
<img src="docs\DashBoard.png" width="700"/>
</div>  
<p align="center"><em>Hình 8: Dashboard</em></p>

- **Tab History Log**:
  - Xem toàn bộ lịch sử (phân trang)
  - Filter theo thời gian, status, weight
  - Xóa bản ghi nếu cần

<div align="center">
<img src="docs\HistoryLog.png" width="700"/>
</div>  
<p align="center"><em>Hình 9: History log</em></p>

- **Tab User profile**:
  - Xem thông tin thiết bị user
  - Điều chỉnh thông tin user
  - Bật tắt thông báo email

<div align="center">
<img src="docs\UserProfile.png" width="700"/>
</div>  
<p align="center"><em>Hình 10: User profile</em></p>

- **Trang Quản trị thiết bị** (chỉ tài khoản admin):
  - Xem thông tin thiết bị (Device ID, status, last seen, RSSI,...)
  - Điều chỉnh calibration factor / offset từ xa
  - Đổi WiFi kết nối cho thiết bị (có theo dõi xác nhận / rollback)
  - Tạo mã QR claim cho thiết bị

<div align="center">
<img src="docs\Setting.png" width="700"/>
</div>  
<p align="center"><em>Hình 11: Device Settings</em></p>

<div align="center">
<img src="docs\Network_setting.png" width="700"/>
</div>  
<p align="center"><em>Hình 12: Network setting</em></p>

## NGUYÊN LÝ CƠ BẢN

### 1. Kiến trúc tổng quan

Hệ thống Smart Scale IoT hoạt động theo mô hình phân tán với 3 tầng:

**Tầng 1: IoT Device Layer (ESP32)**
- Thu thập dữ liệu từ cảm biến vật lý
- Xử lý tín hiệu analog → digital (ADC 24-bit)
- Publish dữ liệu lên MQTT broker
- Nhận lệnh điều khiển từ cloud (subscribe)

**Tầng 2: Application Layer (Backend Server)**
- MQTT Client subscribe dữ liệu từ ESP32
- Lưu trữ vào PostgreSQL với timestamp
- Cung cấp RESTful API cho frontend
- Xử lý business logic (tính toán, validation)

**Tầng 3: Presentation Layer (Web Frontend)**
- Lấy dữ liệu qua REST API của BE (polling định kỳ)
- Hiển thị UI/UX dashboard
- Biểu đồ, lịch sử, thống kê
- Gửi lệnh cấu hình thiết bị (qua BE → MQTT)


### 2. Nguyên lý đo trọng lượng

#### 2.1. Load Cell và HX711

**Load Cell (Strain Gauge):**
- Nguyên lý: Hiệu ứng điện trở khi biến dạng
- Khi có lực nén/kéo → điện trở thay đổi → điện áp thay đổi
- Tín hiệu ra: mV (millivolt) rất nhỏ, cần khuếch đại

**HX711 ADC:**
- Khuếch đại tín hiệu từ Load Cell (Gain: 128x)
- Chuyển đổi analog → digital 24-bit (16.7 triệu mức)
- Giao tiếp với MCU qua 2 dây đơn giản (Data + Clock)
- Tốc độ: 10Hz hoặc 80Hz (có thể cấu hình)

#### 2.2. Quy trình xử lý tín hiệu
<div align="center">
<img src="docs\so_do_hx711.png" width="700"/>
</div>  
<p align="center"><em>Hình 13: Sơ đồ xử lý tín hiệu từ HX711</em></p>

### 3. Giao thức MQTT

#### 3.1. Tại sao dùng MQTT?

- **Lightweight**: Overhead thấp (~2 bytes header), tiết kiệm băng thông
- **Pub/Sub model**: Decoupling giữa publisher và subscriber
- **QoS levels**: Đảm bảo độ tin cậy (At most once, At least once, Exactly once)
- **Retained messages**: Client mới kết nối nhận được message cuối cùng
- **Last Will Testament**: Phát hiện thiết bị offline

#### 3.2. Cấu trúc Topic

Quy ước đặt tên: `scale_v1/{deviceId}/{data|cmd}` — mỗi thiết bị một nhánh riêng.

```
scale_v1/
└── {deviceId}/
    ├── data     # [ESP32 Pub → BE Sub]  thiết bị gửi lên server
    └── cmd      # [BE Pub → ESP32 Sub]  server gửi lệnh xuống thiết bị
```

**Chiều thiết bị → server** (`scale_v1/{deviceId}/data`) — gồm 5 loại bản tin, phân biệt bằng trường `type`:

| `type` | Mô tả | Payload (rút gọn) |
|--------|-------|-------------------|
| `weight`     | Kết quả một lượt cân | `{"type":"weight","deviceId":"...","weight":2.5,"weightStatus":"stable","seq":12}` |
| `config_ack` | Xác nhận đã áp dụng cấu hình | `{"type":"config_ack","deviceId":"...","success":true}` |
| `wifi_ack`   | Xác nhận đổi WiFi (có rollback) | `{"type":"wifi_ack","deviceId":"...","success":true,"ssid":"..."}` |
| `device_log` | Nhật ký thiết bị | `{"type":"device_log","deviceId":"...","level":"info","message":"..."}` |
| `heartbeat`  | Nhịp tim định kỳ (còn sống) | `{"type":"heartbeat","deviceId":"...","rssi":-60,"uptime":1234}` |

**Chiều server → thiết bị** (`scale_v1/{deviceId}/cmd`) — lệnh từ trang quản trị:

| Lệnh | Payload (rút gọn) |
|------|-------------------|
| Cập nhật cấu hình | `{"action":"update_config","name":"...","caliFactor":...,"offset":...}` |
| Đổi WiFi | `{"action":"update_wifi","ssid":"...","password":"..."}` |

**Worker subscribe:** `scale_v1/+/data` (wildcard nhận từ mọi thiết bị).

### 4. Database Schema

**Cơ sở dữ liệu gồm 6 bảng** (Prisma + PostgreSQL):

| Bảng (model) | Vai trò | Trường tiêu biểu |
|--------------|---------|------------------|
| `users` (User) | Tài khoản + xác thực | email, passwordHash, name, role (user/admin), notifyByEmail, resetCode |
| `user_info` (UserInfo) | Hồ sơ mở rộng (1–1 với User) | avatarUrl, phone, location, gender, birthDate, heightCm |
| `devices` (Device) | Thiết bị cân | deviceId, name, status, caliFactor, offset, rssi, uptimeSec, claimSecret |
| `claim_tickets` (ClaimTicket) | Vé giữ chỗ claim-first (TTL 30s) | userId, deviceId, expiresAt |
| `weight_records` (WeightRecord) | Lượt cân đã lưu | weight, status, timestamp, deviceId, userId, seq |
| `device_logs` (DeviceLog) | Nhật ký thiết bị | deviceId, level, message, timestamp |

**Quan hệ chính:**
- **User 1–1 UserInfo**, **User 1–1 ClaimTicket**, **User 1–N WeightRecord**
- **Device 1–N WeightRecord**, **Device 1–N DeviceLog**, **Device 1–N ClaimTicket**
- **Chống trùng khi gửi lại offline:** ràng buộc duy nhất `(deviceId, seq)` trên `weight_records`
- **Cascade Delete:** xóa Device/User → xóa các bản ghi liên quan (WeightRecord chuyển `userId` về null)

> Chi tiết đầy đủ xem `smart-scale-iot/BE/prisma/schema.prisma`.

- ERD (Entity Relationship Diagram)
<div align="center">
<img src="docs\erd_db.png" width="700"/>
</div>  
<p align="center"><em>Hình 14: ERD database</em></p>


### 5. Luồng dữ liệu End-to-End

**Độ trễ tham khảo:**
- ESP32 → MQTT Broker: ~20-50ms (WiFi)
- MQTT Broker → Worker → ghi DB: ~10-30ms
- Web hiển thị: theo nhịp polling REST của trình duyệt

**Kịch bản: người dùng cân một vật và xem kết quả trên web**
<div align="center">
<img src="docs\scale_sq_diagram.png" width="700"/>
</div>  
<p align="center"><em>Hình 15: Sequence Diagram</em></p>

## KẾT QUẢ

### 1. Thành tựu đạt được

**Hoàn thành đầy đủ hệ thống IoT 3 tầng**:
- Tầng Device: ESP32 với các cảm biến
- Tầng Server: Backend Node.js + Database
- Tầng Client: Web dashboard responsive

**Khả năng mở rộng**: 
- API RESTful cho tích hợp bên thứ 3
- MQTT cho luồng dữ liệu thiết bị; web cập nhật qua REST (BE relay)


### 2. Hướng phát triển tương lai

1. **Bảo mật & độ tin cậy**:
   - Bật TLS cho MQTT (cổng 8883) và HTTPS toàn hệ thống
   - Sao lưu cơ sở dữ liệu định kỳ

2. **Tính năng**:
   - Ứng dụng di động (React Native / Flutter)
   - Cảnh báo khi vượt ngưỡng (email / đẩy thông báo)
   - Gợi ý sức khỏe từ dữ liệu cân (BMI, xu hướng cân nặng)

3. **Triển khai**:
   - Đóng gói Docker, CI/CD (GitHub Actions)
   - Mở rộng nhiều thiết bị / nhiều điểm cân