// Kiểm thử hộp trắng BE — phủ nhánh (branch coverage) middleware/handlers/authService.
// Chạy: node docs/test/scripts/wb-be.test.cjs (từ bất kỳ đâu — script tự trỏ vào BE).
// Chạm DB thật (scale_hoangnb) bằng dữ liệu test riêng (wbtest000001, wb-*@example.test) và TỰ DỌN khi xong.

const path = require('path');
const { createRequire } = require('module');
const BE = path.resolve(__dirname, '../../../smart-scale-iot/BE');
const beRequire = createRequire(path.join(BE, 'index.js'));

beRequire('dotenv').config({ path: path.join(BE, '.env') });
const jwt = beRequire('jsonwebtoken');
const { requireAuth, requireAdmin } = beRequire('./src/middlewares/auth.middleware');
const prisma = beRequire('./src/config/prisma.client');
const { handleWeight } = beRequire('./src/worker/handlers');
const authService = beRequire('./src/services/authService');
const codeStore = beRequire('./src/lib/codeStore');

const DEV = 'wbtest000001';
const REG_EMAIL = 'wb-reg@example.test';
const USER_EMAIL = 'wb-user@example.test';
const RL_EMAIL = 'wb-rl-khongco@example.test';

const results = [];
const ok = (id, name, cond, extra = '') => {
  results.push({ id, pass: !!cond });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${id} ${name} ${extra}`);
};
const mkRes = () => {
  const r = { code: null, body: null };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};

async function cleanup() {
  await prisma.weightRecord.deleteMany({ where: { deviceId: DEV } });
  await prisma.deviceLog.deleteMany({ where: { deviceId: DEV } });
  const us = await prisma.user.findMany({ where: { email: { in: [REG_EMAIL, USER_EMAIL] } } });
  if (us.length) await prisma.claimTicket.deleteMany({ where: { userId: { in: us.map(u => u.id) } } });
  await prisma.device.deleteMany({ where: { deviceId: DEV } });
  await prisma.user.deleteMany({ where: { email: { in: [REG_EMAIL, USER_EMAIL] } } });
}

(async () => {
  await cleanup(); // tiền điều kiện sạch

  // ── WB-BE-01: requireAuth / requireAdmin — 7 nhánh ──
  {
    let r = mkRes(); let nextCalled = false;
    requireAuth({ headers: {} }, r, () => { nextCalled = true; });
    ok('WB-BE-01a', 'khong header -> 401', r.code === 401 && !nextCalled);

    r = mkRes(); nextCalled = false;
    requireAuth({ headers: { authorization: 'Token abc' } }, r, () => { nextCalled = true; });
    ok('WB-BE-01b', 'khong prefix Bearer -> 401', r.code === 401 && !nextCalled);

    r = mkRes(); nextCalled = false;
    requireAuth({ headers: { authorization: 'Bearer xau.rac.123' } }, r, () => { nextCalled = true; });
    ok('WB-BE-01c', 'token rac -> 401 "Token khong hop le"', r.code === 401 && /không hợp lệ/.test(r.body.message));

    const good = jwt.sign({ userId: 999999, role: 'user' }, process.env.JWT_SECRET, { expiresIn: '1m' });
    const req = { headers: { authorization: `Bearer ${good}` } };
    r = mkRes(); nextCalled = false;
    requireAuth(req, r, () => { nextCalled = true; });
    ok('WB-BE-01d', 'token hop le -> next + req.user', nextCalled && req.user.id === 999999 && req.user.role === 'user');

    const expired = jwt.sign({ userId: 1, role: 'user' }, process.env.JWT_SECRET, { expiresIn: '-1s' });
    r = mkRes(); nextCalled = false;
    requireAuth({ headers: { authorization: `Bearer ${expired}` } }, r, () => { nextCalled = true; });
    ok('WB-BE-01e', 'token het han -> 401', r.code === 401 && !nextCalled);

    r = mkRes(); nextCalled = false;
    requireAdmin({ user: { role: 'user' } }, r, () => { nextCalled = true; });
    ok('WB-BE-01f', 'requireAdmin role=user -> 403', r.code === 403 && !nextCalled);
    r = mkRes(); nextCalled = false;
    requireAdmin({ user: { role: 'admin' } }, r, () => { nextCalled = true; });
    ok('WB-BE-01g', 'requireAdmin role=admin -> next', nextCalled && r.code === null);
  }

  // ── WB-BE-02: handleWeight — guard branches ──
  await handleWeight({ weight: 70 }); // thiếu deviceId
  let dev = await prisma.device.findUnique({ where: { deviceId: DEV } });
  ok('WB-BE-02a', 'thieu deviceId -> return som, khong tao gi', dev === null);

  await handleWeight({ deviceId: DEV, weight: 'abc' }); // NaN
  dev = await prisma.device.findUnique({ where: { deviceId: DEV } });
  ok('WB-BE-02b', 'weight NaN -> return truoc upsert device', dev === null);

  // ── WB-BE-03: nhánh replay (seq) + idempotent + timestamp ──
  await handleWeight({ deviceId: DEV, weight: '70.5', seq: 1 });
  let recs = await prisma.weightRecord.findMany({ where: { deviceId: DEV } });
  const r1 = recs[0];
  ok('WB-BE-03a', 'seq=1 -> 1 record guest, timestamp ~now',
    recs.length === 1 && r1.userId === null && Math.abs(Date.now() - r1.timestamp.getTime()) < 60000);

  await handleWeight({ deviceId: DEV, weight: '70.5', seq: 1 }); // lặp
  recs = await prisma.weightRecord.findMany({ where: { deviceId: DEV } });
  ok('WB-BE-03b', 'lap lai cung (deviceId,seq) -> van 1 record', recs.length === 1);

  await handleWeight({ deviceId: DEV, weight: '69.8', seq: 2, offlineSec: 7200 });
  const r2 = await prisma.weightRecord.findFirst({ where: { deviceId: DEV, seq: 2 } });
  const backMs = Date.now() - r2.timestamp.getTime();
  ok('WB-BE-03c', 'offlineSec=7200 -> backdate ~2h', backMs > 7140000 && backMs < 7260000, `lech=${Math.round(backMs / 1000)}s`);

  await handleWeight({ deviceId: DEV, weight: '70.1', seq: 3, offlineSec: 0 });
  const r3 = await prisma.weightRecord.findFirst({ where: { deviceId: DEV, seq: 3 } });
  ok('WB-BE-03d', 'bien offlineSec=0 -> realtime (khong backdate)', Math.abs(Date.now() - r3.timestamp.getTime()) < 60000);

  // ── WB-BE-04: nhánh live — ticket / khong ticket / ticket het han ──
  await handleWeight({ deviceId: DEV, weight: '71' }); // live, khong ticket
  let live = await prisma.weightRecord.findFirst({ where: { deviceId: DEV, seq: null }, orderBy: { id: 'desc' } });
  ok('WB-BE-04a', 'live khong ticket -> guest (userId null)', live.userId === null);

  const u = await prisma.user.create({ data: { email: USER_EMAIL, passwordHash: 'x', name: 'WB User' } });
  await prisma.claimTicket.create({ data: { userId: u.id, deviceId: DEV, expiresAt: new Date(Date.now() + 30000) } });
  await handleWeight({ deviceId: DEV, weight: '72', weightStatus: 'unstable' }); // unstable -> nhánh bỏ qua mail
  live = await prisma.weightRecord.findFirst({ where: { deviceId: DEV, seq: null }, orderBy: { id: 'desc' } });
  const ticketLeft = await prisma.claimTicket.count({ where: { userId: u.id } });
  ok('WB-BE-04b', 'live + ticket song -> gan userId, ticket bi tieu thu', live.userId === u.id && ticketLeft === 0);

  await prisma.claimTicket.create({ data: { userId: u.id, deviceId: DEV, expiresAt: new Date(Date.now() - 10000) } });
  await handleWeight({ deviceId: DEV, weight: '73' });
  live = await prisma.weightRecord.findFirst({ where: { deviceId: DEV, seq: null }, orderBy: { id: 'desc' } });
  ok('WB-BE-04c', 'ticket het han -> guest', live.userId === null);

  // ── WB-BE-05: register — 8 nhánh (validate + OTP) ──
  let threw = '';
  try { await authService.register({ email: REG_EMAIL, password: '12345', name: 'X' }); } catch (e) { threw = e.message; }
  ok('WB-BE-05a', 'password 5 ky tu (bien min-1) -> throw', /6 ký tự/.test(threw));
  threw = '';
  try { await authService.register({ email: REG_EMAIL, password: '123456' }); } catch (e) { threw = e.message; }
  ok('WB-BE-05b', 'thieu name -> throw "Thieu"', /Thiếu/.test(threw));
  threw = '';
  try { await authService.register({ email: 'khong-phai-email', password: '123456', name: 'X' }); } catch (e) { threw = e.message; }
  ok('WB-BE-05c', 'email sai dinh dang -> throw "khong hop le" (va BB-05)', /không hợp lệ/.test(threw));
  threw = '';
  try { await authService.register({ email: REG_EMAIL, password: '123456', name: 'WB Reg' }); } catch (e) { threw = e.message; }
  ok('WB-BE-05d', 'thieu ma OTP -> throw "Thieu ma"', /Thiếu mã/.test(threw));
  threw = '';
  try { await authService.register({ email: REG_EMAIL, password: '123456', name: 'WB Reg', code: '9999' }); } catch (e) { threw = e.message; }
  ok('WB-BE-05e', 'chua gui ma bao gio -> throw "het han hoac chua duoc gui"', /hết hạn hoặc chưa/.test(threw));
  codeStore.set(REG_EMAIL, '4321', 300000);
  threw = '';
  try { await authService.register({ email: REG_EMAIL, password: '123456', name: 'WB Reg', code: '9999' }); } catch (e) { threw = e.message; }
  ok('WB-BE-05f', 'ma sai -> throw "khong dung"', /không đúng/.test(threw));
  const reg = await authService.register({ email: REG_EMAIL, password: '123456', name: 'WB Reg', code: '4321' });
  ok('WB-BE-05g', 'password 6 ky tu (bien min) + ma dung -> tao OK, ma bi consume',
    !!reg.token && reg.user.role === 'user' && codeStore.get(REG_EMAIL) === null);
  threw = '';
  try { await authService.register({ email: REG_EMAIL, password: '123456', name: 'WB Reg', code: '4321' }); } catch (e) { threw = e.message; }
  ok('WB-BE-05h', 'email trung -> throw "da dang ky" (truoc check ma)', /đã được đăng ký/.test(threw));

  // ── WB-BE-08: sendRegisterCode — 4 nhánh KHÔNG gửi mail thật (chặn trước bước mail) ──
  threw = '';
  try { await authService.sendRegisterCode({}); } catch (e) { threw = e.message; }
  ok('WB-BE-08a', 'thieu email -> throw "Thieu email"', /Thiếu email/.test(threw));
  threw = '';
  try { await authService.sendRegisterCode({ email: 'khong-phai-email' }); } catch (e) { threw = e.message; }
  ok('WB-BE-08b', 'email sai dinh dang -> throw "khong hop le"', /không hợp lệ/.test(threw));
  threw = '';
  try { await authService.sendRegisterCode({ email: USER_EMAIL }); } catch (e) { threw = e.message; }
  ok('WB-BE-08c', 'email da ton tai -> throw "da dang ky" (khong gui mail)', /đã được đăng ký/.test(threw));
  await authService.sendRegisterCode({ email: USER_EMAIL }).catch(() => {});
  await authService.sendRegisterCode({ email: USER_EMAIL }).catch(() => {});
  threw = '';
  try { await authService.sendRegisterCode({ email: USER_EMAIL }); } catch (e) { threw = e.message; }
  ok('WB-BE-08d', 'lan 4 trong 15 phut -> throw rate-limit', /quá nhiều lần/.test(threw));

  // ── WB-BE-06: forgotPassword — nhánh rate limit (email khong ton tai -> khong gui mail that) ──
  const s1 = await authService.forgotPassword({ email: RL_EMAIL });
  const s2 = await authService.forgotPassword({ email: RL_EMAIL });
  const s3 = await authService.forgotPassword({ email: RL_EMAIL });
  threw = '';
  try { await authService.forgotPassword({ email: RL_EMAIL }); } catch (e) { threw = e.message; }
  ok('WB-BE-06', '3 lan OK, lan 4 bi chan rate-limit', s1.sent && s2.sent && s3.sent && /quá nhiều lần/.test(threw));

  // ── WB-BE-07: verifyResetCode / resetPassword — 4 nhánh ──
  await prisma.user.update({ where: { email: REG_EMAIL }, data: { resetCode: '4321', resetCodeExpiresAt: new Date(Date.now() + 300000) } });
  threw = '';
  try { await authService.verifyResetCode({ email: REG_EMAIL, code: '0000' }); } catch (e) { threw = e.message; }
  ok('WB-BE-07a', 'ma sai -> throw "khong dung"', /không đúng/.test(threw));
  const v = await authService.verifyResetCode({ email: REG_EMAIL, code: '4321' });
  ok('WB-BE-07b', 'ma dung + con han -> valid', v.valid === true);
  threw = '';
  try { await authService.resetPassword({ email: REG_EMAIL, code: '4321', newPassword: '12345' }); } catch (e) { threw = e.message; }
  ok('WB-BE-07c', 'newPassword 5 ky tu -> throw truoc khi check ma', /6 ký tự/.test(threw));
  await prisma.user.update({ where: { email: REG_EMAIL }, data: { resetCodeExpiresAt: new Date(Date.now() - 1000) } });
  threw = '';
  try { await authService.verifyResetCode({ email: REG_EMAIL, code: '4321' }); } catch (e) { threw = e.message; }
  ok('WB-BE-07d', 'ma het han -> throw "het han"', /hết hạn/.test(threw));

  await cleanup();
  const pass = results.filter(r => r.pass).length;
  console.log(`\n== WHITE-BOX BE: ${pass}/${results.length} PASS ==`);
  await prisma.$disconnect();
  process.exit(pass === results.length ? 0 : 1);
})().catch(async (e) => {
  console.error('FATAL', e);
  try { await cleanup(); await prisma.$disconnect(); } catch {}
  process.exit(2);
});
