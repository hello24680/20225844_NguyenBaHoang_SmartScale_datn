import React from 'react';
import { Icon } from '../Icon';
import { usePreferences } from '../../hooks/usePreferences';
import { formatDate } from '../../utils/weightUtils';

const INPUT = "w-full p-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-900 dark:text-white focus:ring-1 focus:ring-primary outline-none";
const LABEL = "text-gray-500 dark:text-gray-400 text-xs uppercase font-bold";
const VALUE = "text-gray-900 dark:text-white font-medium";

// Tiêu đề mỗi cột: icon-chip có chút màu (3 thông tin quan trọng) + nhãn
const Head = ({ icon, tone, label }) => (
  <div className="flex items-center gap-2 mb-1.5">
    <span className={`size-7 rounded-lg flex items-center justify-center shrink-0 ${tone}`}>
      <Icon name={icon} size={16} />
    </span>
    <p className={LABEL}>{label}</p>
  </div>
);

// Card: Giới tính · Ngày sinh · Chiều cao (đều sửa được)
export const MetricsCard = ({ userData, isEditing, setUserData }) => {
  const { t, lang } = usePreferences();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const genderLabel = userData.gender ? t(`prof.gender.${userData.gender}`) : t('prof.notSet');

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{t('prof.metrics')}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
        {/* Giới tính */}
        <div>
          <Head icon="person" tone="bg-primary/10 text-primary" label={t('prof.gender')} />
          {isEditing ? (
            <select value={userData.gender || ''} onChange={(e) => setUserData({ ...userData, gender: e.target.value || null })} className={INPUT}>
              <option value="">{t('prof.notSet')}</option>
              <option value="male">{t('prof.gender.male')}</option>
              <option value="female">{t('prof.gender.female')}</option>
              <option value="other">{t('prof.gender.other')}</option>
            </select>
          ) : (
            <p className={VALUE}>{genderLabel}</p>
          )}
        </div>

        {/* Ngày sinh */}
        <div>
          <Head icon="calendar_month" tone="bg-violet-500/10 text-violet-600 dark:text-violet-400" label={t('prof.birthDate')} />
          {isEditing ? (
            <input type="date" value={userData.birthDate ? String(userData.birthDate).slice(0, 10) : ''}
              onChange={(e) => setUserData({ ...userData, birthDate: e.target.value || null })} className={INPUT} />
          ) : (
            <p className={VALUE}>{userData.birthDate ? formatDate(userData.birthDate, locale) : t('prof.notSet')}</p>
          )}
        </div>

        {/* Chiều cao */}
        <div>
          <Head icon="ruler" tone="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" label={t('prof.height')} />
          {isEditing ? (
            <input type="number" min="0" step="0.1" value={userData.heightCm ?? ''}
              onChange={(e) => setUserData({ ...userData, heightCm: e.target.value })} placeholder="cm" className={INPUT} />
          ) : (
            <p className={VALUE}>{userData.heightCm ? `${userData.heightCm} cm` : t('prof.notSet')}</p>
          )}
        </div>
      </div>
    </div>
  );
};
