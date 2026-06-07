const prisma = require('../config/prisma.client');
const { hashPassword, verifyPassword } = require('../lib/password');

// Field thuộc bảng users (auth)
const USER_FIELDS = ['name', 'email', 'notifyByEmail'];
// Field thuộc bảng user_info (profile)
const INFO_FIELDS = ['avatarUrl', 'coverUrl', 'phone', 'location', 'bio', 'gender', 'birthDate', 'heightCm'];

// Phẳng hóa profile cho FE: gộp user_info lên root + joinDate; bỏ field nhạy cảm.
const serializeProfile = (user) => {
  if (!user) return user;
  const { passwordHash, resetCode, resetCodeExpiresAt, info, ...rest } = user;
  return {
    ...rest, // id, name, email, role, notifyByEmail, lastLogin, createdAt, updatedAt
    joinDate: user.createdAt,
    avatarUrl: info?.avatarUrl ?? null,
    coverUrl: info?.coverUrl ?? null,
    phone: info?.phone ?? null,
    location: info?.location ?? null,
    bio: info?.bio ?? null,
    gender: info?.gender ?? null,
    birthDate: info?.birthDate ?? null,
    heightCm: info?.heightCm ?? null,
  };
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

  return serializeProfile(user);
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
    userPatch.passwordHash = await hashPassword(updateData.password);
  }

  const infoPatch = {};
  for (const key of INFO_FIELDS) {
    if (updateData[key] !== undefined) infoPatch[key] = updateData[key];
  }
  // Ép kiểu: height = Float, birthDate = Date; chuỗi rỗng/null → null
  if (infoPatch.heightCm !== undefined) {
    infoPatch.heightCm = infoPatch.heightCm === '' || infoPatch.heightCm === null
      ? null : parseFloat(infoPatch.heightCm);
  }
  if (infoPatch.birthDate !== undefined) {
    infoPatch.birthDate = infoPatch.birthDate ? new Date(infoPatch.birthDate) : null;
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

  return serializeProfile(updated);
};

// Đổi mật khẩu khi đã đăng nhập — verify mật khẩu hiện tại trước.
const changePassword = async (userId, { currentPassword, newPassword }) => {
  if (!currentPassword || !newPassword) throw new Error('Thiếu mật khẩu hiện tại hoặc mật khẩu mới');
  if (newPassword.length < 6) throw new Error('Mật khẩu mới phải ≥ 6 ký tự');

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error('User not found');

  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) throw new Error('Mật khẩu hiện tại không đúng');
  if (currentPassword === newPassword) throw new Error('Mật khẩu mới phải khác mật khẩu cũ');

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  return { changed: true };
};

// Xoá tài khoản — verify mật khẩu. Cascade: UserInfo + ClaimTicket; WeightRecord.userId → NULL (giữ làm khách).
const deleteAccount = async (userId, { password }) => {
  if (!password) throw new Error('Cần nhập mật khẩu để xác nhận');
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error('User not found');

  const ok = await verifyPassword(password, user.passwordHash);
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
