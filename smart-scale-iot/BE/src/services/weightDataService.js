const prisma = require('../config/prisma.client');

// Create weight record (userId = null = guest)
const createWeight = async ({ deviceId, weight, status, userId = null }) => {
  return await prisma.weightRecord.create({
    data: {
      deviceId,
      weight: parseFloat(weight),
      status: status || 'stable',
      userId,
      timestamp: new Date()
    }
  });
};

// Get weights history. Pass { userId } to filter; admin can omit to see all.
const getWeights = async ({ userId, limit = 50, offset = 0 } = {}) => {
  return await prisma.weightRecord.findMany({
    where: userId !== undefined && userId !== null ? { userId } : {},
    orderBy: { timestamp: 'desc' },
    take: limit,
    skip: offset
  });
};

// Get latest weight (optionally filtered by userId)
const getLatestWeight = async ({ userId } = {}) => {
  const latest = await prisma.weightRecord.findFirst({
    where: userId !== undefined && userId !== null ? { userId } : {},
    orderBy: { timestamp: 'desc' }
  });

  if (!latest) {
    throw new Error('No weight data found');
  }

  return latest;
};

// Delete a single weight record by id
const deleteWeight = async (id) => {
  return await prisma.weightRecord.delete({
    where: { id: parseInt(id) }
  });
};

module.exports = {
  createWeight,
  getWeights,
  getLatestWeight,
  deleteWeight
};
