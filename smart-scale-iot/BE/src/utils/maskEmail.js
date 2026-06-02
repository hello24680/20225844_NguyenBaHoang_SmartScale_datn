/**
 * Mask email cho lock display khi device đang busy.
 * phanduy@gmail.com → phan***@gmail.com
 * Giữ 4 ký tự đầu + *** + domain. Đủ để user nhận ra mình, không leak full email.
 */
const maskEmail = (email) => {
  if (!email || typeof email !== 'string') return '***';
  const atIdx = email.indexOf('@');
  if (atIdx <= 0) return '***';
  const local = email.slice(0, atIdx);
  const domain = email.slice(atIdx);
  const prefix = local.slice(0, Math.min(4, local.length));
  return `${prefix}***${domain}`;
};

module.exports = { maskEmail };
