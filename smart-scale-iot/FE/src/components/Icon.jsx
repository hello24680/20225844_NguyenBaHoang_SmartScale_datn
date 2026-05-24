import {
  LayoutDashboard,
  History,
  Heart,
  Activity,
  User,
  Settings,
  Scale,
  Mail,
  Lock,
  UserPlus,
  LogOut,
  Loader2
} from 'lucide-react';

const iconMap = {
  dashboard: LayoutDashboard,
  history: History,
  health_and_safety: Heart,
  accessibility_new: Activity,
  account_circle: User,
  settings: Settings,
  scale: Scale,
  mail: Mail,
  lock: Lock,
  user_plus: UserPlus,
  logout: LogOut,
  loader: Loader2,
};

export const Icon = ({ name, className = "", size = 20 }) => {
  const IconComponent = iconMap[name];
  if (!IconComponent) return null;
  return <IconComponent size={size} className={className} />;
};
