// Rate limiter in-memory (reset khi restart server) — mỗi key 1 bucket đếm số lần trong windowMs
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
