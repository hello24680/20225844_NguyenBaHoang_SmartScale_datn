import { Icon } from '../Icon';

/**
 * Màn lỗi dùng chung (Taste): icon tròn trên + tiêu đề + thông báo ngắn ở dưới + (tùy chọn) hành động.
 * Dùng cho cả ErrorBoundary (render crash) lẫn trang 404. Theme-aware, nền slate trung tính.
 */
export function ErrorScreen({ icon = 'alert_circle', tone = 'red', title, message, children }) {
  const toneCls = tone === 'amber'
    ? 'bg-amber-500/10 text-amber-500 dark:text-amber-400'
    : 'bg-red-500/10 text-red-500 dark:text-red-400';

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-slate-100 px-6 text-center dark:bg-[#0e1214]">
      <div className={`flex h-16 w-16 items-center justify-center rounded-full ${toneCls}`}>
        <Icon name={icon} size={32} />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold text-slate-800 dark:text-white">{title}</h1>
        {message && <p className="max-w-sm text-sm text-slate-500 dark:text-gray-400">{message}</p>}
      </div>
      {children}
    </div>
  );
}
