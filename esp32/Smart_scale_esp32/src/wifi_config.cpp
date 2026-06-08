/*
 * =====================================================================
 * WiFi Configuration Module - Implementation (Using siotcore_sdk_v2)
 * =====================================================================
 * Wrapper for WiFiSelfEnroll library
 * Provides simple WiFi configuration with web interface
 * Includes Captive Portal for automatic redirect
 * Includes Web Weighing Interface with button
 */

#include "wifi_config.h"
#include "oled_display.h"
#include "constants.h"
#include <WiFi.h>
#include <WebServer.h>
#include <Preferences.h>
#include <LittleFS.h>
#include <ArduinoJson.h>
#include "device_config.h"

// External state machine variables from main.cpp
extern bool weighing_in_progress;
extern float last_weight;
extern int current_state;
extern void start_weighing();

// WiFi handler using siotcore library
static WiFiSelfEnroll* wifi_handler = nullptr;

// DNS Server for Captive Portal
static DNSServer* dns_server = nullptr;
static const byte DNS_PORT = 53;

// Web server for captive portal redirect and weighing interface
static WebServer* weigh_server = nullptr;

// Flag to check if we're in AP mode or captive portal mode
static bool is_captive_portal_active = false;

// HTML page for weighing interface
const char WEIGH_HTML[] PROGMEM = R"rawliteral(
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ESP32 Smart Scale</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            max-width: 500px;
            margin: 0 auto;
            padding: 20px;
            background: #f5f5f5;
            text-align: center;
        }
        .container {
            background: white;
            border-radius: 8px;
            padding: 30px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        h1 {
            color: #333;
            margin-bottom: 20px;
            font-size: 28px;
        }
        .status {
            padding: 12px;
            margin: 20px 0;
            border-radius: 5px;
            font-size: 16px;
            border: 2px solid #ddd;
        }
        .status.idle { 
            background: #f9f9f9; 
            color: #666;
            border-color: #ddd;
        }
        .status.busy { 
            background: #fff3cd; 
            color: #856404;
            border-color: #ffc107;
        }
        .status.complete { 
            background: #d4edda; 
            color: #155724;
            border-color: #28a745;
        }
        .weight {
            font-size: 42px;
            font-weight: bold;
            color: #333;
            margin: 20px 0;
        }
        button {
            background: #007bff;
            color: white;
            border: none;
            padding: 15px 50px;
            font-size: 20px;
            border-radius: 5px;
            cursor: pointer;
            transition: background 0.2s;
        }
        button:hover:not(:disabled) {
            background: #0056b3;
        }
        button:disabled {
            background: #ccc;
            cursor: not-allowed;
        }
        .info {
            font-size: 14px;
            color: #666;
            margin-top: 20px;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Smart Scale</h1>
        <div id="status" class="status idle">Ready</div>
        <div id="weight" class="weight">--</div>
        <button id="weighBtn" onclick="startWeigh()">CÂN</button>
        <div class="info">
            <p>Nhấn nút CÂN để bắt đầu cân</p>
            <p id="countdown"></p>
        </div>
    </div>
    
    <script>
        let updateInterval;
        
        function startWeigh() {
            fetch('/api/start-weigh')
                .then(r => r.json())
                .then(data => {
                    if (data.success) {
                        document.getElementById('weighBtn').disabled = true;
                        startStatusPolling();
                    } else {
                        alert(data.message || 'Lỗi: Đang cân');
                    }
                })
                .catch(err => alert('Lỗi kết nối'));
        }
        
        function startStatusPolling() {
            if (updateInterval) clearInterval(updateInterval);
            updateInterval = setInterval(updateStatus, 500);
        }
        
        function updateStatus() {
            fetch('/api/status')
                .then(r => r.json())
                .then(data => {
                    const statusDiv = document.getElementById('status');
                    const weightDiv = document.getElementById('weight');
                    const btnDiv = document.getElementById('weighBtn');
                    const countdownDiv = document.getElementById('countdown');
                    
                    if (data.busy) {
                        btnDiv.disabled = true;
                        statusDiv.className = 'status busy';
                        statusDiv.textContent = data.state_text;
                        
                        if (data.countdown > 0) {
                            countdownDiv.textContent = '⏱️ ' + data.countdown + ' giây';
                        } else {
                            countdownDiv.textContent = '';
                        }
                        
                        if (data.weight > 0) {
                            weightDiv.textContent = data.weight.toFixed(2) + ' kg';
                        }
                    } else {
                        btnDiv.disabled = false;
                        if (data.weight > 0) {
                            statusDiv.className = 'status complete';
                            statusDiv.textContent = '✅ Hoàn thành';
                            weightDiv.textContent = data.weight.toFixed(2) + ' kg';
                        } else {
                            statusDiv.className = 'status idle';
                            statusDiv.textContent = 'Sẵn sàng';
                            weightDiv.textContent = '--';
                        }
                        countdownDiv.textContent = '';
                        clearInterval(updateInterval);
                    }
                })
                .catch(err => console.error(err));
        }
        
        // Initial status check
        updateStatus();
        setInterval(updateStatus, 2000);
    </script>
</body>
</html>
)rawliteral";

// HTML redirect page
const char REDIRECT_HTML[] PROGMEM = R"rawliteral(
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta http-equiv="refresh" content="0; url=http://192.168.15.1/enroll">
    <script>window.location.href = "http://192.168.15.1/enroll";</script>
</head>
<body>
    <p>Redirecting to WiFi setup page...</p>
    <p>If not redirected, <a href="http://192.168.15.1/enroll">click here</a></p>
</body>
</html>
)rawliteral";

