/**
 * Nền chung cho /login, /board và các trang auth: ảnh parabol BKHN phủ trang + scrim tối.
 * Ảnh gốc nhỏ (457×326) nên cố tình `blur` + `scale` + scrim đậm ⇒ nhìn như phông hậu cảnh
 * có chủ đích, không vỡ. `min-h-dvh` chống nhảy layout trên mobile.
 */
export function AuthBackdrop({ children, className = '' }) {
  return (
    <div className={`relative min-h-dvh overflow-hidden bg-[#0a2540] ${className}`}>
      <img
        src="/parabol_bkhn.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover blur-md scale-110 opacity-90"
      />
      <div className="absolute inset-0 bg-linear-to-b from-[#081c32]/80 via-[#0a2540]/55 to-[#081c32]/85" />
      <div className="relative z-10 min-h-dvh">{children}</div>
    </div>
  );
}
