// ชั้นเวลาเข้าถึงจากหน่วย/ฐาน (AX) — ฟังก์ชันบริสุทธิ์ scripts/lib/access.js + ข้อมูล data/access/index.json
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const A = require('../scripts/lib/access');

test('access: รหัสทาง/ความเร็ว · Tobler · เวลาข้ามช่อง', () => {
  assert.equal(A.wayCode({ highway: 'primary' }), 60);
  assert.equal(A.wayCode({ highway: 'track' }), 15);
  assert.equal(A.wayCode({ highway: 'path' }), 1);
  assert.equal(A.wayCode({ highway: 'construction' }), 0);
  assert.equal(A.wayCode({ highway: 'service', access: 'private' }), 0);
  assert.ok(Math.abs(A.tobler(0) - 5.04) < 0.01, 'ทางราบ ~5 กม./ชม.');
  assert.ok(A.tobler(-0.05) > A.tobler(0.2) && A.tobler(0.2) > A.tobler(0.5), 'ลงเล็กน้อยเร็วสุด ชันขึ้นช้าลง');
  // ถนน 60 กม./ชม. 100 ม. = 6 วิ · ต่างความเร็ว = ใช้ช้ากว่า
  assert.ok(Math.abs(A.stepSec(100, 60, 60, 0) - 6) < 1e-9);
  assert.ok(Math.abs(A.stepSec(100, 60, 20, 0) - 18) < 1e-9);
  // เดินในป่า ทางราบ 100 ม. = 100/(5.04*0.6/3.6) ≈ 119 วิ · บนทางเดิน ≈ 71 วิ
  assert.ok(Math.abs(A.stepSec(100, 0, 0, 0) - 100 / (A.tobler(0) * A.OFF / 3.6)) < 1e-6);
  assert.ok(A.stepSec(100, 1, 1, 0) < A.stepSec(100, 0, 0, 0));
  assert.ok(A.stepSec(100, 0, 0, 30) > A.stepSec(100, 0, 0, -5), 'ขึ้นชันช้ากว่าลงเล็กน้อย');
});

test('access: ระดับเวลา + เข้ารหัสไทล์ข้อมูล', () => {
  assert.deepEqual([0, 30, 31, 60, 119, 180, 300, 301, 999].map(A.lvT), [1, 1, 2, 2, 3, 4, 5, 6, 6]);
  assert.equal(A.PAL.length, A.AXB.length + 2);
  assert.deepEqual(A.dec(...A.enc(4, 125, 40)), { u: 4, t: 126, w: 40, cap: false });
  assert.equal(A.dec(...A.enc(0, 9999, 9999)).cap, true);
  assert.equal(A.dec(0, 0, 0), null);
  for (const i of [-1, 0, 1, 65535, 5324799]) assert.equal(A.dec24(...A.enc24(i)), i);
});

test('access: data/access/index.json ครบ · หน่วย ≤254 · ไทล์ที่ระบุมีไฟล์จริง', () => {
  const D = path.join(__dirname, '..', 'data', 'access'), f = path.join(D, 'index.json');
  if (!fs.existsSync(f)) return; // ยังไม่ได้รัน build_access
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.ok(j.units.length > 50 && j.units.length <= 254);
  for (const u of j.units) assert.ok(u.length === 5 && typeof u[0] === 'string' && u[3] > 100 && u[3] < 104 && u[4] > 13 && u[4] < 15.5, JSON.stringify(u));
  assert.equal(j.zd, 11); assert.equal(j.dx0 % 256, 0); assert.equal(j.dy0 % 256, 0); assert.equal(j.dw % 256, 0);
  for (const t of j.d) { const [x, y] = t.split('_'); assert.ok(Number.isInteger(+x) && Number.isInteger(+y), t); assert.ok(fs.existsSync(path.join(D, 'd', '11', x, y + '.png')), t) }
  for (const [z, l] of Object.entries(j.tiles)) for (const t of l) { const [x, y] = t.split('_'); assert.ok(fs.existsSync(path.join(D, 'v', z, x, y + '.png')), z + '/' + t) }
  assert.ok(Object.keys(j.s).some(k => /เขาใหญ่/.test(k)));
});