/**
 * Handle captive portal redirect for all requests
 */
void handle_captive_portal() {
    String url = weigh_server->uri();
    
    // If accessing root or any other page, redirect to setup page
    if (url != "/enroll" && url != "/cgi/scan" && url != "/cgi/save" && 
        url != "/cgi/settings" && url != "/restart") {
        weigh_server->send(200, "text/html", REDIRECT_HTML);
    } else {
        weigh_server->send(404, "text/plain", "Not found");
    }
}

/**
 * Setup DNS and Web server for Captive Portal
 */
void setup_captive_portal() {
    if (is_captive_portal_active) return;
    
    // Start DNS Server
    if (dns_server == nullptr) {
        dns_server = new DNSServer();
    }
    if (dns_server != nullptr) {
        dns_server->start(DNS_PORT, "*", IPAddress(192, 168, 15, 1));
        Serial.println("[Captive Portal] DNS Server started on 192.168.15.1");
    }
    
    is_captive_portal_active = true;
    Serial.println("[Captive Portal] Activated!");
}

/**
 * Stop Captive Portal services
 */
void stop_captive_portal() {
    if (dns_server != nullptr) {
        dns_server->stop();
        delete dns_server;
        dns_server = nullptr;
    }
    
    is_captive_portal_active = false;
    Serial.println("[Captive Portal] Deactivated!");
}

/**
 * Toggle Captive Portal on/off
 */
void wifi_toggle_captive_portal() {
    if (is_captive_portal_active) {
        stop_captive_portal();
        Serial.println("[System] Captive Portal OFF");
    } else {
        setup_captive_portal();
        Serial.println("[System] Captive Portal ON");
    }
}

/**
 * Process DNS requests (call in loop)
 */
void process_captive_portal() {
    if (is_captive_portal_active && dns_server != nullptr) {
        dns_server->processNextRequest();
    }
}

// =====================================================================
// WEB SERVER API HANDLERS
// =====================================================================

/**
 * API: Start weighing
 */
void handle_api_start_weigh() {
    if (weighing_in_progress) {
        weigh_server->send(200, "application/json", 
            "{\"success\":false,\"message\":\"Busy - already weighing\"}");
    } else {
        start_weighing();
        weigh_server->send(200, "application/json", 
            "{\"success\":true,\"message\":\"Weighing started\"}");
    }
}

/**
 * API: Get weighing status
 */
void handle_api_status() {
    String state_text = "Sẵn sàng";
    switch (current_state) {
        case 0: state_text = "Sẵn sàng"; break;   // W_IDLE
        case 1: state_text = "Đang cân"; break;    // W_SETTLING
        case 2: state_text = "Hoàn thành"; break;  // W_COMPLETE
    }

    String json = "{";
    json += "\"busy\":" + String(weighing_in_progress ? "true" : "false") + ",";
    json += "\"state\":" + String(current_state) + ",";
    json += "\"state_text\":\"" + state_text + "\",";
    json += "\"weight\":" + String(last_weight, 2);
    json += "}";

    weigh_server->send(200, "application/json", json);
}

/**
 * Handle main weighing page
 */
void handle_weigh_page() {
    weigh_server->send(200, "text/html", WEIGH_HTML);
}

/**
 * Start web server with weighing interface
 */
