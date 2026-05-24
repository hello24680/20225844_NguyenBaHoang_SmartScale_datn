const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const prisma = require('../config/prisma.client');

const EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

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

  const passwordHash = await bcrypt.hash(password, 10);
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

  const ok = await bcrypt.compare(password, user.passwordHash);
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

module.exports = { register, login, getMe };
