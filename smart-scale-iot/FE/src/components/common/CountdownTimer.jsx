import { useEffect, useState } from 'react';

// Props:
//   seconds (number) — initial countdown value
//   onZero  (fn?)    — gọi khi đếm về 0
//   label   (string?) — text trước số (default "Còn")
//   className (string?) — extra wrapper class
export default function CountdownTimer({ seconds, onZero, label = 'Còn', className = '' }) {
  const [left, setLeft] = useState(seconds);

  // Reset khi prop `seconds` đổi
  useEffect(() => {
    setLeft(seconds);
  }, [seconds]);

  // Tick mỗi 1s; fire onZero khi đếm về 0
  useEffect(() => {
    if (left <= 0) {
      onZero?.();
      return;
    }
    const t = setTimeout(() => setLeft((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [left, onZero]);

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span>{label}</span>
      <span className="font-mono text-xl font-semibold">{left}s</span>
    </div>
  );
}