void wifi_start_weigh_server() {
    if (weigh_server != nullptr) {
        Serial.println("[Web Server] Already running");
        return;
    }
    
    weigh_server = new WebServer(80);
    
    if (weigh_server == nullptr) {
        Serial.println("[Web Server] ERROR: Failed to create server");
        return;
    }
    
    // Setup routes
    weigh_server->on("/", handle_weigh_page);
    weigh_server->on("/api/start-weigh", handle_api_start_weigh);
    weigh_server->on("/api/status", handle_api_status);
    weigh_server->onNotFound(handle_captive_portal);
    
    weigh_server->begin();
    Serial.println("[Web Server] Started on port 80");
    Serial.print("[Web Server] Access at: http://");
    Serial.println(wifi_get_ip());
}

/**
 * Handle web server requests (call in loop)
 */
void wifi_handle_weigh_server() {
    if (weigh_server != nullptr) {
        weigh_server->handleClient();
    }
    process_captive_portal();
}

/**
 * Initialize WiFi configuration system
 * This will:
 * 1. Try to connect to saved WiFi credentials
 * 2. If fails or BOOT button pressed, start AP mode with web interface
 * 3. Enable Captive Portal for automatic redirect
 * 4. Block until WiFi is configured and connected
 * 
 * Default AP credentials:
 * - SSID: "ESP32-SmartScale" 
 * - Password: "12345678"
 */
