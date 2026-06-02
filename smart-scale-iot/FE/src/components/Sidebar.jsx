import { NavLink, useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../hooks/usePreferences';

export const Sidebar = () => {
  const { user, logout } = useAuth();
  const { t } = usePreferences();
  const navigate = useNavigate();

  const userName = user?.name || 'Smart Scale';
  const avatarUrl = user?.info?.avatarUrl;
  const initial = userName.charAt(0).toUpperCase();
  const isAdmin = user?.role === 'admin';
  const userRole = isAdmin ? t('role.admin') : t('role.member');

  const navItems = [
    { path: '/', icon: 'dashboard', labelKey: 'nav.dashboard', end: true },
    { path: '/history', icon: 'history', labelKey: 'nav.history' },
    { path: '/profile', icon: 'account_circle', labelKey: 'nav.profile' },
    { path: '/admin/analytics', icon: 'monitoring', labelKey: 'nav.analytics', adminOnly: true },
    { path: '/admin/devices', icon: 'memory', labelKey: 'nav.devices', adminOnly: true },
    // Settings để CUỐI (convention app phổ biến) — với user thường vẫn là mục cuối sau Profile
    { path: '/settings', icon: 'settings', labelKey: 'nav.settings' },
  ];
  const visibleItems = navItems.filter((item) => !item.adminOnly || isAdmin);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside className="w-64 shrink-0 min-h-full bg-white dark:bg-[#111618] p-4 flex flex-col justify-between border-r border-gray-200 dark:border-gray-800 md:flex">
      <div className="flex flex-col gap-8">
        {/* Logo & User */}
        <NavLink
          to="/profile"
          className="flex items-center gap-3 px-2 py-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-primary/10 rounded-lg transition-colors group"
          title={t('nav.profile')}
        >
          {avatarUrl ? (
            <div
              className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10 group-hover:ring-2 ring-primary transition-all"
              style={{ backgroundImage: `url("${avatarUrl}")` }}
            ></div>
          ) : (
            <div className="aspect-square rounded-full size-10 bg-primary/15 text-primary flex items-center justify-center text-base font-bold group-hover:ring-2 ring-primary transition-all">
              {initial}
            </div>
          )}
          <div className="flex flex-col">
            <h1 className="text-gray-900 dark:text-white text-base font-semibold leading-normal group-hover:text-primary transition-colors">{userName}</h1>
            <p className="text-gray-500 dark:text-[#9cb0ba] text-sm font-normal leading-normal">{userRole}</p>
          </div>
        </NavLink>

        {/* Nav */}
        <nav className="flex flex-col gap-2">
          {visibleItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              className={({ isActive }) => `
                flex items-center gap-3 px-3 py-2 rounded-lg transition-colors
                ${isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-gray-500 dark:text-white hover:bg-gray-100 dark:hover:bg-primary/10'
                }
              `}
            >
              <Icon name={item.icon} />
              <p className="text-sm font-medium leading-normal">{t(item.labelKey)}</p>
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Logout pinned bottom */}
      <button
        onClick={handleLogout}
        className="flex items-center gap-3 px-3 py-2 rounded-lg text-gray-500 dark:text-white hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 transition-colors"
      >
        <Icon name="logout" />
        <span className="text-sm font-medium">{t('nav.logout')}</span>
      </button>
    </aside>
  );
};
