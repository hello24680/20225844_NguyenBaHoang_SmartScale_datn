import React from 'react';
import { Icon } from '../Icon';
import { usePreferences } from '../../hooks/usePreferences';
import { formatDate } from '../../utils/weightUtils';

export const AboutCard = ({ userData, isEditing, setUserData }) => {
  const { t, lang } = usePreferences();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6 h-full">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{t('prof.about')}</h2>
      <div className="space-y-4">
         <div className="flex items-start gap-3 text-sm">
            <Icon name="person" className="text-gray-400 mt-0.5" />
            <div>
               <p className="text-gray-500 dark:text-gray-400 text-xs uppercase font-bold mb-1">{t('prof.fullName')}</p>
               {isEditing ? (
                 <input type="text" value={userData.name}
                   onChange={(e) => setUserData({...userData, name: e.target.value})}
                   className="w-full p-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-900 dark:text-white focus:ring-1 focus:ring-primary outline-none" />
               ) : (
                 <p className="text-gray-900 dark:text-white font-medium">{userData.name}</p>
               )}
            </div>
         </div>

         <div className="flex items-start gap-3 text-sm">
            <Icon name="mail" className="text-gray-400 mt-0.5" />
            <div>
               <p className="text-gray-500 dark:text-gray-400 text-xs uppercase font-bold mb-1">{t('auth.email')}</p>
                {isEditing ? (
                 <input type="email" value={userData.email}
                   onChange={(e) => setUserData({...userData, email: e.target.value})}
                   className="w-full p-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-900 dark:text-white focus:ring-1 focus:ring-primary outline-none" />
               ) : (
                 <p className="text-gray-900 dark:text-white font-medium">{userData.email}</p>
               )}
            </div>
         </div>

         <div className="flex items-start gap-3 text-sm">
            <Icon name="location_on" className="text-gray-400 mt-0.5" />
            <div>
               <p className="text-gray-500 dark:text-gray-400 text-xs uppercase font-bold mb-1">{t('prof.location')}</p>
                {isEditing ? (
                 <input type="text" value={userData.location || ''}
                   onChange={(e) => setUserData({...userData, location: e.target.value})}
                   className="w-full p-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-900 dark:text-white focus:ring-1 focus:ring-primary outline-none" />
               ) : (
                 <p className="text-gray-900 dark:text-white font-medium">{userData.location || t('prof.notSet')}</p>
               )}
            </div>
         </div>

        <div className="flex items-start gap-3 text-sm">
          <Icon name="phone" className="text-gray-400 mt-0.5" />
          <div>
              <p className="text-gray-500 dark:text-gray-400 text-xs uppercase font-bold mb-1">{t('prof.phone')}</p>
              {isEditing ? (
                <input type="text" value={userData.phone || ''}
                  onChange={(e) => setUserData({...userData, phone: e.target.value})}
                  className="w-full p-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-900 dark:text-white focus:ring-1 focus:ring-primary outline-none" />
              ) : (
                <p className="text-gray-900 dark:text-white font-medium">{userData.phone || t('prof.notSet')}</p>
              )}
          </div>
        </div>

         <div className="flex items-start gap-3 text-sm">
            <Icon name="calendar_month" className="text-gray-400 mt-0.5" />
            <div>
               <p className="text-gray-500 dark:text-gray-400 text-xs uppercase font-bold mb-1">{t('prof.joined')}</p>
               <p className="text-gray-900 dark:text-white font-medium">{userData.joinDate ? formatDate(userData.joinDate, locale) : t('prof.notSet')}</p>
            </div>
         </div>
      </div>
    </div>
  );
};
