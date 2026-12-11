// AK คำนวณฟิลด์ (11 ธ.ค. 69 ผู้ใช้สั่ง "ทำข้อ 1 กับ 2"): ฟังก์ชันล้วนในบล็อก lz-ul
//  - akHotN นับจุดความร้อนในพื้นที่ (หักรู) / ภายในระยะจากหมุด/เส้น + วันล่าสุด
//  - akCSet ใส่ค่าที่คำนวณได้ลงฟิลด์ใหม่/เดิม (แปลงตามชนิดเดิม · เฉพาะช่องว่าง · ไม่มีค่า = ข้าม)
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');

const BASE = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKT=[\s\S]*?)\nfunction akShow\(/);
const HOT = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const akIn=[\s\S]*?)\nasync function akCalc\(/);
const SET = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(function akCSet\([\s\S]*?)\nfunction akCForm\(/);
const W = load(BASE + '\n' + HOT + '\n' + SET, ['akHotN', 'akCSet', 'akCols']);

const sq = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const P = [
  { lo: 101.05, la: 14.05, d: 100 },  // ในแปลง
  { lo: 101.15, la: 14.15, d: 120 },  // ในแปลง แต่อยู่ในรู
  { lo: 101.25, la: 14.25, d: 110 },  // ในแปลง
  { lo: 101.41, la: 14.20, d: 130 },  // นอกแปลง ~1 กม. ทางตะวันออก
  { lo: 103.00, la: 15.00, d: 140 },  // ไกล
];

test('akHotN: พื้นที่ = จุดในแปลง (หักรู) + วันล่าสุด · ระยะ 0 ไม่นับรอบแปลง', () => {
  const g = { type: 'Polygon', coordinates: [sq(101, 14, 101.4, 14.4), sq(101.1, 14.1, 101.2, 14.2)] };
  assert.deepEqual(W.akHotN(g, P, 0), { n: 2, last: 110 });
  const m = { type: 'MultiPolygon', coordinates: [[sq(101, 14, 101.1, 14.1)], [sq(102.9, 14.9, 103.1, 15.1)]] };
  assert.deepEqual(W.akHotN(m, P, 0), { n: 2, last: 140 });
  assert.deepEqual(W.akHotN(g, [], 0), { n: 0, last: null });
});

test('akHotN: หมุด/เส้น = ภายในระยะ (เมตร ระนาบ) · หลายจุด/หลายเส้น', () => {
  const pt = { type: 'Point', coordinates: [101.4, 14.2] };
  assert.deepEqual(W.akHotN(pt, P, 1500), { n: 1, last: 130 }, '0.01° ที่ละติจูด 14.2 ≈ 1.08 กม.');
  assert.deepEqual(W.akHotN(pt, P, 1000), { n: 0, last: null });
  const ln = { type: 'LineString', coordinates: [[101.4, 14.0], [101.4, 14.4]] };
  assert.equal(W.akHotN(ln, P, 1500).n, 1, 'ระยะถึงส่วนของเส้น (ไม่ใช่แค่จุดยอด)');
  const ml = { type: 'MultiLineString', coordinates: [[[101.4, 14.0], [101.4, 14.4]], [[103, 14.99], [103, 15.01]]] };
  assert.deepEqual(W.akHotN(ml, P, 1500), { n: 2, last: 140 });
  assert.equal(W.akHotN({ type: 'MultiPoint', coordinates: [[101.05, 14.05], [101.25, 14.25]] }, P, 100).n, 2);
});

test('akCSet: ฟิลด์ใหม่ตามชนิด · ไม่มีค่า = ข้าม · เฉพาะช่องว่าง · ฟิลด์เดิมแปลงตามชนิดเดิม ผิด = bad', () => {
  const fc = { type: 'FeatureCollection', _ft: [['รหัส', 't'], ['คะแนน', 'n']], features: [
    { properties: { _id: 'a', คะแนน: 5 } }, { properties: { _id: 'b' } }, { properties: { _id: 'c', รหัส: 'X' } }] };
  const F = fc.features;
  let r = W.akCSet(fc, F, [12.5, null, 3], 'พื้นที่_ไร่', 'n');
  assert.deepEqual(r, { set: 2, na: 1, keep: 0, bad: 0 });
  assert.deepEqual(W.akCols(fc).find(c => c[0] === 'พื้นที่_ไร่'), ['พื้นที่_ไร่', 'n']);
  assert.equal(F[0].properties['พื้นที่_ไร่'], 12.5);
  assert.equal('พื้นที่_ไร่' in F[1].properties, false);
  r = W.akCSet(fc, F, [7, 8, 9], 'รหัส', 'n', { empty: true });
  assert.deepEqual(r, { set: 2, na: 0, keep: 1, bad: 0 });
  assert.equal(F[0].properties['รหัส'], '7', 'ฟิลด์ข้อความเดิม = เก็บเป็นข้อความ');
  assert.equal(F[2].properties['รหัส'], 'X');
  r = W.akCSet(fc, F, ['หินตั้ง', 4, '2026-12-01'], 'คะแนน', 't');
  assert.deepEqual(r, { set: 1, na: 0, keep: 0, bad: 2 }, 'ข้อความ/วันที่ลงฟิลด์ตัวเลขเดิม = ข้าม');
  assert.equal(F[1].properties['คะแนน'], 4);
  assert.ok(W.akCSet(fc, F, [1, 1, 1], '_x', 'n').e, 'ชื่อฟิลด์ผิด = error ไม่แก้');
});