bool wifi_config_init() {
    Serial.println("\n[WiFi] Initializing WiFi configuration...");
    
    // Create WiFi handler
    wifi_handler = new WiFiSelfEnroll();
    
    if (wifi_handler == nullptr) {
        Serial.println("[WiFi] ERROR: Failed to create WiFi handler!");
        return false;
    }
    
    Serial.println("[WiFi] Starting WiFi configuration system...");
    Serial.println("[WiFi] ========================================");
    Serial.println("[WiFi] INSTRUCTIONS:");
    Serial.println("[WiFi] 1. If WiFi saved → Auto-connect");
    Serial.println("[WiFi] 2. If no WiFi or press BOOT button:");
    Serial.println("[WiFi]    - AP will start: ESP32-SmartScale");
    Serial.println("[WiFi]    - Password: 12345678");
    Serial.println("[WiFi]    - Connect your phone/laptop");
    Serial.println("[WiFi]    - Browser will AUTO-OPEN setup page!");
    Serial.println("[WiFi]    - (Or go to: http://192.168.15.1)");
    Serial.println("[WiFi] ========================================\n");
    
    // Check BOOT button (GPIO 9)
    pinMode(9, INPUT_PULLUP);
    delay(100);
    bool boot_pressed = (digitalRead(9) == LOW);
    
    if (boot_pressed) {
        Serial.println("[WiFi] BOOT button pressed - Forcing AP mode!");
    }
    
    // Check if WiFi is already configured
    wifi_handler->ReadWiFiConfig();
    String saved_ssid = String(wifi_handler->GetSSID());
    
    // // If no saved config, save default WiFi to flash
    // if (saved_ssid.length() == 0) {
    //     Serial.println("[WiFi] No saved config, writing default WiFi to flash...");
    //     Preferences prefs;
    //     prefs.begin("WiFiSelfEnroll", false);
    //     prefs.putString("ssid", DEFAULT_WIFI_SSID);
    //     prefs.putString("pass", DEFAULT_WIFI_PASSWORD);
    //     prefs.end();
        
    //     // Re-read config
    //     wifi_handler->ReadWiFiConfig();
    //     saved_ssid = String(wifi_handler->GetSSID());
    //     Serial.print("[WiFi] Default WiFi saved: ");
    //     Serial.println(saved_ssid);
    // }
    
    if (saved_ssid.length() > 0 && !boot_pressed) {
        // Try to connect to saved WiFi
        Serial.print("[WiFi] Found saved WiFi: ");
        Serial.println(saved_ssid);
        Serial.println("[WiFi] Attempting to connect...");
        
        if (wifi_handler->IsConfigOK()) {
            // Connected successfully
            Serial.println("\n[WiFi] ✓ WiFi Connected Successfully!");
            Serial.print("[WiFi] SSID: ");
            Serial.println(wifi_get_ssid());
            Serial.print("[WiFi] IP Address: ");
            Serial.println(wifi_get_ip());
            Serial.print("[WiFi] Signal Strength: ");
            Serial.print(WiFi.RSSI());
            Serial.println(" dBm\n");
            return true;
        }
        
        // Saved WiFi failed, try default WiFi from constants.h
        Serial.println("[WiFi] Saved WiFi failed, trying default WiFi...");
        Serial.print("[WiFi] Default SSID: ");
        Serial.println(DEFAULT_WIFI_SSID);
        
        WiFi.begin(DEFAULT_WIFI_SSID, DEFAULT_WIFI_PASSWORD);
        int attempts = 0;
        while (WiFi.status() != WL_CONNECTED && attempts < 20) {
            delay(500);
            Serial.print(".");
            attempts++;
        }
        Serial.println();
        
        if (WiFi.status() == WL_CONNECTED) {
            Serial.println("[WiFi] ✓ Connected to default WiFi!");
            Serial.print("[WiFi] IP Address: ");
            Serial.println(WiFi.localIP());
            Serial.print("[WiFi] Signal Strength: ");
            Serial.print(WiFi.RSSI());
            Serial.println(" dBm\n");
            return true;
        }
        
        Serial.println("[WiFi] Default WiFi also failed.");
    }
    
    // Ensure clean disconnect before starting AP mode
    WiFi.disconnect(true);
    WiFi.mode(WIFI_OFF);
    delay(1000); // Give LWIP time to cleanup

    Serial.println("[WiFi] Starting Access Point mode...");

    // Bring up AP FIRST so the lwip netif exists before the DNS server
    // tries to bind a UDP socket. Starting DNSServer with WiFi OFF causes
    // `assert failed: tcpip_send_msg_wait_sem ... (Invalid mbox)`.
    WiFi.mode(WIFI_AP_STA);
    if (!WiFi.softAP("ESP32-SmartScale", "12345678")) {
        Serial.println("[WiFi] ERROR: softAP() failed!");
        delay(2000);
        ESP.restart();
    }
    delay(200); // let the AP netif fully come up

    Serial.print("[WiFi] AP IP: ");
    Serial.println(WiFi.softAPIP());

    // Now it's safe to start the captive portal (DNS server)
    Serial.println("[WiFi] Starting Captive Portal...");
    setup_captive_portal();

    Serial.println("[WiFi] Captive Portal is ACTIVE!");
    Serial.println("[WiFi] Connect to 'ESP32-SmartScale' and browser will auto-open!\n");
    
    // Now we need to keep processing captive portal requests
    // while waiting for WiFi configuration
    unsigned long start_time = millis();
    const unsigned long timeout = 300000; // 5 minutes
    
    while (millis() - start_time < timeout) {
        process_captive_portal();
        delay(10);
        
        // Check if WiFi credentials were saved
        wifi_handler->ReadWiFiConfig();
        String new_ssid = String(wifi_handler->GetSSID());
        
        if (new_ssid.length() > 0 && new_ssid != saved_ssid) {
            Serial.println("\n[WiFi] New WiFi credentials detected!");
            Serial.println("[WiFi] Rebooting to connect...");
            delay(2000);
            ESP.restart();
        }
    }
    
    // Timeout - reboot
    Serial.println("[WiFi] Timeout - Rebooting...");
    ESP.restart();
    
    return false;
}

/**
 * Check if WiFi is connected
 */
bool wifi_is_connected() {
    return (WiFi.status() == WL_CONNECTED);
}

/**
 * Get connected WiFi SSID
 */
String wifi_get_ssid() {
    if (wifi_handler != nullptr) {
        return String(wifi_handler->GetSSID());
    }
    if (wifi_is_connected()) {
        return WiFi.SSID();
    }
    return "Not connected";
}

/**
 * Get IP address
 */
String wifi_get_ip() {
    if (wifi_is_connected()) {
        return WiFi.localIP().toString();
    }
    return "0.0.0.0";
}

/**
 * Update WiFi credentials and try to reconnect
 */
