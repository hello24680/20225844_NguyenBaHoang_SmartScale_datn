// Lưu OTP tiền-đăng-ký trong RAM (account chưa tồn tại nên không ghi DB); restart mất mã — chấp nhận vì TTL 5'.
const store = new Map();

const keyOf = (email) => `reg:${String(email).toLowerCase()}`;

const set = (email, code, ttlMs) => {
  store.set(keyOf(email), { code: String(code), expiresAt: Date.now() + ttlMs });
};

// Trả entry còn hạn hoặc null (tự dọn entry hết hạn).
const get = (email) => {
  const entry = store.get(keyOf(email));
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    store.delete(keyOf(email));
    return null;
  }
  return entry;
};

const consume = (email) => store.delete(keyOf(email));

module.exports = { set, get, consume };
