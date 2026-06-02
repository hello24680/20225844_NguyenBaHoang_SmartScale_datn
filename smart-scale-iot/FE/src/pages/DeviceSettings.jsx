import React, { useState, useEffect, useRef } from 'react';
import { deviceService } from '../services/deviceService';
import { adminService } from '../services/adminService';
import { usePreferences } from '../hooks/usePreferences';
import { ConfigStatus } from '../constants/scaleConstants';
import { SettingsSidebar } from '../components/deviceSettings/SettingsSidebar';
import { GeneralTab } from '../components/deviceSettings/GeneralTab';
import { NetworkTab } from '../components/deviceSettings/NetworkTab';
import QrCard from '../components/settings/QrCard';

// Settings Tabs Configuration (labelKey → i18n)
const SETTINGS_TABS = [
  { id: 'general', labelKey: 'dev.tab.general', icon: 'tune' },
  { id: 'wifi',    labelKey: 'dev.tab.network', icon: 'wifi' },
  { id: 'qr',      labelKey: 'dev.tab.qr',      icon: 'qr_code_2' },
];

const REFETCH_AFTER_SUBMIT_MS = 5000;

export const DeviceSettings = () => {
  const { t } = usePreferences();
  const [activeTab, setActiveTab] = useState('general');
  const [loading, setLoading] = useState(true);

  const [devices, setDevices] = useState([]);
  const [selectedId, setSelectedId] = useState('');

  const [deviceName, setDeviceName] = useState('');
  const [caliFactor, setCaliFactor] = useState('');
  const [offset, setOffset] = useState('');
  const [configStatus, setConfigStatus] = useState(ConfigStatus.IDLE);
  const [configMessage, setConfigMessage] = useState('');

  const [ssid, setSsid] = useState('');
  const [password, setPassword] = useState('');
  const [wifiStatus, setWifiStatus] = useState(ConfigStatus.IDLE);
  const [wifiMessage, setWifiMessage] = useState('');
  const [currentSsid, setCurrentSsid] = useState('');
  const [isConnected, setIsConnected] = useState(false);

  const [deviceInfo, setDeviceInfo] = useState({
    deviceId: '', name: '', caliFactor: '',
    configPendingSince: null, configSyncedAt: null,
    wifiPendingSince: null, wifiSyncedAt: null, wifiSyncFailed: false,
    claimSecret: null, claimRotatedAt: null,
  });

  const refetchTimeoutRef = useRef(null);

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

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    loadDeviceInfo(selectedId);
  }, [selectedId]);

  const handleSaveConfig = async () => {
    setConfigStatus(ConfigStatus.SENDING);
    setConfigMessage(t('dev.msg.sendingConfig'));
    try {
      const resp = await adminService.updateConfig(selectedId, {
        name: deviceName,
        caliFactor: parseFloat(caliFactor),
        offset: parseInt(offset),
      });
      setConfigStatus(ConfigStatus.SUCCESS);
      setConfigMessage(resp.message || t('dev.msg.configSent'));

      if (refetchTimeoutRef.current) clearTimeout(refetchTimeoutRef.current);
      refetchTimeoutRef.current = setTimeout(() => loadDeviceInfo(selectedId), REFETCH_AFTER_SUBMIT_MS);
    } catch (err) {
      setConfigStatus(ConfigStatus.FAILED);
      const msg = err?.response?.data?.message || err.message || t('dev.msg.unknownError');
      setConfigMessage(msg);
    }
  };

  const handleSaveWifi = async () => {
    if (!ssid || !password) {
      setWifiStatus(ConfigStatus.FAILED);
      setWifiMessage(t('dev.msg.needWifi'));
      return;
    }
    setWifiStatus(ConfigStatus.SENDING);
    setWifiMessage(t('dev.msg.sendingWifi'));
    try {
      const resp = await adminService.updateWifi(selectedId, { ssid, password });
      setWifiStatus(ConfigStatus.SUCCESS);
      setWifiMessage(resp.message || t('dev.msg.wifiSent'));
      setCurrentSsid(ssid);
      setIsConnected(true);

      if (refetchTimeoutRef.current) clearTimeout(refetchTimeoutRef.current);
      refetchTimeoutRef.current = setTimeout(() => loadDeviceInfo(selectedId), 20000);
    } catch (err) {
      setWifiStatus(ConfigStatus.FAILED);
      const msg = err?.response?.data?.message || err.message || t('dev.msg.unknownError');
      setWifiMessage(msg);
    }
  };

  const renderConfigSyncBadge = () => {
    if (deviceInfo.configPendingSince) {
      return <span className="ml-2 text-xs text-yellow-600">{t('dev.pendingSync')}</span>;
    }
    if (deviceInfo.configSyncedAt) {
      return <span className="ml-2 text-xs text-green-600">{t('dev.synced')}</span>;
    }
    return null;
  };

  const renderWifiSyncBadge = () => {
    if (deviceInfo.wifiSyncFailed) {
      return <span className="ml-2 text-xs text-red-600">{t('dev.syncFailed')}</span>;
    }
    if (deviceInfo.wifiPendingSince) {
      return <span className="ml-2 text-xs text-yellow-600">{t('dev.testingWifi')}</span>;
    }
    if (deviceInfo.wifiSyncedAt) {
      return <span className="ml-2 text-xs text-green-600">{t('dev.synced')}</span>;
    }
    return null;
  };

  return (
    <div className="w-full max-w-4xl mx-auto animate-in fade-in duration-500">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('dev.title')}</h1>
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
      <p className="text-gray-500 text-sm mb-8">{t('dev.subtitle')}</p>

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
                  {t('dev.syncState')} {renderConfigSyncBadge() || <span className="text-xs text-gray-400">—</span>}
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
                  {t('dev.syncState')} {renderWifiSyncBadge() || <span className="text-xs text-gray-400">—</span>}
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