bool wifi_update_credentials(const String& ssid, const String& password) {
    Serial.println("\n[WiFi] Updating credentials...");
    Serial.print("[WiFi] New SSID: ");
    Serial.println(ssid);

    // Backup old SSID để log nếu rollback (NVS giữ creds cũ chưa save mới)
    String oldSsid = WiFi.SSID();
    Serial.print("[WiFi] Backup old SSID: ");
    Serial.println(oldSsid);

    // Disconnect current WiFi
    WiFi.disconnect();
    delay(100);

    // Try to connect to new WiFi với 15s timeout (30 × 500ms)
    WiFi.begin(ssid.c_str(), password.c_str());

    Serial.println("[WiFi] Connecting to new WiFi (15s timeout)...");
    int attempts = 0;
    while (WiFi.status() != WL_CONNECTED && attempts < 30) {
        delay(500);
        Serial.print(".");
        attempts++;
    }
    Serial.println();
    
    if (WiFi.status() == WL_CONNECTED) {
        Serial.println("[WiFi] ✓ Connected to new WiFi!");
        Serial.print("[WiFi] IP: ");
        Serial.println(WiFi.localIP());
        
        // Note: WiFi credentials will persist automatically in ESP32 NVS
        // No need to manually save when using WiFi.begin()
        
        return true;
    } else {
        Serial.println("[WiFi] ✗ Failed to connect to new WiFi");
        
        // Try to reconnect to old WiFi
        if (wifi_handler != nullptr) {
            wifi_handler->ReadWiFiConfig();
            String old_ssid = String(wifi_handler->GetSSID());
            if (old_ssid.length() > 0) {
                Serial.println("[WiFi] Reconnecting to previous WiFi...");
                wifi_handler->IsConfigOK(); // This will reconnect
            }
        }
        
        return false;
    }
}

/**
 * Monitor WiFi connection health
 * If disconnected for more than 30 seconds, automatically start AP mode
 * This prevents the device from being stuck without WiFi access
 */
static unsigned long last_wifi_check = 0;
static unsigned long wifi_disconnected_time = 0;
static bool wifi_fallback_active = false;
const unsigned long WIFI_CHECK_INTERVAL = 5000; // Check every 5 seconds
const unsigned long WIFI_FALLBACK_TIMEOUT = 30000; // 30 seconds without WiFi

void wifi_check_connection() {
    unsigned long now = millis();
    
    // Don't check too frequently
    if (now - last_wifi_check < WIFI_CHECK_INTERVAL) {
        return;
    }
    last_wifi_check = now;
    
    // If already in fallback mode, don't check
    if (wifi_fallback_active) {
        return;
    }
    
    // Check WiFi status
    if (WiFi.status() != WL_CONNECTED) {
        // WiFi disconnected
        if (wifi_disconnected_time == 0) {
            wifi_disconnected_time = now;
            Serial.println("\\n[WiFi] Connection lost! Starting fallback timer...");
        }
        
        // Check if disconnected for too long
        if (now - wifi_disconnected_time > WIFI_FALLBACK_TIMEOUT) {
            Serial.println("[WiFi] ⚠️ WiFi disconnected for 30+ seconds!");
            Serial.println("[WiFi] Starting AP mode for reconfiguration...");
            
            wifi_fallback_active = true;
            wifi_disconnected_time = 0;
            
            // Start AP mode for reconfiguration
            wifi_config_force_ap();
            
            // After reconfiguration, reboot
            Serial.println("[WiFi] Rebooting to apply new WiFi settings...");
            delay(2000);
            ESP.restart();
        }
    } else {
        // WiFi connected - reset disconnect timer
        if (wifi_disconnected_time > 0) {
            Serial.println("[WiFi] Connection restored!");
            wifi_disconnected_time = 0;
        }
    }
}

/**
 * Force WiFi configuration mode (ignores saved WiFi)
 * Opens AP mode for WiFi reconfiguration
 */
void wifi_config_force_ap() {
    Serial.println("\n[WiFi] Force WiFi Configuration Mode");
    Serial.println("[WiFi] ========================================");
    Serial.println("[WiFi] Starting WiFi configuration web interface...");
    Serial.println("[WiFi] This will take 5 minutes or until configured");
    Serial.println("[WiFi] ========================================\n");
    
    oled_set_page(OLED_AP_CONFIG);  // OLED page system handles display
    
    // Stop weighing web server to free port 80
    if (weigh_server != nullptr) {
        Serial.println("[WiFi] Stopping weighing web server...");
        weigh_server->stop();
        delete weigh_server;
        weigh_server = nullptr;
    }
    
    // Use WiFiSelfEnroll library to handle AP mode + web server
    if (wifi_handler != nullptr) {
        Serial.println("[WiFi] Starting WiFiSelfEnroll web interface...");
        wifi_handler->SetupStation("ESP32-SmartScale", "12345678");
        // Note: SetupStation() will block for 5 minutes or until config saved
        // It automatically reboots after saving new WiFi credentials
    }
    
    // If we get here, timeout occurred - reboot to restart properly
    Serial.println("[WiFi] Configuration timeout - Rebooting...");
    delay(2000);
    ESP.restart();
}

