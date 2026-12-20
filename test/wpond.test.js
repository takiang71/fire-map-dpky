// แหล่งน้ำในพื้นที่อนุรักษ์ (WQ) — scripts/build_wpond.js + data/wpond/index.json
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { cls, rai, build } = require('../scripts/build_wpond');
const O = (o = {}) => ({ lo: 101.5, la: 14.3, n: 160, w: [160, 120, 150, 140, 100], s: [2, 2, 2, 2, 2], seen: 3, steep: false, ina: 1, ar: 'ก', rs: '', on: '', ...o });

test('wpond: กลุ่มจากช่วงแล้ง 3 ปี · ตัดนอกเขต/เห็นช่วงเดียว/ที่ลาดชัน', () => {
  assert.equal(cls(O()), 'a'); assert.equal(cls(O({ s: [0, 1, 2, 2, 2] })), 'a'); assert.equal(cls(O({ s: [2, '?', 2, 2, 1] })), 'b'); assert.equal(cls(O({ s: [2, 2, 2, 0, '?'] })), 'd'); assert.equal(cls(O({ s: [2, '?', 2, '?', '?'] })), 'e');
  for (const x of [{ ina: .4 }, { seen: 1 }, { steep: true }]) assert.equal(cls(O(x)), null);
});
test('wpond: ช่วงที่ไม่แน่ใจไม่มีตัวเลขไร่ · ชื่ออ่างกรมชลฯ มาก่อน OSM', () => {
  const r = build([O({ s: [2, '?', 2, 2, 2], rs: 'r1', on: 'osm' })], [{ id: 'r1', n: 'อ่าง' }], ['ก']);
  assert.deepEqual(r[0].s, [2, 3, 2, 2, 2]); assert.deepEqual(r[0].w, [10, null, 9.38, 8.75, 6.25]); assert.equal(r[0].m, 'อ่าง'); assert.equal(rai(16000), 1000);
});
test('wpond: ไฟล์ที่ขึ้นเว็บครบรูปแบบ', () => {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/wpond/index.json'), 'utf8'));
  assert.ok(j.r.length > 300); assert.equal(j.r.length, j.n.a + j.n.b + j.n.d + j.n.e); assert.equal(j.p.length, 5);
  for (const x of j.r) { assert.ok(x.lo > 100.9 && x.lo < 103.4 && x.la > 13.4 && x.la < 15); assert.ok('abde'.includes(x.c) && j.ar[x.a] && x.n >= .25); assert.ok(x.s.slice(0, 3).filter(s => s === 1 || s === 2).length >= 2) }
});
