import { useLiveBoard } from '../../hooks/useLiveBoard';
import { usePreferences } from '../../hooks/usePreferences';

// Hiển thị theo giờ VN (timestamp lưu UTC)
const fmtTime = (ts) =>
  new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts));
const fmtDate = (ts) =>
  new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' }).format(new Date(ts));

const CARD = "w-full overflow-hidden rounded-xl border border-slate-200/70 bg-white/60 shadow-[0_20px_55px_-25px_rgba(15,23,42,0.45)] backdrop-blur-md dark:border-white/15 dark:bg-[#0a2540]/55 dark:shadow-2xl";

// Khối cân trực tiếp công khai = 2 card: "Cân mới nhất" (số to mặt cân) TRÊN + bảng lịch sử DƯỚI.
// Một lần poll qua useLiveBoard (chỉ khối này re-render); variant: 'login' (7 dòng) | 'tv' (10 dòng).
export function LiveBoard({ variant = 'login' }) {
  const { t } = usePreferences();
  const isTv = variant === 'tv';
  const { rows, status } = useLiveBoard();
  const latest = rows[0];
  const shown = rows.slice(0, isTv ? 10 : 7);
  // Cột cố định (KHÔNG auto) để header + body thẳng hàng tuyệt đối: STT | thời gian (1fr) | cân
  const grid = isTv ? 'grid-cols-[4rem_1fr_8rem]' : 'grid-cols-[3rem_1fr_5rem]';

  // Chỉ báo "live" dùng chung cho cả 2 card
  const liveDot = (
    <span className={`ml-auto inline-flex items-center gap-2 font-mono tracking-widest text-emerald-600 dark:text-emerald-300 ${isTv ? 'text-sm' : 'text-[10.5px]'}`}>
      <span className={`rounded-full ${isTv ? 'h-2.5 w-2.5' : 'h-2 w-2'} ${
        status === 'live' ? 'animate-pulse bg-emerald-500 dark:bg-emerald-400' : status === 'error' ? 'bg-slate-400' : 'bg-amber-500 dark:bg-amber-400'
      }`} />
      {status === 'error' ? t('board.offline') : t('board.live')}
    </span>
  );

  return (
    <div className={`flex flex-col ${isTv ? 'gap-5' : 'gap-4'}`}>
      {/* CARD 1 — "Cân mới nhất": số to mô phỏng mặt cân, liếc là biết */}
      <div className={CARD}>
        <div className={`px-5 ${isTv ? 'py-6' : 'py-5'}`}>
          <div className="flex items-center gap-2">
            <p className={`font-mono uppercase tracking-wider text-slate-500 dark:text-white/45 ${isTv ? 'text-sm' : 'text-[10px]'}`}>{t('board.latestLabel')}</p>
            {liveDot}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className={`font-mono font-bold leading-none tabular-nums ${latest ? 'text-slate-900 dark:text-white' : 'text-slate-300 dark:text-white/25'} ${isTv ? 'text-8xl' : 'text-6xl sm:text-7xl'}`}>
              {latest ? Number(latest.weight).toFixed(2) : '—.—'}
            </span>
            <span className={`font-medium text-slate-500 dark:text-white/55 ${isTv ? 'text-4xl' : 'text-xl'}`}>kg</span>
          </div>
          {latest && (
            <p className={`mt-1.5 font-mono text-slate-500 dark:text-white/45 ${isTv ? 'text-lg' : 'text-xs'}`}>
              {fmtTime(latest.timestamp)} · {fmtDate(latest.timestamp)}
            </p>
          )}
        </div>
      </div>

      {/* CARD 2 — bảng lịch sử các lượt cân */}
      <div className={CARD}>
        {/* Header */}
        <div className="flex items-center gap-2 border-b border-slate-200/70 px-5 py-3 dark:border-white/10">
          <h2 className={`font-semibold text-slate-800 dark:text-white ${isTv ? 'text-2xl' : 'text-[15px]'}`}>{t('board.liveTitle')}</h2>
          {liveDot}
        </div>

        {/* Hàng tiêu đề */}
        <div className={`grid ${grid} gap-3 border-b border-slate-200/70 px-5 py-2 font-mono uppercase tracking-wider text-slate-500 dark:border-white/5 dark:text-white/40 ${isTv ? 'text-xs' : 'text-[10px]'}`}>
          <div>{t('board.stt')}</div>
          <div className="text-center">{t('board.time')}</div>
          <div className="text-right">{t('board.weight')}</div>
        </div>

        {/* Body */}
        {shown.length === 0 ? (
          <div className={`px-5 text-center text-slate-500 dark:text-white/50 ${isTv ? 'py-16 text-lg' : 'py-10 text-sm'}`}>{t('board.empty')}</div>
        ) : (
          <ul>
            {shown.map((r, i) => (
              <li
                key={r.id}
                className={`relative grid ${grid} items-center gap-3 border-b border-slate-200/60 px-5 last:border-0 dark:border-white/5 ${isTv ? 'h-14' : 'h-11'}`}
              >
                {i === 0 && <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r bg-primary" />}
                <span className={`font-mono text-slate-500 dark:text-white/55 ${isTv ? 'text-lg' : 'text-[13px]'}`}>#{r.id}</span>
                <span className="flex flex-col items-center font-mono leading-tight">
                  <span className={`text-slate-500 dark:text-white/40 ${isTv ? 'text-xs' : 'text-[10px]'}`}>{fmtDate(r.timestamp)}</span>
                  <span className={`text-slate-700 dark:text-white/75 ${isTv ? 'text-base' : 'text-[13px]'}`}>{fmtTime(r.timestamp)}</span>
                </span>
                <span className={`whitespace-nowrap text-right font-mono font-bold ${i === 0 ? 'text-primary' : 'text-slate-900 dark:text-white'} ${isTv ? 'text-3xl' : 'text-lg'}`}>
                  {Number(r.weight).toFixed(2)}
                  <span className={`ml-1 font-normal text-slate-500 dark:text-white/50 ${isTv ? 'text-base' : 'text-xs'}`}>kg</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
