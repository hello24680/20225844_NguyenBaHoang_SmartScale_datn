// Kiểm thử hộp đen — phân vùng tương đương + giá trị biên, qua API PRODUCTION + MQTT broker thật.
// Chạy: node docs/test/scripts/bb-api.test.cjs (cần mạng; BE/.env cho fixture/cleanup DB + MQTT creds).
// Dữ liệu test riêng (bbdev*/bb-*@example.test) — TỰ DỌN khi xong. KHÔNG đụng dữ liệu thật.

const path = require('path');
const { createRequire } = require('module');
const BE = path.resolve(__dirname, '../../../smart-scale-iot/BE');
const beRequire = createRequire(path.join(BE, 'index.js'));

beRequire('dotenv').config({ path: path.join(BE, '.env') });
const prisma = beRequire('./src/config/prisma.client');
const mqtt = beRequire('mqtt');

// Mặc định đánh production; BE đổi chưa redeploy thì chạy local: $env:BB_API='http://localhost:6767/api/v1'
const API = process.env.BB_API || 'https://api.toolhub.app/scale/api/v1';
const U1 = 'bb-user1@example.test';
const PW = 'matkhau6';
const DEV = 'bbdev0000001';   // fixture claim + weights
const DEV2 = 'bbdev0000002';  // MQTT input-domain
const SECRET = 'bbsecret42';

const results = [];
const ok = (id, name, cond, extra = '') => {
  results.push({ id, pass: !!cond });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${id} ${name} ${extra}`);
};
const api = async (method, p, { token, body } = {}) => {
  const res = await fetch(`${API}${p}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    ...(body && { body: JSON.stringify(body) }),
  });
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json };
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cleanup() {
  await prisma.weightRecord.deleteMany({ where: { deviceId: { in: [DEV, DEV2] } } });
  await prisma.deviceLog.deleteMany({ where: { deviceId: { in: [DEV, DEV2] } } });
  const us = await prisma.user.findMany({ where: { email: { startsWith: 'bb-' } } });
  if (us.length) await prisma.claimTicket.deleteMany({ where: { userId: { in: us.map(u => u.id) } } });
  await prisma.device.deleteMany({ where: { deviceId: { in: [DEV, DEV2] } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: 'bb-' } } });
}

