import { useState, useEffect } from 'react';
import { weightService } from '../services/weightService';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../hooks/usePreferences';
import { StatsCard } from '../components/historyLog/StatsCard';
import { SearchToolbar } from '../components/historyLog/SearchToolbar';
import { HistoryTable } from '../components/historyLog/HistoryTable';
import { Pagination } from '../components/historyLog/Pagination';
import { formatWeight as formatWeightUtil, formatDate as formatDateUtil, formatTime as formatTimeUtil } from '../utils/weightUtils';

const ITEMS_PER_PAGE = 10;

export const HistoryLog = ({ unit = 'kg', onDataChange }) => {
    const { t, lang } = usePreferences();
    const { user } = useAuth();
    const isAdmin = user?.role === 'admin';
    const locale = lang === 'vi' ? 'vi-VN' : 'en-US';

    // Trang hiện tại + tổng thật (phân trang server-side)
    const [rows, setRows] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    // Thẻ thống kê: toàn tập của chủ sở hữu (admin = toàn DB, user = của mình), KHÔNG theo filter bảng
    const [stats, setStats] = useState({ newestWeight: 0, maxWeight: 0, minWeight: 0, totalRecords: 0 });

    const [searchInput, setSearchInput] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');   // all | stable | unstable
    const [rangeDays, setRangeDays] = useState(0);             // 0 = tất cả; 7 | 30 | 90
    const [currentPage, setCurrentPage] = useState(1);
    const [refreshKey, setRefreshKey] = useState(0);           // bump → nạp lại trang + stats (sau khi xoá)

    // Debounce ô tìm 350ms + về trang 1 (setState async trong setTimeout → không vướng rule React 19)
    useEffect(() => {
        const id = setTimeout(() => { setDebouncedSearch(searchInput); setCurrentPage(1); }, 350);
        return () => clearTimeout(id);
    }, [searchInput]);

    // Nạp 1 trang theo filter. (Không setState đồng bộ trong effect — spinner chỉ hiện lần đầu
    // qua state loading khởi tạo=true; các lần đổi trang/filter giữ dữ liệu cũ tới khi có dữ liệu mới → đỡ nhấp nháy.)
    useEffect(() => {
        let alive = true;
        weightService.getHistoryPage({ page: currentPage, limit: ITEMS_PER_PAGE, status: statusFilter, rangeDays, q: debouncedSearch })
            .then(({ rows: r, total: tt }) => {
                if (!alive) return;
                setTotal(tt);
                const maxPage = Math.max(1, Math.ceil(tt / ITEMS_PER_PAGE));
                if (currentPage > maxPage) { setCurrentPage(maxPage); return; }   // xoá hết trang cuối → lùi trang, effect chạy lại
                setRows(r);
            })
            .catch(() => { if (alive) { setRows([]); setTotal(0); } })
            .finally(() => { if (alive) setLoading(false); });
        return () => { alive = false; };
    }, [currentPage, statusFilter, rangeDays, debouncedSearch, refreshKey]);

    // Nạp thống kê (toàn tập; nạp lại khi xoá qua refreshKey)
    useEffect(() => {
        weightService.getWeightStats()
            .then((s) => setStats({ newestWeight: s.newest, maxWeight: s.max, minWeight: s.min, totalRecords: s.total }))
            .catch(() => {});
    }, [refreshKey]);

    // Đổi filter → luôn về trang 1 (tránh kẹt ở trang rỗng)
    const onStatus = (v) => { setStatusFilter(v); setCurrentPage(1); };
    const onRange = (v) => { setRangeDays(v); setCurrentPage(1); };
    const onReset = () => { setSearchInput(''); setStatusFilter('all'); setRangeDays(0); setCurrentPage(1); };
    const hasActiveFilters = searchInput.trim() !== '' || statusFilter !== 'all' || rangeDays !== 0;

    // Chỉ admin xoá (dọn rác). User xem read-only.
    const handleDelete = async (id) => {
        if (!window.confirm(t('hist.confirmDelete'))) return;
        try {
            await weightService.deleteWeight(id);
            alert(t('hist.deleteSuccess'));
            setRefreshKey((k) => k + 1);       // refetch trang + stats
            if (onDataChange) onDataChange();   // đồng bộ Dashboard (history chung)
        } catch (error) {
            console.error('Error deleting record:', error);
            alert(t('hist.deleteFailed'));
        }
    };

    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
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
                    searchTerm={searchInput} setSearchTerm={setSearchInput}
                    statusFilter={statusFilter} setStatusFilter={onStatus}
                    rangeDays={rangeDays} setRangeDays={onRange}
                    onReset={onReset} hasActiveFilters={hasActiveFilters}
                />

                {loading && rows.length === 0 ? (
                    <div className="flex-1 flex justify-center items-center py-20">
                        <span className="loading loading-spinner loading-lg text-primary" />
                    </div>
                ) : (
                    <HistoryTable
                        paginatedData={rows}
                        filteredHistory={rows}
                        unit={unit}
                        formatWeight={formatWeight}
                        formatDate={formatDate}
                        formatTime={formatTime}
                        onDelete={handleDelete}
                        isAdmin={isAdmin}
                    />
                )}

                <Pagination
                    currentPage={currentPage}
                    setCurrentPage={setCurrentPage}
                    itemsPerPage={ITEMS_PER_PAGE}
                    totalItems={total}
                    totalPages={totalPages}
                />
            </div>
        </div>
    );
};
