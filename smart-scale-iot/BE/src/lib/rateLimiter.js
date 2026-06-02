// Rate limiter in-memory đơn giản (đủ cho đồ án — reset khi restart server).
// Mỗi key có 1 "bucket": đếm số lần trong cửa sổ thời gian windowMs.
const buckets = new Map();

// Trả về true nếu CÒN lượt (cho phép), false nếu đã vượt giới hạn.
const allow = (key, max, windowMs) => {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now > b.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (b.count >= max) return false;
  b.count += 1;
  return true;
};

module.exports = { allow };
