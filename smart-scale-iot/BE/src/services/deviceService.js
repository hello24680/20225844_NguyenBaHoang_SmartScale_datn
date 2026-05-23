const prisma = require('../config/prisma.client');
const { DEFAULT_CALI_FACTOR, DEVICE_OFFLINE_THRESHOLD_MS } = require('../config/constants');

// Tạo mới hoặc cập nhật thiết bị (gọi khi nhận data/config từ ESP32)
const upsertDevice = async ({ deviceId, name, status, caliFactor, offset }) => {
  return await prisma.device.upsert({
    where: { deviceId },
    update: {
      name,
      status,
      caliFactor,
      offset,
      lastSeen: new Date()
    },
    create: {
      deviceId,
      name,
      status: status || 'online',
      caliFactor: caliFactor || DEFAULT_CALI_FACTOR,
      offset: offset || 0,
      lastSeen: new Date()
    }
  });
};

// Lấy thông tin thiết bị mới nhất; online/offline tính từ lastSeen
const getDeviceInfo = async () => {
  const device = await prisma.device.findFirst({
    orderBy: { lastSeen: 'desc' }
  });

  if (!device) {
    throw new Error('No device found');
  }

  const isOnline = device.lastSeen > new Date(Date.now() - DEVICE_OFFLINE_THRESHOLD_MS);

  return {
    id: device.id,
    deviceId: device.deviceId,
    name: device.name,
    status: isOnline ? 'online' : 'offline',
    caliFactor: device.caliFactor,
    offset: Number(device.offset), // BigInt -> Number (bỏ được khi schema v2 đổi offset sang Int)
    lastSeen: device.lastSeen,
    createdAt: device.createdAt
  };
};

module.exports = {
  upsertDevice,
  getDeviceInfo,
};
