// จุด FIRMS ที่ตั้งใจเติม (fill) ต้องไม่ถูก sync ลบเมื่อดึงวันนั้นซ้ำ — scripts/lib/firms.js stale()
const test = require('node:test'), assert = require('node:assert');
const { stale, missing } = require('../scripts/lib/firms');
const P = { d: 20115, t: 136, la: 1433534, lo: 10319719, sat: 'NOAA21' }, S = new Set(['NOAA20', 'NOAA21']);

test('stale: จุด FIRMS สำรองปกติถูกลบเมื่อ API มีดาวเทียมนั้นแล้ว', () => {
  const r = { ...P, src: 'firms' };
  assert.equal(stale(r, S, [r]), true);
  assert.equal(stale(r, new Set(['NOAA20']), [r]), false);
  assert.equal(stale(r, undefined, [r]), false);
});
test('stale: จุดที่เติม (fill) คงอยู่ เว้นแต่ API ส่งจุดเดียวกันมา', () => {
  const r = { ...P, src: 'firms', fill: 1 }, far = { ...P, la: P.la + 2000 }, other = { ...P, sat: 'NOAA20' }, twin = { ...P, t: 138, la: P.la + 60 };
  assert.equal(stale(r, S, [r, far, other]), false);
  assert.equal(stale(r, S, [r, twin]), true);
});
test('stale: จุดจาก API ไม่ถูกลบ', () => { assert.equal(stale(P, S, [P]), false) });
test('missing: พิกัดขยับ ~450 ม. = จุดเดิม ไม่เติม · จุดข้างเคียงของจุดที่มีคู่แล้ว = เติม', () => {
  const B = [{ ...P }], moved = { ...P, la: P.la + 430 }, next = { ...P, la: P.la + 300 };
  let m = missing([moved], B); assert.deepEqual([m.add.length, m.near.length, m.pair], [0, 1, 0]);
  m = missing([{ ...P }, next], B); assert.deepEqual([m.add, m.near.length, m.pair], [[next], 0, 1]);
  m = missing([{ ...P, la: P.la + 900 }], B); assert.equal(m.add.length, 1);
});
