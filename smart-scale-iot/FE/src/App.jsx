import { useEffect, useState } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { AppRoutes } from './routes';
import { Sidebar } from './components/Sidebar';
import { AppErrorBoundary } from './components/ErrorBoundary';
import { Icon } from './components/Icon';
import { SmartScaleMark } from './components/SmartScaleLogo';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { PreferencesProvider } from './contexts/PreferencesContext';
import { useAuth } from './hooks/useAuth';
import { usePreferences } from './hooks/usePreferences';
import { weightService } from './services/weightService';
import { deviceService } from './services/deviceService';

const POLL_INTERVAL_MS = 60000; // 1 phút (nút "Làm mới" để cập nhật ngay khi cần)
const CHROMELESS_PATHS = ['/board']; // trang full màn hình (TV), không Sidebar dù đã đăng nhập

function AppContent() {
  const { user, loading: authLoading } = useAuth();
  const location = useLocation();

  // Auto-close mobile drawer khi route change (kể cả programmatic navigate khi logout)
  useEffect(() => {
    const checkbox = document.getElementById('main-drawer');
    if (checkbox) checkbox.checked = false;
  }, [location.pathname]);

  const [history, setHistory] = useState([]);
  const [deviceInfo, setDeviceInfo] = useState({
    deviceId: '', name: '', status: 'Offline', lastSync: 0, caliFactor: 0, offset: 0
  });
  const [lastUpdated, setLastUpdated] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const { unit, setUnit } = usePreferences();

  // 1 nguồn dữ liệu = DB (không còn MQTT FE). currentRecord = lượt mới nhất (history[0]).
  const loadData = async () => {
    try {
      const historyData = await weightService.getHistory();
      setHistory(historyData);
      const deviceData = await deviceService.getInfo();
      setDeviceInfo(deviceData);
      setLastUpdated(Date.now());
    } catch (error) {
      console.error('[App] Error loading data from BE:', error);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Load + poll mỗi 1 phút khi đã login
  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
    const id = setInterval(loadData, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [user]);

  // Hydrate auth lần đầu — hiển thị spinner full screen
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#0e1214]">
        <span className="loading loading-spinner loading-lg text-primary"></span>
      </div>
    );
  }

  const currentRecord = history[0] || { weight: 0, status: 'stable', timestamp: 0 };

  const routesProps = {
    currentRecord,
    history,
    deviceInfo,
    unit,
    setUnit,
    lastUpdated,
    onRefresh: handleRefresh,
    refreshing,
    onDataChange: loadData,
  };

  // Chưa login HOẶC trang chromeless (/board cho TV) → render bare, KHÔNG Sidebar
  if (!user || CHROMELESS_PATHS.includes(location.pathname)) {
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
          <div className="flex items-center gap-2">
            <SmartScaleMark className="text-primary" size={22} />
            <h1 className="text-base font-semibold text-gray-900 dark:text-white">Smart Scale</h1>
          </div>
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
            <AppErrorBoundary>
              <AppContent />
            </AppErrorBoundary>
          </ToastProvider>
        </PreferencesProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
