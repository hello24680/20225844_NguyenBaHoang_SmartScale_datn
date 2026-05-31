import React, { useState, useEffect, useRef } from 'react';
import { deviceService } from '../services/deviceService';
import { adminService } from '../services/adminService';
import { ConfigStatus } from '../constants/scaleConstants';
import { SettingsSidebar } from '../components/deviceSettings/SettingsSidebar';
import { GeneralTab } from '../components/deviceSettings/GeneralTab';
import { NetworkTab } from '../components/deviceSettings/NetworkTab';
import QrCard from '../components/settings/QrCard';

// Settings Tabs Configuration
const SETTINGS_TABS = [
  { id: 'general', label: 'General', icon: 'tune' },
  { id: 'wifi',    label: 'Network', icon: 'wifi' },
  { id: 'qr',      label: 'QR Claim', icon: 'qr_code_2' },
];

// Refetch interval (ms) sau khi user submit để thấy badge cập nhật
const REFETCH_AFTER_SUBMIT_MS = 5000;

export const DeviceSettings = () => {
  const [activeTab, setActiveTab] = useState('general');
  const [loading, setLoading] = useState(true);

  // Danh sách cân (admin) + cân đang chọn — selector đa-cân, auto khi chỉ 1
  const [devices, setDevices] = useState([]);
  const [selectedId, setSelectedId] = useState('');

  // General settings state
  const [deviceName, setDeviceName] = useState('');
  const [caliFactor, setCaliFactor] = useState('');
  const [offset, setOffset] = useState('');
  const [configStatus, setConfigStatus] = useState(ConfigStatus.IDLE);
  const [configMessage, setConfigMessage] = useState('');

  // Network settings state
  const [ssid, setSsid] = useState('');
  const [password, setPassword] = useState('');
  const [wifiStatus, setWifiStatus] = useState(ConfigStatus.IDLE);
  const [wifiMessage, setWifiMessage] = useState('');
  const [currentSsid, setCurrentSsid] = useState('');
  const [isConnected, setIsConnected] = useState(false);

  // Device info + sync tracking
  const [deviceInfo, setDeviceInfo] = useState({
    deviceId: '',
    name: '',
    caliFactor: '',
    configPendingSince: null,
    configSyncedAt: null,
    wifiPendingSince: null,
    wifiSyncedAt: null,
    wifiSyncFailed: false,
    claimSecret: null,
    claimRotatedAt: null,
  });

  const refetchTimeoutRef = useRef(null);

  // Tải thông tin chi tiết 1 cân (admin endpoint — page này đã adminOnly)
  const loadDeviceInfo = async (id) => {
    if (!id) return;
    try {
      const adminResp = await adminService.getDevice(id);
      const d = adminResp?.device;
      if (d) {
        setDeviceName(d.name || '');
        setCaliFactor(String(d.caliFactor ?? ''));
        setOffset(String(d.offset ?? 0));
        setDeviceInfo({
          deviceId: d.deviceId,
          name: d.name,
          caliFactor: d.caliFactor,
          configPendingSince: d.configPendingSince,
          configSyncedAt: d.configSyncedAt,
          wifiPendingSince: d.wifiPendingSince,
          wifiSyncedAt: d.wifiSyncedAt,
          wifiSyncFailed: d.wifiSyncFailed,
          claimSecret: d.claimSecret,
          claimRotatedAt: d.claimRotatedAt,
        });
      }
    } catch (err) {
      console.error('Failed to load device info:', err);
    } finally {
      setLoading(false);
    }
  };

  // Mount: lấy danh sách cân → chọn mặc định (cân mặc định của user nếu có, else cân đầu).
  useEffect(() => {
    (async () => {
      try {
        const list = await adminService.listDevices();
        setDevices(list || []);
        let def = list?.[0]?.deviceId || '';
        try {
          const info = await deviceService.getInfo();
          if (info?.deviceId && list?.some((d) => d.deviceId === info.deviceId)) def = info.deviceId;
        } catch { /* không có default → giữ cân đầu */ }
        if (def) setSelectedId(def);
        else setLoading(false);
      } catch (err) {
        // Không list được (hiếm — đã sau adminOnly) → fallback /device
        console.warn('[DeviceSettings] listDevices failed, fallback /device:', err.message);
        try {
          const info = await deviceService.getInfo();
          if (info?.deviceId) {
            setDevices([{ deviceId: info.deviceId, name: info.name }]);
            setSelectedId(info.deviceId);
          } else setLoading(false);
        } catch { setLoading(false); }
      }
    })();
    return () => {
      if (refetchTimeoutRef.current) clearTimeout(refetchTimeoutRef.current);
    };
  }, []);

  // Đổi cân đang chọn → tải lại chi tiết
  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    loadDeviceInfo(selectedId);
  }, [selectedId]);

  // ─── Save handlers — gọi REST admin endpoint ──────────────────────────────
  const handleSaveConfig = async () => {
    setConfigStatus(ConfigStatus.SENDING);
    setConfigMessage('Đang gửi cấu hình tới ESP32 qua MQTT...');
    try {
      const resp = await adminService.updateConfig(selectedId, {
        name: deviceName,
        caliFactor: parseFloat(caliFactor),
        offset: parseInt(offset),
      });
      setConfigStatus(ConfigStatus.SUCCESS);
      setConfigMessage(resp.message || 'Đã gửi cấu hình. Chờ ESP32 xác nhận...');

      // Refetch để thấy syncedAt update (sau khi ESP32 ACK qua MQTT → Worker update DB)
      if (refetchTimeoutRef.current) clearTimeout(refetchTimeoutRef.current);
      refetchTimeoutRef.current = setTimeout(() => loadDeviceInfo(selectedId), REFETCH_AFTER_SUBMIT_MS);
    } catch (err) {
      setConfigStatus(ConfigStatus.FAILED);
      const msg = err?.response?.data?.message || err.message || 'Lỗi không xác định';
      setConfigMessage(msg);
    }
  };

  const handleSaveWifi = async () => {
    if (!ssid || !password) {
      setWifiStatus(ConfigStatus.FAILED);
      setWifiMessage('Vui lòng nhập SSID + password');
      return;
    }
    setWifiStatus(ConfigStatus.SENDING);
    setWifiMessage('Đang gửi WiFi mới tới ESP32 (15s test + rollback nếu fail)...');
    try {
      const resp = await adminService.updateWifi(selectedId, { ssid, password });
      setWifiStatus(ConfigStatus.SUCCESS);
      setWifiMessage(resp.message || 'Đã gửi. Chờ ESP32 test 15s...');
      setCurrentSsid(ssid);
      setIsConnected(true);

      if (refetchTimeoutRef.current) clearTimeout(refetchTimeoutRef.current);
      // WiFi test mất 15s + rollback time → đợi 20s rồi refetch
      refetchTimeoutRef.current = setTimeout(() => loadDeviceInfo(selectedId), 20000);
    } catch (err) {
      setWifiStatus(ConfigStatus.FAILED);
      const msg = err?.response?.data?.message || err.message || 'Lỗi không xác định';
      setWifiMessage(msg);
    }
  };

  // Sync badge inline (đặt cuối block để gắn vào tab nếu sau này cần)
  const renderConfigSyncBadge = () => {
    if (deviceInfo.configPendingSince) {
      return <span className="ml-2 text-xs text-yellow-600">Pending sync</span>;
    }
    if (deviceInfo.configSyncedAt) {
      const ago = Math.round((Date.now() - new Date(deviceInfo.configSyncedAt).getTime()) / 1000);
      return <span className="ml-2 text-xs text-green-600">Synced {ago}s ago</span>;
    }
    return null;
  };

  const renderWifiSyncBadge = () => {
    if (deviceInfo.wifiSyncFailed) {
      return <span className="ml-2 text-xs text-red-600">Sync failed (rolled back)</span>;
    }
    if (deviceInfo.wifiPendingSince) {
      return <span className="ml-2 text-xs text-yellow-600">Testing WiFi mới...</span>;
    }
    if (deviceInfo.wifiSyncedAt) {
      const ago = Math.round((Date.now() - new Date(deviceInfo.wifiSyncedAt).getTime()) / 1000);
      return <span className="ml-2 text-xs text-green-600">Synced {ago}s ago</span>;
    }
    return null;
  };

  return (
    <div className="w-full max-w-4xl mx-auto animate-in fade-in duration-500">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Device Settings</h1>
        {devices.length > 0 && (
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="text-sm rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0e1214] text-gray-900 dark:text-white px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {devices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>{d.name || d.deviceId} ({d.deviceId})</option>
            ))}
          </select>
        )}
      </div>
      <p className="text-gray-500 text-sm mb-8">Manage hardware configuration for ESP32 Smart Scale.</p>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <SettingsSidebar
            SETTINGS_TABS={SETTINGS_TABS}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            deviceInfo={deviceInfo}
            MOCK_DEVICE_INFO={{ model: 'ESP32-WROOM-32' }}
          />

          <div className="lg:col-span-3 space-y-4">
            {activeTab === 'general' && (
              <>
                <div className="text-sm text-gray-500">
                  Sync state: {renderConfigSyncBadge() || <span className="text-xs text-gray-400">—</span>}
                </div>
                <GeneralTab
                  deviceName={deviceName}
                  setDeviceName={setDeviceName}
                  caliFactor={caliFactor}
                  setCaliFactor={setCaliFactor}
                  offset={offset}
                  setOffset={setOffset}
                  configStatus={configStatus}
                  configMessage={configMessage}
                  onSave={handleSaveConfig}
                />
              </>
            )}

            {activeTab === 'wifi' && (
              <>
                <div className="text-sm text-gray-500">
                  Sync state: {renderWifiSyncBadge() || <span className="text-xs text-gray-400">—</span>}
                </div>
                <NetworkTab
                  ssid={ssid}
                  setSsid={setSsid}
                  password={password}
                  setPassword={setPassword}
                  wifiStatus={wifiStatus}
                  wifiMessage={wifiMessage}
                  currentSsid={currentSsid}
                  isConnected={isConnected}
                  onSave={handleSaveWifi}
                />
              </>
            )}

            {activeTab === 'qr' && (
              <QrCard
                deviceId={deviceInfo.deviceId}
                claimSecret={deviceInfo.claimSecret}
                claimRotatedAt={deviceInfo.claimRotatedAt}
                onRotated={() => loadDeviceInfo(selectedId)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