// =====================================================================
// HELPER FUNCTIONS FOR WEB INTERFACE
// =====================================================================

/**
 * Get weighing status for web interface
 */
bool wifi_get_weigh_status() {
    return weighing_in_progress;
}

/**
 * Get weighing state as string
 */
String wifi_get_weigh_state() {
    switch (current_state) {
        case 0: return "IDLE";
        case 1: return "SETTLING";
        case 2: return "COMPLETE";
        default: return "UNKNOWN";
    }
}

/**
 * Get last weight reading
 */
float wifi_get_last_weight() {
    return last_weight;
}

/**
 * Trigger weighing from web interface
 */
void wifi_trigger_weigh() {
    start_weighing();
}

// =====================================================================
// v2 (29/05/2026) — Non-blocking WiFi/AP/Offline state machine
// Thay luong blocking wifi_config_init()/WiFiSelfEnroll.
// Ref: docs/review/design/sta-ap-design.md + planning/sta-ap-implementation-plan.md
// (Cac ham cu wifi_config_init/_force_ap/_check_connection con day nhung
//  KHONG con duoc goi — don han + tach file la task refactor rieng.)
// =====================================================================

static Preferences wifiPrefs;

enum WifiState { WST_STA_TRY, WST_DEFAULT_TRY, WST_STA_RUN, WST_STA_RECONNECT, WST_OFFLINE, WST_AP };
static WifiState wstate = WST_OFFLINE;
static uint32_t  wstate_since = 0;
static bool      boot_from_empty_nvs = false;
static bool      force_offline = false;   // BT2 ép offline thủ công (RAM, không NVS)

// AP portal (192.168.4.1)
static WebServer apServer(80);
static DNSServer apDns;

// ---- NVS credential helpers ----
bool wifi_creds_load(String& ssid, String& pass) {
  wifiPrefs.begin("wifi", true);
  ssid = wifiPrefs.getString("ssid", "");
  pass = wifiPrefs.getString("pass", "");
  wifiPrefs.end();
  return ssid.length() > 0;
}
bool wifi_creds_save(const String& ssid, const String& pass) {
  wifiPrefs.begin("wifi", false);
  wifiPrefs.putString("ssid", ssid);
  wifiPrefs.putString("pass", pass);
  wifiPrefs.end();
  Serial.printf("[WiFi] creds saved: %s\n", ssid.c_str());
  return true;
}
bool wifi_creds_clear() {
  wifiPrefs.begin("wifi", false);
  bool ok = wifiPrefs.clear();
  wifiPrefs.end();
  return ok;
}
void wifi_set_force_ap_flag() {
  wifiPrefs.begin("wifi", false);
  wifiPrefs.putBool("force_ap", true);
  wifiPrefs.end();
}
bool wifi_take_force_ap_flag() {
  wifiPrefs.begin("wifi", false);
  bool f = wifiPrefs.getBool("force_ap", false);
  if (f) wifiPrefs.putBool("force_ap", false);
  wifiPrefs.end();
  return f;
}

// Dung web can local de nhuong port 80 cho AP portal
void wifi_stop_weigh_server() {
  if (weigh_server != nullptr) {
    weigh_server->stop();
    delete weigh_server;
    weigh_server = nullptr;
    Serial.println("[Web] weigh server stopped");
  }
}

// ---- LittleFS static file serving ----
static String contentType(const String& path) {
  if (path.endsWith(".html")) return "text/html";
  if (path.endsWith(".css"))  return "text/css";
  if (path.endsWith(".js"))   return "application/javascript";
  return "text/plain";
}
static bool serveFile(const String& path) {
  if (!LittleFS.exists(path)) return false;
  File f = LittleFS.open(path, "r");
  apServer.streamFile(f, contentType(path));
  f.close();
  return true;
}

