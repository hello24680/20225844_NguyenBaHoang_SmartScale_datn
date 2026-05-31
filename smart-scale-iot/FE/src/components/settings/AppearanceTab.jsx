import { usePreferences } from '../../hooks/usePreferences';
import { Icon } from '../Icon';

const Card = ({ title, desc, children }) => (
  <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 mb-6">
    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
    {desc && <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">{desc}</p>}
    {children}
  </div>
);

const Seg = ({ value, current, onClick, icon, label }) => (
  <button onClick={onClick}
    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border transition-all active:scale-[0.98] ${
      value === current ? 'border-primary bg-primary/10 text-primary'
                        : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
    {icon && <Icon name={icon} size={18} />}{label}
  </button>
);

export const AppearanceTab = () => {
  const { theme, setTheme, unit, setUnit } = usePreferences();
  return (
    <>
      <Card title="Theme" desc="Chọn giao diện sáng / tối, hoặc theo hệ thống.">
        <div className="flex gap-2">
          <Seg value="light"  current={theme} onClick={() => setTheme('light')}  icon="light_mode" label="Sáng" />
          <Seg value="dark"   current={theme} onClick={() => setTheme('dark')}   icon="dark_mode"  label="Tối" />
          <Seg value="system" current={theme} onClick={() => setTheme('system')} icon="computer"   label="Hệ thống" />
        </div>
      </Card>
      <Card title="Đơn vị cân nặng" desc="Đơn vị mặc định khi hiển thị số cân.">
        <div className="flex gap-2 max-w-xs">
          <Seg value="kg" current={unit} onClick={() => setUnit('kg')} label="Kilogram (kg)" />
          <Seg value="lb" current={unit} onClick={() => setUnit('lb')} label="Pound (lb)" />
        </div>
      </Card>
    </>
  );
};
