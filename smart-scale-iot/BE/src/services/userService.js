const prisma = require('../config/prisma.client');
const bcrypt = require('bcrypt');

// Field thuộc bảng users (auth)
const USER_FIELDS = ['name', 'email', 'notifyByEmail'];
// Field thuộc bảng user_info (profile)
const INFO_FIELDS = ['avatarUrl', 'coverUrl', 'phone', 'location', 'bio', 'gender', 'birthDate', 'heightCm'];

const stripPasswordHash = (user) => {
  if (!user) return user;
  const { passwordHash, ...rest } = user;
  return rest;
};

// Get user profile. Truyền userId nếu có (sau auth); nếu không lấy user đầu tiên (legacy).
const getProfile = async (userId) => {
  const where = userId ? { id: userId } : undefined;
  const user = where
    ? await prisma.user.findUnique({ where, include: { info: true } })
    : await prisma.user.findFirst({ orderBy: { id: 'asc' }, include: { info: true } });

  if (!user) {
    throw new Error('User not found');
  }

  return stripPasswordHash(user);
};

// Update profile. Tách field user vs user_info; password nếu có thì hash.
const updateProfile = async (userId, updateData) => {
  // Resolve target user (legacy: first user nếu chưa có userId)
  const target = userId
    ? await prisma.user.findUnique({ where: { id: userId } })
    : await prisma.user.findFirst({ orderBy: { id: 'asc' } });

  if (!target) {
    throw new Error('User not found');
  }

  const userPatch = {};
  for (const key of USER_FIELDS) {
    if (updateData[key] !== undefined) userPatch[key] = updateData[key];
  }
  if (updateData.password) {
    userPatch.passwordHash = await bcrypt.hash(updateData.password, 10);
  }

  const infoPatch = {};
  for (const key of INFO_FIELDS) {
    if (updateData[key] !== undefined) infoPatch[key] = updateData[key];
  }

  const updated = await prisma.user.update({
    where: { id: target.id },
    data: {
      ...userPatch,
      ...(Object.keys(infoPatch).length > 0 && {
        info: {
          upsert: { create: infoPatch, update: infoPatch }
        }
      })
    },
    include: { info: true }
  });

  return stripPasswordHash(updated);
};

// Đổi mật khẩu khi đã đăng nhập — verify mật khẩu hiện tại trước.
const changePassword = async (userId, { currentPassword, newPassword }) => {
  if (!currentPassword || !newPassword) throw new Error('Thiếu mật khẩu hiện tại hoặc mật khẩu mới');
  if (newPassword.length < 6) throw new Error('Mật khẩu mới phải ≥ 6 ký tự');

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error('User not found');

  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) throw new Error('Mật khẩu hiện tại không đúng');
  if (currentPassword === newPassword) throw new Error('Mật khẩu mới phải khác mật khẩu cũ');

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  return { changed: true };
};

// Xoá tài khoản — verify mật khẩu. Cascade: UserInfo + ClaimTicket; WeightRecord.userId → NULL (giữ làm khách).
const deleteAccount = async (userId, { password }) => {
  if (!password) throw new Error('Cần nhập mật khẩu để xác nhận');
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error('User not found');

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new Error('Mật khẩu không đúng');

  await prisma.user.delete({ where: { id: userId } });
  return { deleted: true };
};

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  deleteAccount
};
