const prisma = require('../config/prisma.client');

// Get weights history. Pass { userId } to filter; admin can omit to see all.
const getWeights = async ({ userId, limit = 50, offset = 0 } = {}) => {
  return await prisma.weightRecord.findMany({
    where: userId !== undefined && userId !== null ? { userId } : {},
    orderBy: { timestamp: 'desc' },
    take: limit,
    skip: offset
  });
};

// Delete a single weight record by id
const deleteWeight = async (id) => {
  return await prisma.weightRecord.delete({
    where: { id: parseInt(id) }
  });
};

module.exports = {
  getWeights,
  deleteWeight
};
