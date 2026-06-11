// Nền chung trang auth/board: ảnh parabol BKHN blur (ảnh gốc nhỏ) + scrim theme-aware; min-h-dvh chống nhảy layout mobile.
export function AuthBackdrop({ children, className = '' }) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-slate-100 dark:bg-[#0a2540]">
      <img
        src={`${import.meta.env.BASE_URL}parabol_bkhn.png`}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-80 blur-md dark:opacity-90"
      />
      <div className="absolute inset-0 bg-linear-to-br from-white/75 via-sky-50/55 to-slate-200/80 dark:from-[#081c32]/80 dark:via-[#0a2540]/55 dark:to-[#081c32]/85" />
      {/* className của trang gắn vào ĐÂY (nơi children thật sự nằm) để flex/grid căn được nội dung */}
      <div className={`relative z-10 min-h-dvh ${className}`}>{children}</div>
    </div>
  );
}
