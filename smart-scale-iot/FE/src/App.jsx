import { useEffect, useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './routes';
import { Sidebar } from './components/Sidebar';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './hooks/useAuth';
import { weightService } from './services/weightService';
import { deviceService } from './services/deviceService';
import { setActiveDeviceId } from './services/mqttService';
import { ScaleStatus } from './constants/scaleConstants';
import { transformMqttWeightData } from './utils/weightHandlers';

const MAX_CHART_POINTS = 50;

function AppContent() {
  const { user, loading: authLoading } = useAuth();

  const [mqttCurrentWeight, setMqttCurrentWeight] = useState({
    id: 'init', weight: 0, status: ScaleStatus.STABLE, timestamp: 0
  });
  const [history, setHistory] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [deviceInfo, setDeviceInfo] = useState({
    deviceId: '', name: '', status: 'Offline', lastSync: 0, caliFactor: 0, offset: 0
  });
  const [unit, setUnit] = useState('kg');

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

  // Đã login: layout đầy đủ với Sidebar
  return (
    <div className="relative flex min-h-screen w-full flex-col bg-gray-50 dark:bg-[#0e1214]">
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 p-4 lg:p-8 overflow-y-auto">
          <div className="w-full max-w-7xl mx-auto">
            <AppRoutes {...routesProps} />
          </div>
        </main>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
