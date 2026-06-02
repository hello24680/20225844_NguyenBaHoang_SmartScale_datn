import React, { useState, useMemo } from 'react';
import { weightService } from '../services/weightService';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../hooks/usePreferences';
import { StatsCard } from '../components/historyLog/StatsCard';
import { SearchToolbar } from '../components/historyLog/SearchToolbar';
import { HistoryTable } from '../components/historyLog/HistoryTable';
import { Pagination } from '../components/historyLog/Pagination';
import { calculateStats, formatWeight as formatWeightUtil, formatDate as formatDateUtil, formatTime as formatTimeUtil } from '../utils/weightUtils';

export const HistoryLog = ({ history = [], unit = 'kg', onDataChange }) => {
    const { t, lang } = usePreferences();
    const { user } = useAuth();
    const isAdmin = user?.role === 'admin';
    const locale = lang === 'vi' ? 'vi-VN' : 'en-US';

    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');   // all | stable | unstable
    const [rangeDays, setRangeDays] = useState(0);             // 0 = tất cả; 7 | 30 | 90
    const [currentPage, setCurrentPage] = useState(1);
    const [now] = useState(() => Date.now());   // mốc thời gian chốt 1 lần (tránh impure trong render)
    const itemsPerPage = 10;

    // Đổi filter → luôn về trang 1 (tránh kẹt ở trang rỗng)
    const onSearch = (v) => { setSearchTerm(v); setCurrentPage(1); };
    const onStatus = (v) => { setStatusFilter(v); setCurrentPage(1); };
    const onRange = (v) => { setRangeDays(v); setCurrentPage(1); };
    const onReset = () => { setSearchTerm(''); setStatusFilter('all'); setRangeDays(0); setCurrentPage(1); };
    const hasActiveFilters = searchTerm.trim() !== '' || statusFilter !== 'all' || rangeDays !== 0;

    // Chỉ admin xoá (dọn rác). User xem read-only.
    const handleDelete = async (id) => {
        if (!window.confirm(t('hist.confirmDelete'))) return;
        try {
            await weightService.deleteWeight(id);
            alert(t('hist.deleteSuccess'));
            if (onDataChange) onDataChange();
        } catch (error) {
            console.error('Error deleting record:', error);
            alert(t('hist.deleteFailed'));
        }
    };

    // Lọc: khoảng thời gian + trạng thái + search (cân nặng / ngày-giờ)
    const filteredHistory = useMemo(() => {
        const cutoff = rangeDays > 0 ? now - rangeDays * 86400000 : 0;
        const q = searchTerm.trim().toLowerCase();
        return history.filter((record) => {
            if (cutoff && record.timestamp < cutoff) return false;
            if (statusFilter !== 'all' && record.status !== statusFilter) return false;
            if (q) {
                const dt = `${formatDateUtil(record.timestamp, locale)} ${formatTimeUtil(record.timestamp, locale)}`.toLowerCase();
                if (!record.weight.toString().includes(q) && !dt.includes(q)) return false;
            }
            return true;
        });
    }, [history, searchTerm, statusFilter, rangeDays, now, locale]);

    const totalPages = Math.ceil(filteredHistory.length / itemsPerPage);
    const paginatedData = filteredHistory.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    const stats = useMemo(() => calculateStats(history), [history]);
    const formatWeight = (val) => formatWeightUtil(val, unit);
    const formatDate = (ts) => formatDateUtil(ts, locale);
    const formatTime = (ts) => formatTimeUtil(ts, locale);

    return (
        <div className="w-full max-w-7xl mx-auto animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('hist.title')}</h1>
                    <p className="text-gray-500 text-sm">{t('hist.subtitle')}</p>
                </div>
            </div>

            <StatsCard stats={stats} unit={unit} formatWeight={formatWeight} />

            <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden flex flex-col min-h-80 lg:min-h-125">
                <SearchToolbar
                    searchTerm={searchTerm} setSearchTerm={onSearch}
                    statusFilter={statusFilter} setStatusFilter={onStatus}
                    rangeDays={rangeDays} setRangeDays={onRange}
                    onReset={onReset} hasActiveFilters={hasActiveFilters}
                />

                <HistoryTable
                    paginatedData={paginatedData}
                    filteredHistory={filteredHistory}
                    unit={unit}
                    formatWeight={formatWeight}
                    formatDate={formatDate}
                    formatTime={formatTime}
                    onDelete={handleDelete}
                    isAdmin={isAdmin}
                />

                <Pagination
                    currentPage={currentPage}
                    setCurrentPage={setCurrentPage}
                    itemsPerPage={itemsPerPage}
                    totalItems={filteredHistory.length}
                    totalPages={totalPages}
                />
            </div>
        </div>
    );
};
