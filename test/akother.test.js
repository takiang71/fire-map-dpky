// AK เลือกตามตำแหน่งเทียบกับชั้นอื่น (11 ธ.ค. 69 ผู้ใช้สั่ง "ทำข้อ 5"): akGPrep akGDist akWOther ในบล็อก lz-ul
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');

const SRC = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKT=[\s\S]*?)\nfunction akShow\(/);
const IN = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const akIn=[\s\S]*?)\nasync function akCalc\(/);
const G = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(function akGPrep\([\s\S]*?)\n\/\* ---------- AK บันทึกเงื่อนไข/);
const ANCHOR = `const ulAnchor=g=>g.type==='Point'?g.coordinates:g.type==='LineString'?g.coordinates[Math.floor(g.coordinates.length/2)]:g.type==='Polygon'?[g.coordinates[0].slice(0,-1).reduce((s,p)=>s+p[0],0)/(g.coordinates[0].length-1),g.coordinates[0].slice(0,-1).reduce((s,p)=>s+p[1],0)/(g.coordinates[0].length-1)]:null;`;
const W = load(ANCHOR + '\n' + SRC + '\n' + IN + '\n' + G, ['akGPrep', 'akGDist', 'akWOther']);

const X = p => p; /* เมตรตรง ๆ */
const pt = c => ({ type: 'Point', coordinates: c }), sq = (x, y, s) => ({ type: 'Polygon', coordinates: [[[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]] });

test('akGDist (ระนาบเมตร): จุด-จุด · จุด-เส้น · อยู่ในแปลง = 0 · เส้นตัดกัน = 0 · แปลง-แปลง', () => {
  const d = (a, b) => W.akGDist(W.akGPrep(a, X), W.akGPrep(b, X));
  assert.equal(d(pt([0, 0]), pt([3, 4])), 5);
  assert.equal(d(pt([5, 5]), { type: 'LineString', coordinates: [[0, 0], [10, 0]] }), 5);
  assert.equal(d(pt([5, 5]), sq(0, 0, 10)), 0);
  assert.equal(d(sq(2, 2, 1), sq(0, 0, 10)), 0);
  assert.equal(d({ type: 'LineString', coordinates: [[0, -5], [0, 5]] }, { type: 'LineString', coordinates: [[-5, 0], [5, 0]] }), 0);
  assert.equal(d(sq(0, 0, 10), sq(13, 0, 10)), 3);
  assert.equal(d(pt([20, 5]), sq(0, 0, 10)), 10);
  const hole = { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]] };
  assert.equal(d(pt([5, 5]), hole), 1);
});

test('akWOther: #a ชื่อแปลงที่อยู่ · #d ระยะใกล้สุด (ม.) · #c จำนวนในแปลง/รอบระยะ', () => {
  const F = [{ geometry: pt([101.5, 14.3]) }, { geometry: pt([101.6, 14.3]) }, { geometry: sq(101.7, 14.29, 0.02) }];
  const Gs = [{ properties: { name: 'แปลง ก' }, geometry: sq(101.495, 14.295, 0.01) }, { properties: {}, geometry: sq(101.595, 14.295, 0.01) }];
  assert.deepEqual(W.akWOther(F, Gs, 'a', {}), ['แปลง ก', '(ไม่มีชื่อ)', null]);
  const D = W.akWOther(F, [{ geometry: pt([101.51, 14.3]) }], 'd', {});
  assert.ok(Math.abs(D[0] - 1079) < 15, D[0]); assert.ok(Math.abs(D[1] - 9710) < 100, D[1]); assert.ok(D[2] > 20000 && D[2] < 21000, D[2]);
  assert.deepEqual(W.akWOther(F, Gs, 'c', { r: 1000 }), [1, 1, 0]);
  assert.deepEqual(W.akWOther(F, [{ properties: { name: 'จุดน้ำ 1' }, geometry: pt([101.51, 14.3]) }, { properties: {}, geometry: pt([101.62, 14.3]) }], 'n', {}), ['จุดน้ำ 1', '(ไม่มีชื่อ)', '(ไม่มีชื่อ)']);
  assert.throws(() => W.akWOther(F, Gs, 'c', { r: 0 }), /ระยะ/);
});
