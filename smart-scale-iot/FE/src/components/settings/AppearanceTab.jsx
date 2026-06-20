import { usePreferences } from '../../hooks/usePreferences';
import { Icon } from '../Icon';

const Card = ({ title, desc, children }) => (
  <div className="flex flex-col bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-6">
    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
    {desc && <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">{desc}</p>}
    <div className="mt-auto">{children}</div>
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
  const { theme, setTheme, unit, setUnit, lang, setLang, t } = usePreferences();
  return (
    <div className="space-y-6">
      <Card title={t('settings.theme')} desc={t('settings.themeDesc')}>
        <div className="flex gap-2">
          <Seg value="light"  current={theme} onClick={() => setTheme('light')}  icon="light_mode" label={t('settings.theme.light')} />
          <Seg value="dark"   current={theme} onClick={() => setTheme('dark')}   icon="dark_mode"  label={t('settings.theme.dark')} />
          <Seg value="system" current={theme} onClick={() => setTheme('system')} icon="computer"   label={t('settings.theme.system')} />
        </div>
      </Card>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <Card title={t('settings.unit')} desc={t('settings.unitDesc')}>
          <div className="flex gap-2">
            <Seg value="kg"  current={unit} onClick={() => setUnit('kg')}  label={t('settings.unit.kg')} />
            <Seg value="lbs" current={unit} onClick={() => setUnit('lbs')} label={t('settings.unit.lb')} />
          </div>
        </Card>
        <Card title={t('settings.lang')} desc={t('settings.langDesc')}>
          <div className="flex gap-2">
            <Seg value="vi" current={lang} onClick={() => setLang('vi')} label={t('settings.lang.vi')} />
            <Seg value="ja" current={lang} onClick={() => setLang('ja')} label={t('settings.lang.ja')} />
            <Seg value="en" current={lang} onClick={() => setLang('en')} label={t('settings.lang.en')} />
          </div>
        </Card>
      </div>
    </div>
  );
};
