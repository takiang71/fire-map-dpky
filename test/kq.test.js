// KQ ติดตามกองไฟ (28 ธ.ค. 69) — ฟังก์ชันบริสุทธิ์ใน lz-kq (คั่น KQ-LIB) จาก index.html จริง
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), src = h.slice(h.indexOf('/*KQ-LIB-BEGIN*/'), h.indexOf('/*KQ-LIB-END*/'));
const K = vm.runInThisContext('(()=>{' + src + ';return {KQC0,kqKm,kqBr,kqDd,kqFire,kqSeen,kqWind,kqNear}})()'), H = 36e5, T = Date.UTC(2026, 1, 1);
const p = (la, lo, h, sat) => ({ la, lo, ms: T + h * H, d: Math.floor((T + h * H + 7 * H) / 864e5), sat });
test('kqKm/kqBr/kqDd: ระยะ ทิศ และมุมต่างข้าม 0°', () => {
  assert.ok(Math.abs(K.kqKm([102, 14], [102, 14.01]) - 1.106) < .01); assert.ok(K.kqBr([102, 14], [102, 14.1]) < .01);
  assert.ok(Math.abs(K.kqBr([102, 14], [102.1, 14]) - 90) < .01); assert.equal(K.kqDd(350, 20), 30); assert.equal(K.kqDd(10, 190), 180);
});
test('kqFire: นับรอบตามดวง (≤20 นาที) · ขยับเกิน 750 ม. จึงบอกทิศ · เรียงเวลาเอง', () => {
  const f = K.kqFire([p(14.02, 102, 12.8, 'NOAA20'), p(14, 102, 0, 'NOAA20'), p(14.001, 102, .1, 'NOAA20'), p(14, 102, .8, 'NOAA21')]);
  assert.equal(f.R.length, 3); assert.equal(f.n, 4); assert.equal(f.t0, T); assert.ok(f.mv < 1 || f.mv > 359); assert.ok(f.km > 2.1 && f.km < 2.3);
  assert.equal(K.kqFire([p(14, 102, 0, 'NOAA20'), p(14.004, 102, 12, 'NOAA20')]).mv, null, '440 ม. = ในความคลาดเคลื่อน');
  assert.equal(K.kqFire([p(14, 102, 0, 'NOAA20')]).mv, null);
});
test('kqSeen: ผ่านแล้วแต่ข้อมูลยังไม่เข้า ห้ามนับเป็น "ไม่พบ" · ขอบแถบ/อนาคตไม่นับ', () => {
  const t1 = T, P = [{ t: T }, { t: T + 12 * H }, { t: T + 13 * H, edge: true }, { t: T + 24 * H }, { t: T + 36 * H }], now = T + 30 * H;
  assert.deepEqual({ ...K.kqSeen(P, t1, T + 12 * H, now) }, { miss: 1, wait: 1 });
  assert.deepEqual({ ...K.kqSeen(P, t1, T, now) }, { miss: 0, wait: 2 });
  assert.deepEqual({ ...K.kqSeen(P, t1, T + 25 * H, now) }, { miss: 2, wait: 0 });
});
test('kqWind: ลมเปลี่ยนทิศต่อเนื่อง 2 ชม. · วูบเดียว/ลมอ่อนไม่เตือน · ลมแรงเตือนครั้งเดียว · ไม่เกิน 12 ชม.', () => {
  const y = (u, d, g) => ({ t: Array.from({ length: 25 }, (_, i) => T + i * H), u: Array.from({ length: 25 }, (_, i) => u(i)), d: Array.from({ length: 25 }, (_, i) => d(i)), g: Array.from({ length: 25 }, (_, i) => g(i)) }), C = K.KQC0;
  let E = K.kqWind(y(() => 12, i => i < 5 ? 350 : 60, () => 20), C); assert.equal(E.length, 1); assert.deepEqual([E[0].k, E[0].i, E[0].f, E[0].d], ['turn', 5, 350, 60]);
  assert.equal(K.kqWind(y(() => 12, i => i === 5 ? 180 : 350, () => 20), C).length, 0, 'วูบเดียว');
  assert.equal(K.kqWind(y(() => 5, i => i * 40 % 360, () => 9), C).length, 0, 'ลมอ่อน');
  E = K.kqWind(y(i => i >= 3 ? 25 : 10, () => 90, () => 30), C); assert.deepEqual(E.map(e => [e.k, e.i]), [['hard', 3]]);
  E = K.kqWind(y(() => 10, () => 90, i => i === 0 ? 45 : 20), C); assert.deepEqual(E.map(e => [e.k, e.i]), [['hard', 0]]);
  assert.equal(K.kqWind(y(i => i >= 14 ? 30 : 10, () => 90, () => 20), C).length, 0, 'เกิน 12 ชม.');
});
test('kqNear: ใกล้สุดก่อน · กรองเฉพาะน้ำครบ 3 ปี · ไฟล์จริงมีครบช่อง', () => {
  const R = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'wpond', 'index.json'), 'utf8')).r, c = [102.3, 14.3], a = K.kqNear(R, c, true, 3), b = K.kqNear(R, c, false, 3);
  assert.equal(a.length, 3); assert.ok(a.every(o => o.x.c === 'a')); assert.ok(a[0].km <= a[1].km && a[1].km <= a[2].km); assert.ok(b[0].km <= a[0].km);
});
