// AK ประวัติการแก้ไขรายแถว (11 ธ.ค. 69 ผู้ใช้สั่ง "ทำข้อ 2 ประวัติการแก้ไขรายแถวต่อเลย"): akHxDiff akHxAdd ในบล็อก lz-ul
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');

const H = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKHM=[\s\S]*?)\nfunction akHxD\(/);
const W = load(`const akE=v=>v==null||v==='';\n` + H, ['akHxDiff', 'akHxAdd']);
const snap = F => new Map(F.map(f => [f.properties._id, [JSON.stringify(f.properties), JSON.stringify(f.geometry)]]));
const pt = c => ({ type: 'Point', coordinates: c });

test('akHxDiff: แก้ค่า (ค่าเดิม→ใหม่) · เพิ่ม · ลบ (เก็บวัตถุไว้กู้) · แก้รูป · ฟิลด์ _ ไม่นับ', () => {
  const a = [{ properties: { _id: 'a', name: 'ก', สถานะ: 'ปกติ', _c: '#f00' }, geometry: pt([1, 1]) }, { properties: { _id: 'b', name: 'ข' }, geometry: pt([2, 2]) }];
  const b = [{ properties: { _id: 'a', name: 'ก', สถานะ: 'เสร็จ', จนท: 5, _c: '#0f0' }, geometry: pt([1, 1]) }, { properties: { _id: 'c', name: 'ค' }, geometry: pt([3, 3]) }];
  const E = W.akHxDiff(snap(a), snap(b), 1000, 'ผู้ทดสอบ', '');
  const ed = E.filter(e => e.a === 'e');
  assert.deepEqual(ed.map(e => [e.f, e.o, e.n]), [['สถานะ', 'ปกติ', 'เสร็จ'], ['จนท', null, 5]]);
  assert.equal(ed[0].u, 'ผู้ทดสอบ'); assert.equal(ed[0].t, 1000); assert.equal(ed[0].nm, 'ก');
  assert.deepEqual(E.filter(e => e.a === 'a').map(e => e.id), ['c']);
  const d = E.find(e => e.a === 'd'); assert.equal(d.id, 'b'); assert.deepEqual(d.x.geometry, pt([2, 2])); assert.equal(d.x.properties.name, 'ข');
  b[0].geometry = pt([9, 9]);
  assert.ok(W.akHxDiff(snap(a), snap(b), 1, '', 'ย้อนกลับ').some(e => e.a === 'g' && e.s === 'ย้อนกลับ'));
});

test('akHxDiff: ค่ายาวตัดเก็บ (tr) · เกิน 300 รายการ = สรุปรายการเดียว', () => {
  const a = [{ properties: { _id: 'a', d: 'x' }, geometry: pt([0, 0]) }], b = [{ properties: { _id: 'a', d: 'y'.repeat(3000) }, geometry: pt([0, 0]) }];
  const e = W.akHxDiff(snap(a), snap(b), 1, '', '')[0]; assert.equal(e.tr, 1); assert.equal(e.n.length, 2001);
  const A = Array.from({ length: 400 }, (x, i) => ({ properties: { _id: 'i' + i, v: 1 }, geometry: pt([0, 0]) })), B = A.map(f => ({ properties: Object.assign({}, f.properties, { v: 2 }), geometry: f.geometry }));
  const S = W.akHxDiff(snap(A), snap(B), 1, '', '');
  assert.equal(S.length, 1); assert.equal(S[0].a, 'b'); assert.equal(S[0].n, 400); assert.deepEqual(S[0].c, { e: 400 });
});

test('akHxAdd: เก็บล่าสุด ≤1000 · รูปวัตถุที่ลบเก็บเฉพาะ 100 รายการล่าสุด', () => {
  const E = Array.from({ length: 1200 }, (x, i) => ({ t: i, a: 'd', id: 'x' + i, x: { type: 'Feature' } }));
  const R = W.akHxAdd([], E);
  assert.equal(R.length, 1000); assert.equal(R[999].t, 1199);
  assert.equal(R.filter(e => e.x).length, 100); assert.ok(R[999].x && !R[0].x);
  assert.ok(E[300].x, 'ไม่แก้รายการเดิม');
});
