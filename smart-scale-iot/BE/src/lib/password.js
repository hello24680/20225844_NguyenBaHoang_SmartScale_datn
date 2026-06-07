const bcrypt = require('bcrypt');
const crypto = require('crypto');

// Pepper = secret toàn app (PASSWORD_PEPPER trong .env, NẰM NGOÀI DB).
// HMAC mật khẩu với pepper TRƯỚC khi bcrypt: (1) trộn pepper vào, (2) đầu ra cố định 64 byte
// → tránh luôn giới hạn 72-byte của bcrypt. Đổi/mất pepper = toàn bộ hash cũ vô hiệu.
const PEPPER = process.env.PASSWORD_PEPPER || '';
if (!PEPPER) {
  console.warn('[password] PASSWORD_PEPPER chưa set — vẫn băm được nhưng KHÔNG có pepper.');
}

const peppered = (plain) => crypto.createHmac('sha256', PEPPER).update(String(plain)).digest('hex');

const hashPassword = (plain) => bcrypt.hash(peppered(plain), 10);
const verifyPassword = (plain, hash) => bcrypt.compare(peppered(plain), hash);

module.exports = { hashPassword, verifyPassword };
