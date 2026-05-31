import { useEffect, useState } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { AppRoutes } from './routes';
import { Sidebar } from './components/Sidebar';
import { Icon } from './components/Icon';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { PreferencesProvider } from './contexts/PreferencesContext';
import { useAuth } from './hooks/useAuth';
import { usePreferences } from './hooks/usePreferences';
import { weightService } from './services/weightService';
import { deviceService } from './services/deviceService';
import { setActiveDeviceId } from './services/mqttService';
import { ScaleStatus } from './constants/scaleConstants';
import { transformMqttWeightData } from './utils/weightHandlers';

const MAX_CHART_POINTS = 50;

function AppContent() {
  const { user, loading: authLoading } = useAuth();
  const location = useLocation();

  // Auto-close mobile drawer khi route change (kể cả programmatic navigate khi logout)
  useEffect(() => {
    const checkbox = document.getElementById('main-drawer');
    if (checkbox) checkbox.checked = false;
  }, [location.pathname]);

  const [mqttCurrentWeight, setMqttCurrentWeight] = useState({
    id: 'init', weight: 0, status: ScaleStatus.STABLE, timestamp: 0
  });
  const [history, setHistory] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [deviceInfo, setDeviceInfo] = useState({
    deviceId: '', name: '', status: 'Offline', lastSync: 0, caliFactor: 0, offset: 0
  });
  const { unit, setUnit } = usePreferences();

  const handleMqttWeightReceived = (data) => {
    const record = transformMqttWeightData(data);
    setMqttCurrentWeight(record);
  };

  const loadData = async () => {
    try {
      const historyData = await weightService.getHistory();
      setHistory(historyData);
      if (historyData.length > 0) {
        setChartData(historyData.slice(0, MAX_CHART_POINTS).reverse());
      }

      const deviceData = await deviceService.getInfo();
      setDeviceInfo(deviceData);
      if (deviceData?.deviceId) setActiveDeviceId(deviceData.deviceId);
    } catch (error) {
      console.error('[App] Error loading data from BE:', error);
    }
  };

  // Chỉ load data sau khi user đã login (các API protected)
  useEffect(() => {
    if (user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadData();
    }
  }, [user]);

  // Hydrate auth lần đầu — hiển thị spinner full screen
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#0e1214]">
        <span className="loading loading-spinner loading-lg text-primary"></span>
      </div>
    );
  }

  const routesProps = {
    currentRecord: mqttCurrentWeight,
    chartData,
    deviceInfo,
    history,
    unit,
    setUnit,
    onMqttWeightReceived: handleMqttWeightReceived,
    onDataChange: loadData
  };

  // Chưa login: route system tự render LoginPage/RegisterPage (public);
  // các route khác bị PrivateRoute redirect sang /login.
  if (!user) {
    return <AppRoutes {...routesProps} />;
  }

  // Đã login: layout đầy đủ với Sidebar + drawer pattern trên mobile
  return (
    <div className="drawer lg:drawer-open min-h-screen">
      <input id="main-drawer" type="checkbox" className="drawer-toggle" />

      {/* Content area */}
      <div className="drawer-content flex flex-col bg-gray-50 dark:bg-[#0e1214] min-h-screen">
        {/* Topbar mobile — chỉ hiện < lg */}
        <header className="lg:hidden flex items-center justify-between p-3 bg-white dark:bg-[#111618] border-b border-gray-200 dark:border-gray-800 sticky top-0 z-30">
          <label htmlFor="main-drawer" className="btn btn-square btn-ghost" aria-label="Open menu">
            <Icon name="menu" />
          </label>
          <h1 className="text-base font-semibold text-gray-900 dark:text-white">Smart Scale</h1>
          <div className="w-10" aria-hidden="true"></div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <div className="w-full max-w-7xl mx-auto">
            <AppRoutes {...routesProps} />
          </div>
        </main>
      </div>

      {/* Sidebar */}
      <div className="drawer-side z-40">
        <label htmlFor="main-drawer" className="drawer-overlay" aria-label="Close menu"></label>
        <Sidebar />
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PreferencesProvider>
          <ToastProvider>
            <AppContent />
          </ToastProvider>
        </PreferencesProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
