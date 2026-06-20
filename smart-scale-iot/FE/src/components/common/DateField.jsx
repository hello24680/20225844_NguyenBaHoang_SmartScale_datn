import { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Icon } from '../Icon';
import { usePreferences } from '../../hooks/usePreferences';

const MIN_YEAR = 1920;
const pad = (n) => String(n).padStart(2, '0');

// 'YYYY-MM-DD' → { y, m, d } (m: 1-12) | null
const parseISO = (s) => {
  if (!s) return null;
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return { y, m, d };
};

// { y, m, d } → chuỗi hiển thị theo locale (vi: dd/mm/yyyy · en: mm/dd/yyyy)
const fmtText = (parts, lang) => {
  if (!parts) return '';
  const { y, m, d } = parts;
  if (lang === 'vi') return `${pad(d)}/${pad(m)}/${y}`;
  if (lang === 'ja') return `${y}/${pad(m)}/${pad(d)}`;
  return `${pad(m)}/${pad(d)}/${y}`;
};

// chuỗi gõ tay → 'YYYY-MM-DD' | null (parse rộng rãi: chấp nhận / - .)
const parseText = (text, lang) => {
  const parts = text.split(/[/\-.]/).map((x) => Number(x.trim()));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [d, m, y] = lang === 'vi' ? parts : lang === 'ja' ? [parts[2], parts[1], parts[0]] : [parts[1], parts[0], parts[2]];
  if (y < MIN_YEAR || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null; // ngày thật
  return `${y}-${pad(m)}-${pad(d)}`;
};

// Date field gõ tay được + lịch popup (mũi tên đổi tháng · bấm tiêu đề mở lưới năm cuộn gọn — hợp ngày sinh).
// value: 'YYYY-MM-DD' | '' | null ; onChange(iso | null). Giữ nguyên hợp đồng với input[type=date] cũ.
export const DateField = ({ value, onChange, className = '' }) => {
  const { t, lang, locale } = usePreferences();
  const localeTag = locale;
  const ref = useRef(null);

  const [today] = useState(() => { const n = new Date(); return { y: n.getFullYear(), m: n.getMonth(), d: n.getDate() }; });
  const [open, setOpen] = useState(false);
  const [yearView, setYearView] = useState(false);
  const [text, setText] = useState(() => fmtText(parseISO(value), lang));
  const [view, setView] = useState(() => {
    const s = parseISO(value);
    return s ? { y: s.y, m: s.m - 1 } : { y: today.y, m: today.m };
  });

  // Đồng bộ text khi value/locale đổi từ ngoài (không setState trong effect — chỉnh ngay trong render)
  const syncKey = `${value || ''}|${lang}`;
  const [prevKey, setPrevKey] = useState(syncKey);
  if (syncKey !== prevKey) { setPrevKey(syncKey); setText(fmtText(parseISO(value), lang)); }

  // Bấm ra ngoài → đóng popup
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const monthNames = useMemo(
    () => Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(localeTag, { month: 'long' }).format(new Date(2020, i, 1))),
    [localeTag]
  );
  const years = useMemo(() => { const a = []; for (let y = today.y; y >= MIN_YEAR; y--) a.push(y); return a; }, [today.y]);
  const weekdays = lang === 'vi' ? ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] : lang === 'ja' ? ['日', '月', '火', '水', '木', '金', '土'] : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  const sel = parseISO(value);
  const placeholder = lang === 'vi' ? 'dd/mm/yyyy' : lang === 'ja' ? 'yyyy/mm/dd' : 'mm/dd/yyyy';

  const commitText = () => {
    if (text.trim() === '') { onChange(null); return; }
    const iso = parseText(text, lang);
    if (iso) { onChange(iso); setText(fmtText(parseISO(iso), lang)); }
    else { setText(fmtText(sel, lang)); } // gõ sai → khôi phục giá trị hợp lệ cũ
  };

  const openPicker = () => {
    const s = parseISO(value);
    setView(s ? { y: s.y, m: s.m - 1 } : { y: today.y, m: today.m });
    setYearView(false);
    setOpen((o) => !o);
  };

  // Đổi tháng bằng mũi tên (tự cuộn năm, kẹp trong [MIN_YEAR, năm nay])
  const shiftMonth = (delta) => setView((v) => {
    const base = new Date(v.y, v.m + delta, 1);
    const y = base.getFullYear();
    if (y < MIN_YEAR) return { y: MIN_YEAR, m: 0 };
    if (y > today.y) return { y: today.y, m: 11 };
    return { y, m: base.getMonth() };
  });

  const pick = (day) => {
    const iso = `${view.y}-${pad(view.m + 1)}-${pad(day)}`;
    onChange(iso);
    setText(fmtText({ y: view.y, m: view.m + 1, d: day }, lang));
    setOpen(false);
  };

  // Lưới ngày: ô trống đầu tháng + các ngày
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const lead = new Date(view.y, view.m, 1).getDay(); // 0=CN
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const navBtn = "size-8 rounded-md flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors";

  return (
    <div className="relative" ref={ref}>
      <input
        type="text"
        inputMode="numeric"
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { commitText(); setOpen(false); } }}
        onBlur={commitText}
        className={`${className} pr-9`}
      />
      <button
        type="button"
        onClick={openPicker}
        aria-label="calendar"
        className="absolute inset-y-0 right-0 px-2.5 flex items-center text-gray-400 hover:text-primary transition-colors"
      >
        <Icon name="calendar_month" size={18} />
      </button>

      {open && (
        <div className="absolute z-30 bottom-full mb-1 w-64 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#111618] shadow-lg p-3 animate-in fade-in">
          {/* Header: ‹  Tháng Năm  › — bấm tiêu đề để mở/đóng lưới chọn năm */}
          <div className="flex items-center justify-between mb-2">
            <button type="button" onClick={() => shiftMonth(-1)} className={navBtn} aria-label="prev"><ChevronLeft className="w-4 h-4" /></button>
            <button type="button" onClick={() => setYearView((v) => !v)}
              className="text-sm font-semibold text-gray-900 dark:text-white hover:text-primary px-2 py-1 rounded-md transition-colors">
              {monthNames[view.m]} {view.y}
            </button>
            <button type="button" onClick={() => shiftMonth(1)} className={navBtn} aria-label="next"><ChevronRight className="w-4 h-4" /></button>
          </div>

          {yearView ? (
            <div className="max-h-44 overflow-y-auto custom-scrollbar grid grid-cols-4 gap-1">
              {years.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => { setView((v) => ({ ...v, y })); setYearView(false); }}
                  className={`py-1.5 rounded-md text-sm transition-colors ${
                    y === view.y ? 'bg-primary text-white font-semibold'
                      : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-7 gap-0.5 mb-1">
                {weekdays.map((w) => <div key={w} className="text-[11px] text-gray-400 text-center py-1">{w}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-0.5">
                {cells.map((d, i) => {
                  if (d === null) return <div key={`e${i}`} />;
                  const isSel = sel && sel.y === view.y && sel.m - 1 === view.m && sel.d === d;
                  const isToday = today.y === view.y && today.m === view.m && today.d === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => pick(d)}
                      className={`size-8 rounded-md text-sm flex items-center justify-center transition-colors ${
                        isSel ? 'bg-primary text-white font-semibold'
                          : isToday ? 'text-primary font-semibold ring-1 ring-primary/40'
                            : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100 dark:border-gray-800 text-sm">
            <button type="button" onClick={() => { onChange(null); setText(''); setOpen(false); }}
              className="text-gray-500 dark:text-gray-400 hover:text-rose-500 transition-colors">{t('date.clear')}</button>
            <button type="button" onClick={() => { onChange(`${today.y}-${pad(today.m + 1)}-${pad(today.d)}`); setText(fmtText({ y: today.y, m: today.m + 1, d: today.d }, lang)); setView({ y: today.y, m: today.m }); setYearView(false); setOpen(false); }}
              className="text-primary font-medium hover:underline">{t('date.today')}</button>
          </div>
        </div>
      )}
    </div>
  );
};