// ---- portal handlers ----
static void handlePortalRoot() {
  if (!serveFile("/portal.html")) {
    apServer.send(200, "text/html",
      "<h3>Chua upload LittleFS</h3><p>Chay: pio run -t uploadfs</p>");
  }
}
static void handleInfo() {
  DeviceConfig c = device_get_config();
  StaticJsonDocument<192> doc;
  doc["deviceId"] = c.deviceId;
  doc["mac"]      = WiFi.macAddress();
  doc["fw"]       = "v0.4-staap";
  String out; serializeJson(doc, out);
  apServer.send(200, "application/json", out);
}
static void handleScan() {
  int n = WiFi.scanNetworks();
  StaticJsonDocument<1024> doc;
  JsonArray arr = doc.to<JsonArray>();
  for (int i = 0; i < n && i < 15; i++) {
    JsonObject o = arr.createNestedObject();
    o["ssid"] = WiFi.SSID(i);
    o["rssi"] = WiFi.RSSI(i);
  }
  String out; serializeJson(doc, out);
  WiFi.scanDelete();
  apServer.send(200, "application/json", out);
}
// Bug-fix loi: test ket noi STA bang creds moi TRUOC khi luu.
static void handleSave() {
  String ssid = apServer.arg("ssid");
  String pass = apServer.arg("pass");
  ssid.trim();
  if (ssid.length() == 0 || pass.length() < 8) {
    apServer.send(400, "application/json",
      "{\"ok\":false,\"error\":\"ssid trong hoac pass < 8 ky tu\"}");
    return;
  }
  Serial.printf("[Portal] test-connect '%s'...\n", ssid.c_str());
  WiFi.begin(ssid.c_str(), pass.c_str());      // AP_STA: AP van giu
  uint32_t t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 12000) {
    delay(200);
    apDns.processNextRequest();
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("[Portal] test OK -> luu + reboot");
    wifi_creds_save(ssid, pass);
    if (!serveFile("/success.html")) {
      apServer.send(200, "text/html", "<h3>Da luu. Dang khoi dong lai...</h3>");
    }
    delay(1000);
    ESP.restart();                              // creds da verify -> boot STA khong loop
  } else {
    Serial.println("[Portal] test FAIL -> giu AP");
    WiFi.disconnect();
    apServer.send(400, "application/json",
      "{\"ok\":false,\"error\":\"connect_failed\"}");
  }
}
static void handleCaptive() {
  if (serveFile(apServer.uri())) return;        // static file (style.css, app.js)
  apServer.sendHeader("Location", "http://192.168.4.1/", true);
  apServer.send(302, "text/plain", "");
}

// ---- AP mode (non-blocking) ----
void wifi_enter_ap() {
  Serial.println("[WiFi] === AP MODE ===");
  wifi_stop_weigh_server();
  // LittleFS đã mount 1 lần trong setup() (main.cpp) — KHÔNG remount ở đây (tránh hỏng FS).

  WiFi.mode(WIFI_AP_STA);    // AP_STA: /scan + /save test-connect can STA
  String mac = device_get_config().deviceId;       // 12 hex
  String suffix = (mac.length() >= 4) ? mac.substring(mac.length() - 4) : mac;
  String apSsid = "SmartScale-" + suffix;
  IPAddress ip(192, 168, 4, 1);
  WiFi.softAPConfig(ip, ip, IPAddress(255, 255, 255, 0));
  WiFi.softAP(apSsid.c_str(), "12345678");
  delay(200);
  Serial.printf("[WiFi] AP '%s' ip=%s\n", apSsid.c_str(), WiFi.softAPIP().toString().c_str());

  apDns.start(53, "*", ip);
  apServer.on("/",     HTTP_GET,  handlePortalRoot);
  apServer.on("/info", HTTP_GET,  handleInfo);
  apServer.on("/scan", HTTP_GET,  handleScan);
  apServer.on("/save", HTTP_POST, handleSave);
  apServer.onNotFound(handleCaptive);
  apServer.begin();

  oled_set_page(OLED_AP_CONFIG);
  wstate = WST_AP;
  wstate_since = millis();
}

// ---- state helpers ----
static void wifi_on_connected() {
  wstate = WST_STA_RUN;
  Serial.printf("[WiFi] STA_RUN ip=%s rssi=%d\n",
                WiFi.localIP().toString().c_str(), WiFi.RSSI());
  wifi_start_weigh_server();
}
static void wifi_enter_offline() {
  wstate = WST_OFFLINE;
  Serial.println("[WiFi] === OFFLINE (van can, khong AP, khong retry) ===");
}

