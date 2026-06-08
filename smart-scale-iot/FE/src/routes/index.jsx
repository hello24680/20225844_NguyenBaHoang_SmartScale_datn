import { Routes, Route } from 'react-router-dom';
import { Dashboard } from '../pages/Dashboard';
import { HistoryLog } from '../pages/HistoryLog';
import { UserProfile } from '../pages/UserProfile';
import { DeviceSettings } from '../pages/DeviceSettings';
import { Settings } from '../pages/Settings';
import { AdminAnalytics } from '../pages/AdminAnalytics';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { ClaimPage } from '../pages/ClaimPage';
import { BoardPage } from '../pages/BoardPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PrivateRoute } from '../components/PrivateRoute';

export const AppRoutes = ({
  currentRecord,
  history,
  unit,
  setUnit,
  lastUpdated,
  onRefresh,
  refreshing,
  onDataChange
}) => {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password"  element={<ResetPasswordPage />} />
      <Route path="/claim/:deviceId" element={<ClaimPage />} />
      <Route path="/board" element={<BoardPage />} />

      {/* Protected */}
      <Route path="/" element={
        <PrivateRoute>
          <Dashboard
            currentRecord={currentRecord}
            history={history}
            unit={unit}
            setUnit={setUnit}
            lastUpdated={lastUpdated}
            onRefresh={onRefresh}
            refreshing={refreshing}
          />
        </PrivateRoute>
      } />
      <Route path="/history" element={
        <PrivateRoute>
          <HistoryLog history={history} unit={unit} onDataChange={onDataChange} />
        </PrivateRoute>
      } />
      <Route path="/profile" element={
        <PrivateRoute><UserProfile /></PrivateRoute>
      } />
      <Route path="/settings" element={
        <PrivateRoute><Settings /></PrivateRoute>
      } />

      {/* Admin only */}
      <Route path="/admin/analytics" element={
        <PrivateRoute adminOnly><AdminAnalytics /></PrivateRoute>
      } />
      <Route path="/admin/devices" element={
        <PrivateRoute adminOnly><DeviceSettings /></PrivateRoute>
      } />

      {/* Placeholder */}
      <Route path="/wellness" element={<PrivateRoute><ComingSoonPage page="Wellness Goals" /></PrivateRoute>} />
      <Route path="/balance"  element={<PrivateRoute><ComingSoonPage page="Balance Analysis" /></PrivateRoute>} />

      {/* Catch-all → trang 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};

const ComingSoonPage = ({ page }) => (
  <div className="flex items-center justify-center h-96 animate-in fade-in">
    <div className="text-center">
      <p className="text-gray-900 dark:text-white text-lg font-semibold mb-2">{page}</p>
      <p className="text-gray-500 dark:text-gray-400 text-sm">This page will be implemented soon</p>
    </div>
  </div>
);
