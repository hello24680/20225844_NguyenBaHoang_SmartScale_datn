import { useEffect, useState } from 'react';

// Đếm ngược: seconds (giá trị đầu), onZero? (gọi khi về 0), label? (caption), className? (wrapper).
export default function CountdownTimer({ seconds, onZero, label = '', className = '' }) {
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

  // `className` điều khiển cỡ/màu của SỐ; nhãn là caption nhỏ in hoa nằm dưới ô.
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <span className="inline-flex font-mono tabular-nums leading-none rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-gray-800 px-6 py-3">
        {left}s
      </span>
      {label && <span className="text-xs font-normal uppercase tracking-wide text-gray-400 dark:text-gray-500 mt-2">{label}</span>}
    </div>
  );
}