// BT2 toggle: ép offline THẬT (ngắt STA) / online lại (nạp creds + nối lại → replay sẵn có).
// force_offline ở RAM → reboot quay về online bình thường.
void wifi_set_offline(bool on) {
  if (on) {
    force_offline = true;
    wifi_stop_weigh_server();
    WiFi.disconnect(true);            // tắt STA thật → mqtt rớt → cân khi offline sẽ buffer_append
    wstate = WST_OFFLINE; wstate_since = millis();
    Serial.println("[WiFi] === FORCE OFFLINE (BT2) ===");
  } else {
    force_offline = false;
    String ssid, pass;
    if (wifi_creds_load(ssid, pass)) {
      WiFi.mode(WIFI_STA);
      WiFi.begin(ssid.c_str(), pass.c_str());
      wstate = WST_STA_RECONNECT; wstate_since = millis();
      Serial.printf("[WiFi] FORCE ONLINE -> reconnect '%s'\n", ssid.c_str());
    } else {
      wstate = WST_OFFLINE; wstate_since = millis();   // NVS trống → vẫn offline
      Serial.println("[WiFi] FORCE ONLINE nhung NVS trong -> van offline");
    }
  }
}
bool wifi_is_forced_offline() { return force_offline; }

void wifi_setup() {
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);

  if (wifi_take_force_ap_flag()) {
    Serial.println("[WiFi] force_ap flag -> AP");
    wifi_enter_ap();
    return;
  }

  String ssid, pass;
  if (wifi_creds_load(ssid, pass)) {
    boot_from_empty_nvs = false;
    Serial.printf("[WiFi] STA try '%s'\n", ssid.c_str());
    WiFi.begin(ssid.c_str(), pass.c_str());
    wstate = WST_STA_TRY; wstate_since = millis();
    return;
  }

  // NVS trong (chua tung cau hinh)
#if ENABLE_DEFAULT_WIFI
  boot_from_empty_nvs = true;
  Serial.println("[WiFi] NVS trong -> thu DEFAULT_WIFI (dev)");
  WiFi.begin(DEFAULT_WIFI_SSID, DEFAULT_WIFI_PASSWORD);
  wstate = WST_DEFAULT_TRY; wstate_since = millis();
#else
  Serial.println("[WiFi] NVS trong -> AP (first boot)");
  wifi_enter_ap();
#endif
}

void wifi_tick() {
  uint32_t now = millis();
  switch (wstate) {
    case WST_STA_TRY:
      if (WiFi.status() == WL_CONNECTED) { wifi_on_connected(); }
      else if (now - wstate_since > STA_CONNECT_TIMEOUT_MS) {
#if ENABLE_DEFAULT_WIFI
        Serial.println("[WiFi] STA fail -> DEFAULT_WIFI (dev)");
        boot_from_empty_nvs = false;       // creds ton tai nhung fail -> OFFLINE neu default cung fail
        WiFi.begin(DEFAULT_WIFI_SSID, DEFAULT_WIFI_PASSWORD);
        wstate = WST_DEFAULT_TRY; wstate_since = now;
#else
        wifi_enter_offline();
#endif
      }
      break;

    case WST_DEFAULT_TRY:
      if (WiFi.status() == WL_CONNECTED) { wifi_on_connected(); }
      else if (now - wstate_since > DEFAULT_CONNECT_TIMEOUT_MS) {
        if (boot_from_empty_nvs) wifi_enter_ap();   // chua tung cau hinh -> AP
        else                     wifi_enter_offline();
      }
      break;

    case WST_STA_RUN:
      if (WiFi.status() != WL_CONNECTED) {
        Serial.println("[WiFi] lost -> RECONNECT");
        wstate = WST_STA_RECONNECT; wstate_since = now;
        WiFi.reconnect();
      }
      break;

    case WST_STA_RECONNECT:
      if (WiFi.status() == WL_CONNECTED) { wifi_on_connected(); }
      else if (now - wstate_since > STA_RECONNECT_TIMEOUT_MS) { wifi_enter_offline(); }
      break;

    case WST_OFFLINE:
      // Bo retry STA chu dong. Van tu hoi phuc neu WiFi tu len lai — TRU khi
      // force_offline (BT2 ep offline thu cong): giu offline, khong tu noi lai.
      if (!force_offline && WiFi.status() == WL_CONNECTED) { wifi_on_connected(); }
      break;

    case WST_AP:
      apDns.processNextRequest();
      apServer.handleClient();
      if (now - wstate_since > AP_TIMEOUT_MS) {
        Serial.println("[WiFi] AP timeout 5' -> reboot");
        ESP.restart();
      }
      break;
  }
}

bool wifi_is_offline() { return wstate == WST_OFFLINE; }
bool wifi_is_ap()      { return wstate == WST_AP; }
