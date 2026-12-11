// AK ลงสีตามค่า (11 ธ.ค. 69 ผู้ใช้สั่ง "ทำข้อ 6"): akYBuild / akYExpr / akYCnt / akYPal ในบล็อก lz-ul
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');

const SRC = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKT=[\s\S]*?)\nfunction akShow\(/);
const Y = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKYP=[\s\S]*?)\nfunction akYCur\(/);
const W = load(SRC + '\n' + Y, ['akYBuild', 'akYExpr', 'akYCnt', 'akYPal', 'akYMix']);

const F = [['ปกติ', 5], ['เสร็จแล้ว', 12], ['ปกติ', 1], [null, 30], ['วางแผน', 'x']].map(([s, n], i) => ({ properties: { _id: 'f' + i, สถานะ: s, จนท: n } }));

test('akYPal / akYMix: ชุดหลากสีวน · ชุดไล่สีหัวท้ายตรงจุดปลาย', () => {
  assert.equal(W.akYMix(['#000000', '#ffffff'], 0.5), '#808080');
  const P = W.akYPal('y', 3);
  assert.deepEqual(P, ['#ffffb2', '#fd8d3c', '#bd0026']);
  assert.equal(W.akYPal('c', 14)[12], W.akYPal('c', 14)[0]);
});

test('akYBuild แบบแยกค่า: รายการค่าให้เลือกมาก่อน แล้วตามจำนวน · akYExpr = match · akYCnt', () => {
  const s = W.akYBuild(F, 'สถานะ', 't', 'u', 5, 'e', 'c', ['เสร็จแล้ว', 'ยกเลิก']);
  assert.deepEqual(s.I.map(x => x[0]), ['เสร็จแล้ว', 'ยกเลิก', 'ปกติ', 'วางแผน']);
  s.o = '#999999';
  const x = W.akYExpr(s);
  assert.equal(x[0], 'match');
  assert.deepEqual(x.slice(2, 4), ['เสร็จแล้ว', s.I[0][1]]);
  assert.equal(x[x.length - 1], '#999999');
  assert.deepEqual(W.akYCnt(F, s), { c: [1, 0, 2, 1], o: 1 });
});

test('akYBuild แบบช่วงค่า: ช่วงเท่ากัน/ควอนไทล์ · ค่าไม่ใช่ตัวเลข = สีอื่น · step ถูกต้อง', () => {
  const s = W.akYBuild(F, 'จนท', 'n', 'g', 3, 'e', 'y');
  assert.deepEqual(s.I.map(x => x[0]), [[1, 10.6667], [10.6667, 20.3333], [20.3333, 30]]);
  const x = W.akYExpr(s);
  assert.equal(x[0], 'case');
  assert.deepEqual(x[2].slice(0, 3), ['step', ['get', 'จนท'], '#ffffb2']);
  assert.equal(x[2][3], 10.6667);
  assert.deepEqual(W.akYCnt(F, s), { c: [2, 1, 1], o: 1 });
  const q = W.akYBuild(F, 'จนท', 'n', 'g', 2, 'q', 'b');
  assert.deepEqual(q.I.map(x => x[0]), [[1, 12], [12, 30]]);
  assert.match(W.akYBuild(F, 'สถานะ', 't', 'g', 3, 'e', 'y').e, /ไม่มีค่าตัวเลข/);
  const one = W.akYBuild([{ properties: { จนท: 4 } }], 'จนท', 'n', 'g', 5, 'e', 'y');
  assert.equal(one.I.length, 1);
  assert.deepEqual(W.akYExpr(one), ['case', ['==', ['typeof', ['get', 'จนท']], 'number'], one.I[0][1], '#9e9e9e']);
});
