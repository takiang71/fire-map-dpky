// AK สรุปสถิติ / จัดกลุ่ม (11 ธ.ค. 69 ผู้ใช้สั่ง "ทำข้อ 3"): akSum / akSKey / akSV / akSLab ในบล็อก lz-ul
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');

const BASE = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKT=[\s\S]*?)\nfunction akShow\(/);
const GT = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const akGT=[^\n]*)/);
const SUM = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKSF=[\s\S]*?)\nfunction akSForm\(/);
const W = load(BASE + '\n' + GT + '\nconst akShow=v=>"ว:"+v;\n' + SUM, ['akSum', 'akSV', 'akSLab', 'akSKey']);

const F = (id, g, p) => ({ properties: Object.assign({ _id: id }, p), geometry: { type: g } });
const FS = [
  F('a', 'Point', { หน่วย: 'ขญ.1', จนท: 5, วัน: '2026-09-30' }),
  F('b', 'LineString', { หน่วย: 'ขญ.3', จนท: 12, วัน: '2026-10-01' }),
  F('c', 'LineString', { หน่วย: 'ขญ.3', จนท: 'ไม่ทราบ', วัน: '2026-10-15' }),
  F('d', 'Polygon', { หน่วย: 'ขญ.3', จนท: 3 }),
  F('e', 'Point', { จนท: 7, วัน: '2025-12-31' }),
];

test('akSum: จัดกลุ่มข้อความ = เรียงตามจำนวนมาก→น้อย · ว่างอยู่ท้าย · สถิตินับเฉพาะค่าตัวเลข · รวมทั้งหมด', () => {
  const { G, T } = W.akSum(FS, 'หน่วย', 't', 'd', ['จนท']);
  assert.deepEqual(G.map(g => [g.k, g.n, g.ids.join('')]), [['ขญ.3', 3, 'bcd'], ['ขญ.1', 1, 'a'], [null, 1, 'e']]);
  const s = G[0].v[0];
  assert.deepEqual([s.c, W.akSV(s, 's'), W.akSV(s, 'a'), W.akSV(s, 'n'), W.akSV(s, 'x')], [2, 15, 7.5, 3, 12]);
  assert.deepEqual([T.n, W.akSV(T.v[0], 's'), T.v[0].c], [5, 27, 4]);
  assert.equal(W.akSV({ c: 0, s: 0 }, 's'), null, 'ไม่มีค่าตัวเลข = ว่าง ไม่ใช่ 0');
});

test('akSum: ชนิด · ไม่จัดกลุ่ม · วันที่เป็นเดือน/ปี พ.ศ./ปีงบ (เรียงตามเวลา)', () => {
  assert.deepEqual(W.akSum(FS, '#ty', 't', 'd', []).G.map(g => [g.k, g.n]), [['เส้น', 2], ['หมุด', 2], ['พื้นที่', 1]], 'จำนวนเท่ากัน = เรียงตามตัวอักษรไทย');
  const all = W.akSum(FS, '', 't', 'd', ['จนท']);
  assert.deepEqual(all.G.map(g => [g.k, g.n]), [['', 5]]);
  assert.deepEqual(W.akSum(FS, 'วัน', 'd', 'm', []).G.map(g => g.k), ['2025-12', '2026-09', '2026-10', null]);
  assert.deepEqual(W.akSum(FS, 'วัน', 'd', 'y', []).G.map(g => [g.k, g.n]), [['2568', 1], ['2569', 3], [null, 1]]);
  assert.deepEqual(W.akSum(FS, 'วัน', 'd', 'f', []).G.map(g => [g.k, g.n]), [['2569', 2], ['2570', 2], [null, 1]], 'ต.ค. = ปีงบถัดไป');
  assert.equal(W.akSLab('2570', 'วัน', 'd', 'f'), 'ปีงบ 2570');
  assert.equal(W.akSLab(null, 'หน่วย', 't', 'd'), '(ว่าง)');
});

test('akSum: กลุ่มฟิลด์ตัวเลข = เรียงค่าน้อย→มาก', () => {
  assert.deepEqual(W.akSum(FS, 'จนท', 'n', 'd', []).G.map(g => g.k), ['3', '5', '7', '12', 'ไม่ทราบ']);
});
