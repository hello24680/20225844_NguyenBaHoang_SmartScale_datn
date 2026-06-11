// Kiểm thử hộp trắng FE — phủ nhánh utils thuần logic (weightHandlers, weightUtils).
// Chạy: node docs/test/scripts/wb-fe.test.mjs (từ bất kỳ đâu).
// Node ESM cần import có đuôi file (Vite thì không) → script copy source thật ra thư mục tạm,
// vá riêng dòng import rồi test — logic được test vẫn là code thật trong FE/src.

import { readFileSync, writeFileSync, mkdtempSync, copyFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FE_SRC = path.resolve(__dirname, '../../../smart-scale-iot/FE/src');
const tmp = mkdtempSync(path.join(tmpdir(), 'wbfe-'));

copyFileSync(path.join(FE_SRC, 'constants/scaleConstants.js'), path.join(tmp, 'scaleConstants.js'));
const patched = readFileSync(path.join(FE_SRC, 'utils/weightHandlers.js'), 'utf8')
  .replace("from '../constants/scaleConstants'", "from './scaleConstants.js'");
writeFileSync(path.join(tmp, 'weightHandlers.js'), patched);
copyFileSync(path.join(FE_SRC, 'utils/weightUtils.js'), path.join(tmp, 'weightUtils.js'));

const { filterRealWeighIns, convertWeightUnit, formatWeight: fwHandlers } =
  await import(pathToFileURL(path.join(tmp, 'weightHandlers.js')));
const { calculateStats, formatWeight: fwUtils } =
  await import(pathToFileURL(path.join(tmp, 'weightUtils.js')));

const results = [];
const ok = (id, name, cond, extra = '') => {
  results.push({ id, pass: !!cond });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${id} ${name} ${extra}`);
};
const near = (a, b, eps = 0.001) => Math.abs(a - b) < eps;
const st = (weight, status = 'stable') => ({ weight, status });

// ── WB-FE-01: convertWeightUnit — 4 nhánh ──
ok('WB-FE-01a', 'cung don vi -> tra nguyen', convertWeightUnit(70, 'kg', 'kg') === 70);
ok('WB-FE-01b', 'kg->lbs', near(convertWeightUnit(70, 'kg', 'lbs'), 154.3234));
ok('WB-FE-01c', 'lbs->kg', near(convertWeightUnit(154.3234, 'lbs', 'kg'), 70));
ok('WB-FE-01d', 'cap don vi la (kg->st) -> fallthrough tra nguyen', convertWeightUnit(70, 'kg', 'st') === 70);

// ── WB-FE-02: filterRealWeighIns — 6 nhánh/biên ──
const few = filterRealWeighIns([st(60), st(25)]);
ok('WB-FE-02a', '<3 ban ghi stable -> bo qua loc median (25kg duoc giu)', few.length === 2);

const med = filterRealWeighIns([st(60), st(62), st(64), st(20)]);
ok('WB-FE-02b', '>=3 -> loc median: 20kg (<50% median 62) bi loai', med.length === 3 && !med.some(r => r.weight === 20));

const bound = filterRealWeighIns([st(60), st(62), st(64), st(31)]);
ok('WB-FE-02c', 'bien == floor (31 = 50% cua median 62) -> GIU (so sanh >=)', bound.length === 4);

const mixed = filterRealWeighIns([st(70, 'unstable'), st(60), st(61)]);
ok('WB-FE-02d', 'unstable bi loai truoc', mixed.length === 2 && mixed.every(r => r.status === 'stable'));

const minF = filterRealWeighIns([st(1.9), st(60), st(61), st(62)]);
ok('WB-FE-02e', '1.9kg < MIN_VALID(2) bi loai o guard dau', minF.length === 3);

const minB = filterRealWeighIns([st(2), st(2.1), st(2.2)]);
ok('WB-FE-02f', 'bien weight == 2 (MIN_VALID) -> giu', minB.length === 3);

// ── WB-FE-03: calculateStats — 3 nhánh ──
const z = calculateStats([]);
ok('WB-FE-03a', 'mang rong -> tat ca 0', z.newestWeight === 0 && z.maxWeight === 0 && z.minWeight === 0 && z.totalRecords === 0);
const zn = calculateStats(null);
ok('WB-FE-03b', 'null -> tat ca 0 (nhanh !history)', zn.totalRecords === 0);
const s = calculateStats([{ weight: 70 }, { weight: 65 }, { weight: 80 }]);
ok('WB-FE-03c', 'newest=phan tu dau, max/min toan mang', s.newestWeight === 70 && s.maxWeight === 80 && s.minWeight === 65 && s.totalRecords === 3);

// ── WB-FE-04: formatWeight 2 biến thể — nhánh đơn vị vs decimals ──
ok('WB-FE-04a', 'weightUtils: unit=kg -> toFixed(2)', fwUtils(61.934, 'kg') === '61.93');
ok('WB-FE-04b', 'weightUtils: unit=lbs -> nhan 2.20462 roi toFixed', fwUtils(10, 'lbs') === '22.05');
ok('WB-FE-04c', 'weightUtils: default param = kg', fwUtils(61.934) === '61.93');
ok('WB-FE-04d', 'weightHandlers: decimals param (1 chu so)', fwHandlers(61.96, 1) === '62.0');

rmSync(tmp, { recursive: true, force: true });
const pass = results.filter(r => r.pass).length;
console.log(`\n== WHITE-BOX FE: ${pass}/${results.length} PASS ==`);
process.exit(pass === results.length ? 0 : 1);
