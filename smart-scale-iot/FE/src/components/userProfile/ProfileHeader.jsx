import React from 'react';
import { Icon } from '../Icon';
import { usePreferences } from '../../hooks/usePreferences';

export const ProfileHeader = ({
  userData,
  isEditing,
  onEdit,
  onCancel,
  onSave,
  onOpenImageEditor
}) => {
  const { t } = usePreferences();
  const initial = (userData.name || 'U').charAt(0).toUpperCase();
  const roleLabel = userData.role === 'admin' ? t('role.admin') : t('role.member');
  return (
    <div className="relative mb-16 sm:mb-20">
      <div
        className={`h-32 sm:h-40 lg:h-48 w-full rounded-xl bg-cover bg-center ${userData.coverUrl ? '' : 'bg-linear-to-r from-primary/30 to-primary/10'}`}
        style={userData.coverUrl ? { backgroundImage: `url("${userData.coverUrl}")` } : undefined}
      >
        <div className="absolute inset-0 bg-black/20 rounded-xl"></div>
      </div>

      <div className="absolute -bottom-12 sm:-bottom-16 left-4 sm:left-8 flex items-end gap-3 sm:gap-6">
        <div className="relative">
          {userData.avatarUrl ? (
            <div
              className="size-24 sm:size-32 rounded-full border-4 border-white dark:border-[#111618] bg-cover bg-center shadow-md"
              style={{ backgroundImage: `url("${userData.avatarUrl}")` }}
            ></div>
          ) : (
            <div className="size-24 sm:size-32 rounded-full border-4 border-white dark:border-[#111618] bg-primary/15 text-primary flex items-center justify-center text-4xl font-bold shadow-md">
              {initial}
            </div>
          )}
        </div>
        <div className="mb-2">
           <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white drop-shadow-sm sm:drop-shadow-none">{userData.name}</h1>
           <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 font-medium">{roleLabel}</p>
        </div>
      </div>

      <div className="absolute top-2 right-2 sm:top-4 sm:right-4 flex gap-2 sm:gap-3">
         {isEditing ? (
           <>
             <button onClick={onCancel}
                className="px-4 py-2 bg-white/90 backdrop-blur text-gray-700 rounded-lg text-sm font-medium hover:bg-white transition-colors">
                {t('common.cancel')}
              </button>
             <button onClick={onSave}
                className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 shadow-lg transition-colors">
                {t('prof.saveChanges')}
              </button>
           </>
         ) : (
           <>
             <button onClick={onOpenImageEditor}
                className="px-4 py-2 bg-white/90 backdrop-blur text-gray-700 rounded-lg text-sm font-medium hover:bg-white shadow-sm transition-colors flex items-center gap-2">
                <Icon name="image" className="text-base" />
                {t('prof.changePhotos')}
             </button>
             <button onClick={onEdit}
                className="px-4 py-2 bg-white/90 backdrop-blur text-gray-700 rounded-lg text-sm font-medium hover:bg-white shadow-sm transition-colors flex items-center gap-2">
                <Icon name="edit" className="text-base" />
                {t('prof.editProfile')}
             </button>
           </>
         )}
      </div>
    </div>
  );
};