(async () => {
  await cleanup();

  // Fixture: register giờ cần OTP qua email thật → happy-path 201 kiểm ở white-box (WB-BE-05g)
  // + chạy tay; ở đây tạo user qua prisma để test các phần sau qua API.
  const { hashPassword } = beRequire('./src/lib/password');
  await prisma.user.create({ data: { email: U1, passwordHash: await hashPassword(PW), name: 'BB User 1' } });

  // ── ĐĂNG KÝ: phân vùng + biên độ dài mật khẩu (min=6) + OTP ──
  let r = await api('POST', '/auth/register', { body: { email: 'bb-user2@example.test', password: '12345', name: 'BB' } });
  ok('BB-01', 'password 5 ky tu (bien min-1) -> 400', r.status === 400);
  r = await api('POST', '/auth/register', { body: { email: 'bb-user2@example.test', password: PW, name: 'BB User 2' } });
  ok('BB-02', 'du lieu hop le NHUNG thieu ma OTP -> 400', r.status === 400 && /mã/i.test(r.json?.message || ''));
  r = await api('POST', '/auth/register', { body: { email: U1, password: PW, name: 'BB', code: '0000' } });
  ok('BB-03', 'email trung -> 400', r.status === 400);
  r = await api('POST', '/auth/register', { body: { password: PW, name: 'BB' } });
  ok('BB-04', 'thieu email -> 400', r.status === 400);
  r = await api('POST', '/auth/register', { body: { email: 'bb-khong-phai-email', password: PW, name: 'BB' } });
  ok('BB-05', 'email sai dinh dang -> 400', r.status === 400, `thuc te=${r.status}`);
  r = await api('POST', '/auth/send-register-code', { body: { email: 'bb-khong-phai-email' } });
  ok('BB-34', 'send-register-code email sai dinh dang -> 400', r.status === 400);
  r = await api('POST', '/auth/send-register-code', { body: { email: U1 } });
  ok('BB-35', 'send-register-code email da ton tai -> 400 (khong gui mail)', r.status === 400);
  r = await api('POST', '/auth/register', { body: { email: 'bb-user2@example.test', password: PW, name: 'BB', code: '0000' } });
  ok('BB-36', 'ma OTP chua tung gui -> 400 het han/chua gui', r.status === 400);

  // ── ĐĂNG NHẬP: phân vùng đúng/sai/thiếu ──
  r = await api('POST', '/auth/login', { body: { email: U1, password: PW } });
  const token = r.json?.data?.token;
  ok('BB-06', 'dung email + password -> 200 + token', r.status === 200 && !!token);
  r = await api('POST', '/auth/login', { body: { email: U1, password: 'saimatkhau' } });
  ok('BB-07', 'sai password -> 401, message khong lo email ton tai', r.status === 401);
  r = await api('POST', '/auth/login', { body: { email: 'bb-khongco@example.test', password: PW } });
  ok('BB-08', 'email khong ton tai -> 401 (cung message voi sai pw)', r.status === 401);
  r = await api('POST', '/auth/login', { body: { email: U1 } });
  ok('BB-09', 'thieu password -> 401', r.status === 401);

  // ── /auth/me: phân vùng token ──
  r = await api('GET', '/auth/me', { token });
  ok('BB-10', 'token hop le -> 200 + dung email', r.status === 200 && r.json?.data?.email === U1);
  r = await api('GET', '/auth/me');
  ok('BB-11', 'khong token -> 401', r.status === 401);
  r = await api('GET', '/auth/me', { token: 'rac.rac.rac' });
  ok('BB-12', 'token rac -> 401', r.status === 401);

  // ── LỊCH SỬ CÂN: biên limit/offset (fixture 3 record của user) ──
  const me = await prisma.user.findUnique({ where: { email: U1 } });
  await prisma.device.create({ data: { deviceId: DEV, name: 'BB Device', status: 'offline', caliFactor: 1, offset: 0, claimSecret: SECRET } });
  for (let i = 0; i < 3; i++) {
    await prisma.weightRecord.create({ data: { deviceId: DEV, weight: 60 + i, status: 'stable', userId: me.id, timestamp: new Date(Date.now() - i * 60000) } });
  }
  // shape MỚI: data = { rows, total } (phân trang server-side)
  r = await api('GET', '/weights', { token });
  ok('BB-13', 'user thuong chi thay record cua minh (rows=3, total=3)', r.status === 200 && r.json.data.rows.length === 3 && r.json.data.total === 3);
  r = await api('GET', '/weights?limit=2', { token });
  // weight là Decimal(6,3) → JSON trả chuỗi "60" → so sánh qua Number()
  ok('BB-14', 'limit=2 -> rows=2 moi nhat, total van 3', r.status === 200 && r.json.data.rows.length === 2 && r.json.data.total === 3 && Number(r.json.data.rows[0].weight) === 60);
  r = await api('GET', '/weights?limit=2&offset=2', { token });
  ok('BB-15', 'offset=2 -> 1 record con lai', r.status === 200 && r.json.data.rows.length === 1);
  r = await api('GET', '/weights?limit=abc', { token });
  ok('BB-16', 'limit khong phai so -> default 50 (rows=3)', r.status === 200 && r.json.data.rows.length === 3);
  r = await api('GET', '/weights?limit=0', { token });
  ok('BB-17', 'bien limit=0 -> default 50 (rows=3, khong loi)', r.status === 200 && r.json.data.rows.length === 3);
  r = await api('GET', '/weights?limit=-1', { token });
  ok('BB-18', 'limit am -> khong duoc 5xx (an toan)', r.status < 500, `status=${r.status}`);
  // lọc server-side mới: status, q (kg làm tròn xuống → [floor, floor+1)), + endpoint /stats
  r = await api('GET', '/weights?status=stable', { token });
  ok('BB-18a', 'loc status=stable -> ca 3 (deu stable)', r.status === 200 && r.json.data.rows.length === 3);
  r = await api('GET', '/weights?q=61', { token });
  ok('BB-18b', 'q=61 -> chi luot 61.x kg (1 record)', r.status === 200 && r.json.data.rows.length === 1 && Number(r.json.data.rows[0].weight) === 61);
  r = await api('GET', '/weights/stats', { token });
  ok('BB-18c', '/stats -> total=3, max=62, min=60', r.status === 200 && r.json.data.total === 3 && Number(r.json.data.max) === 62 && Number(r.json.data.min) === 60);
  const recId = (await prisma.weightRecord.findFirst({ where: { deviceId: DEV } })).id;
  r = await api('DELETE', `/weights/${recId}`, { token });
  ok('BB-19', 'user thuong xoa record -> 403 (chi admin)', r.status === 403);
  r = await api('GET', '/weights');
  ok('BB-20', 'khong token -> 401', r.status === 401);

  // ── CLAIM QR: phân vùng deviceId/k ──
  r = await api('GET', '/claim/availability');
  ok('BB-21', 'thieu deviceId -> 400', r.status === 400);
  r = await api('GET', '/claim/availability?deviceId=khongtontai99');
  ok('BB-22', 'deviceId khong ton tai -> 404', r.status === 404);
  r = await api('GET', `/claim/availability?deviceId=${DEV}&k=sai-secret`);
  ok('BB-23', 'k sai (QR cu da xoay ma) -> 410 Gone', r.status === 410);
  r = await api('GET', `/claim/availability?deviceId=${DEV}&k=${SECRET}`);
  ok('BB-24', 'k dung -> 200', r.status === 200);
  r = await api('POST', '/claim/reserve', { body: { deviceId: DEV, k: SECRET } });
  ok('BB-25', 'reserve khong token -> 401', r.status === 401);
  r = await api('POST', '/claim/reserve', { token, body: { deviceId: DEV, k: SECRET } });
  ok('BB-26', 'reserve hop le -> 200 + ticket', r.status === 200 && r.json?.success === true);
  r = await api('DELETE', '/claim/reserve', { token });
  ok('BB-27', 'cancel ve -> 200', r.status === 200);

  // ── PUBLIC BOARD + FORGOT ──
  r = await api('GET', '/public/board/recent');
  ok('BB-28', 'board cong khai khong can token -> 200', r.status === 200 && r.json?.success === true);
  r = await api('POST', '/auth/forgot-password', { body: { email: 'bb-khongco2@example.test' } });
  ok('BB-29', 'forgot email khong ton tai -> van 200 (khong lo email)', r.status === 200 && r.json?.success === true);

  // ── MQTT: miền đầu vào scale_v1/{dev}/data (worker production xu ly) ──
  const broker = process.env.MQTT_BROKER;
  const mq = mqtt.connect(`mqtt://${broker}:${process.env.MQTT_PORT || 1883}`, {
    username: process.env.MQTT_USERNAME, password: process.env.MQTT_PASSWORD,
    clientId: `bbtest_${Math.random().toString(16).slice(2, 8)}`,
  });
  await new Promise((res, rej) => { mq.on('connect', res); mq.on('error', rej); setTimeout(() => rej(new Error('MQTT timeout')), 10000); });
  const pub = (payload) => new Promise((res) => mq.publish(`scale_v1/${DEV2}/data`, payload, { qos: 1 }, res));

  await pub('day khong phai json');                                          // JSON hỏng
  await pub(JSON.stringify({ type: 'kieu_la', deviceId: DEV2 }));            // type lạ, không weight
  await pub(JSON.stringify({ type: 'weight', weight: 70 }));                 // thiếu deviceId
  await pub(JSON.stringify({ type: 'weight', deviceId: DEV2, weight: 'abc' })); // weight không phải số
  await pub(JSON.stringify({ type: 'weight', deviceId: DEV2, weight: 0 }));  // biên 0
  await pub(JSON.stringify({ type: 'weight', deviceId: DEV2, weight: 70.25, weightStatus: 'stable' })); // hợp lệ
  await sleep(5000); // chờ worker server xử lý
  mq.end();

  const bad = await prisma.weightRecord.count({ where: { deviceId: DEV2, weight: { notIn: [0, 70.25] } } });
  ok('BB-30', 'JSON hong / type la / thieu deviceId / weight chu -> KHONG sinh record', bad === 0);
  const zero = await prisma.weightRecord.count({ where: { deviceId: DEV2, weight: 0 } });
  ok('BB-31', 'bien weight=0 -> van ghi (range khong chan o BE, FE loc hien thi)', zero === 1);
  const good = await prisma.weightRecord.findFirst({ where: { deviceId: DEV2, weight: 70.25 } });
  ok('BB-32', 'payload hop le -> record dung weight/status', !!good && good.status === 'stable');
  r = await api('GET', '/public/board/recent');
  ok('BB-33', 'sau loat payload doc hai, API van song (worker khong crash)', r.status === 200);

  await cleanup();
  const pass = results.filter(x => x.pass).length;
  console.log(`\n== BLACK-BOX: ${pass}/${results.length} PASS ==`);
  await prisma.$disconnect();
  process.exit(0);
})().catch(async (e) => {
  console.error('FATAL', e);
  try { await cleanup(); await prisma.$disconnect(); } catch {}
  process.exit(2);
});
