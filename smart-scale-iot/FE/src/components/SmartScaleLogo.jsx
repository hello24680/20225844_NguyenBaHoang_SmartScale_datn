// Brand mark SVG inline (no deps), tô bằng currentColor → bọc class màu (vd text-primary) để đổi màu.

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
