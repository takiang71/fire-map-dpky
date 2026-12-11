// AK เลือกตามเงื่อนไข / สูตร / สีตอนส่งออก (11 ธ.ค. 69 ผู้ใช้สั่ง "ทำเรียง 1-6"): akWTest akWPrep akWMatch akFxP akYColOf ในบล็อก lz-ul
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');

const SRC = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKT=[\s\S]*?)\nfunction akShow\(/);
const WH = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKWO=[\s\S]*?)\n\/\* ฟอร์ม \*\//);
const FX = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(function akFxP\([\s\S]*?)\n\/\* ---------- AK ฟอร์มหลังวาด/);
const YC = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(function akYColOf\([\s\S]*?)\nfunction akYOf\(/);
const W = load(SRC + '\n' + WH + '\n' + FX + '\n' + YC, ['akWTest', 'akWPrep', 'akWMatch', 'akFxP', 'akYColOf']);

const fc = { _ft: [['สถานะ', 't'], ['จนท', 'n'], ['วันที่', 'd']], features: [
  { properties: { _id: 'a', สถานะ: 'ปกติ', จนท: 5, วันที่: '2026-12-01' } },
  { properties: { _id: 'b', สถานะ: 'ชำรุด ', จนท: 12, วันที่: '2026-12-10' } },
  { properties: { _id: 'c', สถานะ: '', จนท: null } }] };

test('akWTest: ข้อความไม่สนตัวพิมพ์/ช่องว่าง · ค่าว่างตรงเฉพาะ ว่าง/ไม่เท่ากับ · ตัวเลข/วันที่เทียบค่า', () => {
  assert.ok(W.akWTest('ชำรุด ', 't', 'eq', 'ชำรุด'));
  assert.ok(W.akWTest('ABC', 't', 'has', 'b'));
  assert.ok(!W.akWTest('', 't', 'eq', 'x'));
  assert.ok(W.akWTest('', 't', 'ne', 'x'));
  assert.ok(W.akWTest(null, 'n', 'em'));
  assert.ok(!W.akWTest(null, 'n', 'gt', 1));
  assert.ok(W.akWTest(12, 'n', 'ge', 12));
  assert.ok(!W.akWTest('x', 'n', 'gt', 1));
  assert.ok(W.akWTest('2026-12-10', 'd', 'gt', '2026-12-05'));
});

test('akWPrep + akWMatch: แปลงค่าตามชนิด · ตรงทุกข้อ/ข้อใดข้อหนึ่ง · ค่าผิดชนิด = ข้อความผิดพลาด', () => {
  assert.match(W.akWPrep(fc, [{ f: 'จนท', o: 'gt', v: 'ห้า' }]).e, /จนท/);
  assert.match(W.akWPrep(fc, [{ f: '', o: 'eq', v: '' }]).e, /อย่างน้อย 1/);
  const P = W.akWPrep(fc, [{ f: 'สถานะ', o: 'eq', v: 'ปกติ' }, { f: 'จนท', o: 'gt', v: '10' }]);
  assert.equal(P[1].x, 10);
  const F = fc.features, M = new Map(P.map(p => [p.f, F.map(x => x.properties[p.f])]));
  assert.deepEqual(W.akWMatch(F, P, M, 1), [false, false, false]);
  assert.deepEqual(W.akWMatch(F, P, M, 0), [true, true, false]);
});

test('akFxP: เลขคณิต ลำดับ วงเล็บ ฟังก์ชัน ต่อข้อความ วันที่ · ช่องว่าง/หารศูนย์ = ว่าง · ไม่มี eval', () => {
  const p = { งบ: 1000, ไร่: '8', ชื่อหน่วย: 'ดย.1', ศูนย์: 0, d1: '2026-12-10', d0: '2026-12-01', name: 'แนว ก' };
  const v = s => W.akFxP(s)(p);
  assert.equal(v('[งบ] / [ไร่]'), 125);
  assert.equal(v('2 + 3 × 4'), 14);
  assert.equal(v('(2+3)*4 ÷ 2'), 10);
  assert.equal(v('round([งบ]/3, 2)'), 333.33);
  assert.equal(v('max([งบ], 5, [ไม่มี])'), 1000);
  assert.equal(v('-[ไร่] + 1'), -7);
  assert.equal(v('[ชื่อ] & " - " & [ชื่อหน่วย]'), 'แนว ก - ดย.1');
  assert.equal(v('[d1] - [d0]'), 9);
  assert.equal(v('[งบ] / [ศูนย์]'), null);
  assert.equal(v('[ไม่มี] * 2'), null);
  assert.deepEqual(W.akFxP('[a] + [b] * [a]').f, ['a', 'b']);
  for (const bad of ['', '1 +', '(1', 'alert(1)', '1 ; 2', '[a', '"x']) assert.throws(() => W.akFxP(bad), bad);
});

test('akYColOf: สีของค่าตามแบบแยกค่า/ช่วงค่า (ใช้ตอนส่งออก KMZ/KML/GeoJSON)', () => {
  const u = { m: 'u', o: '#999999', I: [['ปกติ', '#00ff00'], [5, '#0000ff']] };
  assert.equal(W.akYColOf(u, 'ปกติ'), '#00ff00');
  assert.equal(W.akYColOf(u, 5), '#0000ff');
  assert.equal(W.akYColOf(u, null), '#999999');
  const g = { m: 'g', o: '#999999', I: [[[0, 10], '#111111'], [[10, 20], '#222222']] };
  assert.equal(W.akYColOf(g, 3), '#111111');
  assert.equal(W.akYColOf(g, 10), '#222222');
  assert.equal(W.akYColOf(g, 'x'), '#999999');
});
