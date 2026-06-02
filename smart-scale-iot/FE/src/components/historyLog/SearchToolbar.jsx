import React from 'react';
import { Search, X } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences';

const RANGES = [
  { val: 0, key: 'hist.range.all' },
  { val: 7, key: 'hist.range.7' },
  { val: 30, key: 'hist.range.30' },
  { val: 90, key: 'hist.range.90' },
];

const SELECT = "px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-primary cursor-pointer";

export const SearchToolbar = ({
  searchTerm, setSearchTerm,
  statusFilter, setStatusFilter,
  rangeDays, setRangeDays,
  onReset, hasActiveFilters,
}) => {
  const { t } = usePreferences();
  return (
    <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="relative max-w-sm w-full">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="w-4 h-4 text-gray-400" />
        </div>
        <input
          type="text"
          placeholder={t('hist.search')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 pr-4 py-2 w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select className={SELECT} value={rangeDays} onChange={(e) => setRangeDays(Number(e.target.value))}>
          {RANGES.map((r) => <option key={r.val} value={r.val}>{t(r.key)}</option>)}
        </select>
        <select className={SELECT} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">{t('hist.allStatus')}</option>
          <option value="stable">{t('hist.statusStable')}</option>
          <option value="unstable">{t('hist.statusUnstable')}</option>
        </select>
        {hasActiveFilters && (
          <button
            onClick={onReset}
            className="flex items-center gap-1 px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors active:scale-[0.98]"
          >
            <X className="w-4 h-4" />{t('hist.reset')}
          </button>
        )}
      </div>
    </div>
  );
};
