require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { hashPassword } = require('../src/lib/password');

const prisma = new PrismaClient();

const main = async () => {
  console.log('Seeding database...');

  const adminPass = await hashPassword('admin123');
  const userPass  = await hashPassword('user123');

  const admin = await prisma.user.upsert({
    where: { email: 'admin@smartscale.iot' },
    update: { passwordHash: adminPass },
    create: {
      email: 'admin@smartscale.iot',
      passwordHash: adminPass,
      name: 'Admin',
      role: 'admin',
      info: {
        create: {
          location: 'B1 - HUST',
          heightCm: 172,
          bio: 'System administrator'
        }
      }
    }
  });

  const user = await prisma.user.upsert({
    where: { email: 'user@smartscale.iot' },
    update: { passwordHash: userPass },
    create: {
      email: 'user@smartscale.iot',
      passwordHash: userPass,
      name: 'Demo User',
      role: 'user',
      info: {
        create: {
          gender: 'male',
          heightCm: 168,
          bio: 'Demo account for testing weight tracking'
        }
      }
    }
  });

  const device = await prisma.device.upsert({
    where: { deviceId: 'scale-demo01' },
    update: {},
    create: {
      deviceId: 'scale-demo01',
      name: 'Smart Scale Demo',
      status: 'offline'
    }
  });

  // Reset sample weight records to avoid duplicating on re-seed
  await prisma.weightRecord.deleteMany({ where: { deviceId: device.deviceId } });
  await prisma.weightRecord.createMany({
    data: [
      { deviceId: device.deviceId, weight: 62.350, status: 'stable', userId: user.id },
      { deviceId: device.deviceId, weight: 62.500, status: 'stable', userId: user.id },
      { deviceId: device.deviceId, weight: 70.100, status: 'stable', userId: null }, // guest
    ]
  });

  console.log(`  user (admin) : ${admin.email}    [password: admin123]`);
  console.log(`  user (demo)  : ${user.email}     [password: user123]`);
  console.log(`  device       : ${device.deviceId}`);
  console.log('Seeding complete.');
};

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
