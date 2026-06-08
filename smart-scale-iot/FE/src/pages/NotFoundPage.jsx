import { Link } from 'react-router-dom';
import { ErrorScreen } from '../components/common/ErrorScreen';
import { usePreferences } from '../hooks/usePreferences';

// Trang 404 — thay cho việc redirect lặng về '/'. Icon + thông báo ngắn + nút về trang chủ.
export const NotFoundPage = () => {
  const { t } = usePreferences();
  return (
    <ErrorScreen icon="alert_circle" tone="amber" title={t('notFound.title')} message={t('notFound.desc')}>
      <Link to="/" className="btn border-none bg-primary text-white hover:bg-primary/90">{t('error.home')}</Link>
    </ErrorScreen>
  );
};
