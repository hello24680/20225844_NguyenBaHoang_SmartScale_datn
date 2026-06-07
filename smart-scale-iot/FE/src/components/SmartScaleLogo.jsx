/**
 * SmartScale — brand mark + lockup.
 * Mark = signal arcs radiating over a weighing platform (pure inline SVG, no deps).
 * Tô màu bằng `currentColor` → bọc trong `text-primary` (hoặc class màu khác) để đổi màu.
 */

export function SmartScaleMark({ size = 28, className = '', title = 'Smart Scale', ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="4 4 40 40"
      fill="none"
      role="img"
      aria-label={title}
      className={className}
      {...rest}
    >
      <g stroke="currentColor" strokeWidth="3.1" strokeLinecap="round">
        <path d="M17.45 30.41A8 8 0 0 1 30.55 30.41" />
        <path d="M13.35 27.54A13 13 0 0 1 34.65 27.54" />
        <path d="M9.26 24.67A18 18 0 0 1 38.74 24.67" />
      </g>
      <circle cx="24" cy="35" r="2.7" fill="currentColor" />
      <rect x="11" y="37.8" width="26" height="4.3" rx="2.15" fill="currentColor" />
    </svg>
  );
}

/**
 * Lockup ngang: mark trong chip + chữ "Smart Scale" (font hệ thống, "Scale" tô primary).
 * Dùng cho header/brand; nơi nào đã có sẵn text riêng thì dùng <SmartScaleMark/> thôi.
 */
export function SmartScaleLogo({ size = 28, className = '', ...rest }) {
  return (
    <div className={`flex items-center gap-2 ${className}`} {...rest}>
      <span className="bg-primary/10 text-primary rounded-lg p-2 inline-flex">
        <SmartScaleMark size={size} />
      </span>
      <span className="text-lg font-bold tracking-tight text-gray-900 dark:text-white">
        Smart <span className="text-primary">Scale</span>
      </span>
    </div>
  );
}

export default SmartScaleLogo;
