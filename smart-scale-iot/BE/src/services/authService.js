const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const prisma = require('../config/prisma.client');
const { sendResetCode } = require('../lib/mailer');
const { allow } = require('../lib/rateLimiter');
const { hashPassword, verifyPassword } = require('../lib/password');

const EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const RESET_TTL_MS = 5 * 60 * 1000;          // 5 phút mã sống
const RESET_MAX_REQUESTS = 3;                // tối đa 3 lần gửi mã
const RESET_WINDOW_MS = 15 * 60 * 1000;      // trong 15 phút / mỗi email

const signToken = (user) => jwt.sign(
  { userId: user.id, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: EXPIRES_IN }
);

const sanitize = (user) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role
});

const register = async ({ email, password, name }) => {
  if (!email || !password || !name) {
    throw new Error('Thiếu email, password hoặc name');
  }
  if (password.length < 6) {
    throw new Error('Mật khẩu phải ≥ 6 ký tự');
  }

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    throw new Error('Email đã được đăng ký');
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: { email, passwordHash, name, role: 'user' }
  });

  return { token: signToken(user), user: sanitize(user) };
};

const login = async ({ email, password }) => {
  if (!email || !password) {
    throw new Error('Thiếu email hoặc password');
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new Error('Email hoặc mật khẩu không đúng');
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    throw new Error('Email hoặc mật khẩu không đúng');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLogin: new Date() }
  });

  return { token: signToken(user), user: sanitize(user) };
};

// Đọc đầy đủ user (có info) cho endpoint /me
const getMe = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { info: true }
  });
  if (!user) throw new Error('User not found');
  const { passwordHash, ...rest } = user;
  return rest;
};

// POST /auth/forgot-password — sinh mã 4 số, lưu DB, gửi email.
// LUÔN trả thành công nếu email tồn tại hay không (không lộ), TRỪ khi vượt rate limit.
const forgotPassword = async ({ email }) => {
  if (!email) throw new Error('Thiếu email');
  // Giới hạn 3 lần / email / 15 phút (chống spam gửi mail).
  if (!allow(`forgot:${email.toLowerCase()}`, RESET_MAX_REQUESTS, RESET_WINDOW_MS)) {
    throw new Error('Bạn đã yêu cầu mã quá nhiều lần. Vui lòng thử lại sau ít phút.');
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    const code = String(crypto.randomInt(1000, 10000)); // 1000..9999 (4 chữ số)
    await prisma.user.update({
      where: { id: user.id },
      data: { resetCode: code, resetCodeExpiresAt: new Date(Date.now() + RESET_TTL_MS) },
    });
    // Gửi mail không chặn luồng: nếu MAIL_* chưa cấu hình / Gmail lỗi → log, vẫn trả thành công
    // (giữ semantics "không lộ email tồn tại"; mã đã lưu DB nên vẫn dùng được).
    try {
      await sendResetCode(email, code);
    } catch (e) {
      console.error('[authService] Gửi mã reset thất bại:', e.message);
    }
  }
  return { sent: true };
};

// POST /auth/verify-reset-code — kiểm mã khớp + chưa hết hạn (chưa đổi gì).
const verifyResetCode = async ({ email, code }) => {
  if (!email || !code) throw new Error('Thiếu email hoặc mã');
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.resetCode || user.resetCode !== code) {
    throw new Error('Mã xác nhận không đúng');
  }
  if (!user.resetCodeExpiresAt || user.resetCodeExpiresAt < new Date()) {
    throw new Error('Mã xác nhận đã hết hạn');
  }
  return { valid: true };
};

// POST /auth/reset-password — verify lại mã rồi đổi mật khẩu, clear mã.
const resetPassword = async ({ email, code, newPassword }) => {
  if (!email || !code || !newPassword) throw new Error('Thiếu thông tin');
  if (newPassword.length < 6) throw new Error('Mật khẩu phải ≥ 6 ký tự');
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.resetCode || user.resetCode !== code) {
    throw new Error('Mã xác nhận không đúng');
  }
  if (!user.resetCodeExpiresAt || user.resetCodeExpiresAt < new Date()) {
    throw new Error('Mã xác nhận đã hết hạn');
  }
  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, resetCode: null, resetCodeExpiresAt: null },
  });
  return { reset: true };
};

module.exports = { register, login, getMe, forgotPassword, verifyResetCode, resetPassword };
