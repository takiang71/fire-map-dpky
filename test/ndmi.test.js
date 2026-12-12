// ความแห้งของพืช NDMI (scripts/lib/ndmi.js) — สูตร/ระดับ/รอบครึ่งเดือน/น้ำหนักค่าปกติ · ไม่ใช้เครือข่าย
const test = require('node:test'), assert = require('node:assert/strict');
const N = require('../scripts/lib/ndmi');

test('nd = (B8A − B11)/(B8A + B11) จากค่าสะท้อนจริง (หัก offset 1000) × 1000', () => {
  assert.equal(N.nd(4000, 2000), Math.round((3000 - 1000) / 4000 * 1000));   /* 500 */
  assert.equal(N.nd(2500, 3000), Math.round((1500 - 2000) / 3500 * 1000));
  assert.equal(N.nd(900, 2000), N.NONE, 'ค่าสะท้อนติดลบ (DN < 1000) = ไม่มีข้อมูล ไม่ใช่ค่าผิดปกติ −23');
  assert.equal(N.nd(0, 0), N.NONE);
});

test('ใช้เฉพาะ SCL 4 พืช และ 5 ไม่ใช่พืช', () => {
  assert.deepEqual([...N.OK.keys()].filter(i => N.OK[i]), [4, 5]);
});

test('ระดับความชื้น 5 ระดับ และต่างจากปกติ 5 ระดับ ตามเกณฑ์ขอบ', () => {
  assert.deepEqual([-300, -100, 0, 50, 199, 200, 300, 450].map(N.lvV), [1, 2, 2, 3, 3, 4, 5, 5]);
  assert.equal(N.lvV(N.NONE), 0);
  assert.deepEqual([-200, -150, -100, -50, 0, 49, 50, 149, 150].map(N.lvA), [1, 2, 2, 3, 3, 3, 4, 4, 5]);
});

test('รอบครึ่งเดือน: วันที่ 1–15 = a, 16–สิ้นเดือน = b · ข้ามปี', () => {
  assert.equal(N.pOf('2026-12-12'), '202612a');
  assert.equal(N.pOf('2026-12-16'), '202612b');
  assert.equal(N.pEnd('202602b'), '2026-02-28');
  assert.equal(N.pEnd('202812b'), '2028-12-31');
  assert.equal(N.pPrev('202701a'), '202612b');
  assert.equal(N.pPrev('202612b'), '202612a');
  assert.deepEqual(N.pList('2027-01-03', 4), ['202611b', '202612a', '202612b', '202701a']);
});

test('ช่วงภาพของรอบ = 30 วันจบวันสุดท้ายของรอบ · รอบปัจจุบันจบวันนี้', () => {
  assert.deepEqual(N.pWin('202612a', '2026-12-12'), { d0: '2026-11-13', d1: '2026-12-12', part: true });
  assert.deepEqual(N.pWin('202611b', '2026-12-12'), { d0: '2026-11-01', d1: '2026-11-30', part: false });
  assert.deepEqual(N.pWin('202612a', '2026-12-15'), { d0: '2026-11-16', d1: '2026-12-15', part: false });
});

test('ค่าปกติถ่วงตามวันในแต่ละเดือน · เดือนที่ไม่มีค่าไม่นับ', () => {
  const w = N.baseW('2026-11-16', '2026-12-15');
  assert.deepEqual(w.map(x => x[0]), [11, 12]);
  assert.ok(Math.abs(w[0][1] - 0.5) < 1e-9);
  assert.equal(N.baseAt(w, m => m === 11 ? 30 : 20), 250, 'Int8 × 100 → × 1000');
  assert.equal(N.baseAt(w, m => m === 11 ? 30 : -128), 300, 'ครึ่งหนึ่งไม่มี → ใช้เดือนที่มี');
  assert.equal(N.baseAt(N.baseW('2026-11-03', '2026-12-02'), m => m === 12 ? 30 : -128), N.NONE, 'น้ำหนักที่มีค่าไม่ถึงครึ่ง = ไม่มีค่าปกติ');
});

test('median: ไม่นับ NONE · ต้องมีอย่างน้อย 3 ค่า', () => {
  assert.equal(N.median([5, N.NONE, 1, 3]), 3);
  assert.equal(N.median([4, 1, 3, 2]), 3, 'คู่ = เฉลี่ยสองค่ากลาง ปัดเศษ (2.5 → 3)');
  assert.equal(N.median([1, 2, N.NONE]), N.NONE);
});
