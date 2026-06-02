import React from 'react';
import { usePreferences } from '../../hooks/usePreferences';

export const Pagination = ({
  currentPage,
  setCurrentPage,
  itemsPerPage,
  totalItems,
  totalPages
}) => {
  const { t } = usePreferences();
  const from = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const to = Math.min(currentPage * itemsPerPage, totalItems);
  return (
    <div className="p-4 border-t border-gray-200 dark:border-gray-800 flex items-center justify-between">
      <span className="text-sm text-gray-500 dark:text-gray-400">
        {t('hist.showing', { from, to, total: totalItems })}
      </span>
      <div className="flex gap-2">
        <button
          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
          disabled={currentPage === 1}
          className="px-3 py-1 text-sm border border-gray-200 dark:border-gray-700 rounded-lg disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-600 dark:text-gray-300"
        >
          {t('common.previous')}
        </button>
        <button
          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
          disabled={currentPage === totalPages}
          className="px-3 py-1 text-sm border border-gray-200 dark:border-gray-700 rounded-lg disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-600 dark:text-gray-300"
        >
          {t('common.next')}
        </button>
      </div>
    </div>
  );
};
