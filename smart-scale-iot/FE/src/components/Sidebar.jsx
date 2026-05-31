import { NavLink, useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { useAuth } from '../hooks/useAuth';

const DEFAULT_AVATAR = 'https://lh3.googleusercontent.com/aida-public/AB6AXuBXKPLYnrBjhuakf0rkrK7I87OON1_Bi7VBb5OY1VeKQPxIJZj_BwMBG9ENLP5Uw3AK6I9QhRFpKAGyUALKJn-AjRPcCtzRf_dDVqahRUmfNb9Oof5ulci_xlNyw2lGeVSVK91dMEr-dsTKQ6_5EdliHEapxSxGZ5DKfzXfgg7soEEIoG8qUJX7SV_D1YQqG01aJrUs_H-mml1mQXqFlJ7_ev1xVWohNZuhCnH01EPex6ybPLJMqdShB9sXIXHaGkoGAnrPG0MuZXAw';

export const Sidebar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const userName = user?.name || 'Smart Scale';
  const userAvatar = user?.info?.avatarUrl || DEFAULT_AVATAR;
  const isAdmin = user?.role === 'admin';
  const userRole = isAdmin ? 'Admin' : 'Member';

  const navItems = [
    { path: '/', icon: 'dashboard', label: 'Dashboard', end: true },
    { path: '/history', icon: 'history', label: 'History Log' },
    { path: '/profile', icon: 'account_circle', label: 'User Profile' },
    { path: '/settings', icon: 'settings', label: 'Settings' },
    { path: '/admin/analytics', icon: 'monitoring', label: 'Analytics', adminOnly: true },
    { path: '/admin/devices', icon: 'memory', label: 'Devices', adminOnly: true },
  ];
  const visibleItems = navItems.filter((item) => !item.adminOnly || isAdmin);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside className="w-64 shrink-0 bg-white dark:bg-[#111618] p-4 flex flex-col justify-between border-r border-gray-200 dark:border-gray-800 md:flex">
      <div className="flex flex-col gap-8">
        {/* Logo & User */}
        <NavLink
          to="/profile"
          className="flex items-center gap-3 px-2 py-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-primary/10 rounded-lg transition-colors group"
          title="Go to User Profile"
        >
          <div
            className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10 group-hover:ring-2 ring-primary transition-all"
            style={{ backgroundImage: `url("${userAvatar}")` }}
          ></div>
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
              <p className="text-sm font-medium leading-normal">{item.label}</p>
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
        <span className="text-sm font-medium">Đăng xuất</span>
      </button>
    </aside>
  );
};
