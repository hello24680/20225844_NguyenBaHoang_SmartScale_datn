const prisma = require('../config/prisma.client');
const bcrypt = require('bcrypt');

// Field thuộc bảng users (auth)
const USER_FIELDS = ['name', 'email'];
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

module.exports = {
  getProfile,
  updateProfile
};
