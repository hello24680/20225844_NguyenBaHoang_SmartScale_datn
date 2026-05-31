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
  Loader2,
  Menu,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Circle,
  Send,
  AlertCircle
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
  menu: Menu,
  eye: Eye,
  eye_off: EyeOff,
  key_round: KeyRound,
  shield_check: ShieldCheck,
  arrow_right: ArrowRight,
  arrow_left: ArrowLeft,
  check_circle: CheckCircle2,
  circle: Circle,
  send: Send,
  alert_circle: AlertCircle,
};

export const Icon = ({ name, className = "", size = 20 }) => {
  const IconComponent = iconMap[name];
  if (!IconComponent) return null;
  return <IconComponent size={size} className={className} />;
};
