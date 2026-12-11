// AK รายการค่าให้เลือก (dropdown) (11 ธ.ค. 69 ผู้ใช้สั่ง "ทำข้อ 4"): akLParse / akSetL / akLChk / akSet / akTypeF / akKvFix / akLHave / akLOut ในบล็อก lz-ul
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');

const SRC = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKT=[\s\S]*?)\nfunction akShow\(/);
const KV = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(function akKvFix\([\s\S]*?)\nfunction akPh\(/);
const W = load(SRC + '\n' + KV, ['akCols', 'akLParse', 'akSetL', 'akLChk', 'akLs', 'akSet', 'akTypeF', 'akRenF', 'akKvFix', 'akLHave', 'akLOut']);

const mk = () => ({ type: 'FeatureCollection', _ft: [['สถานะ', 't'], ['จนท', 'n']], features: [
  { properties: { _id: 'a', สถานะ: 'ปกติ', จนท: 5 } },
  { properties: { _id: 'b', สถานะ: 'อื่นๆ', จนท: 2 } },
  { properties: { _id: 'c' } }] });

test('akLParse: บรรทัดละค่า ตัดซ้ำ/บรรทัดว่าง แปลงตามชนิด · ผิดบอกบรรทัด', () => {
  assert.deepEqual(W.akLParse('ปกติ\n\n เสร็จแล้ว \r\nปกติ', 't').L, ['ปกติ', 'เสร็จแล้ว']);
  assert.deepEqual(W.akLParse('1,000\n5', 'n').L, [1000, 5]);
  assert.deepEqual(W.akLParse('1/10/2569', 'd').L, ['2026-10-01']);
  assert.match(W.akLParse('5\nห้า', 'n').e, /บรรทัดที่ 2/);
  assert.deepEqual(W.akLParse('', 't').L, []);
});

test('akSetL + akCols เก็บรายการ · บังคับ = akSet ปฏิเสธค่านอกรายการ · แนะนำ = ผ่าน · ว่างผ่านเสมอ', () => {
  const fc = mk();
  assert.equal(W.akSetL(fc, 'สถานะ', ['ปกติ', 'เสร็จแล้ว'], 1), '');
  assert.deepEqual(W.akCols(fc)[0], ['สถานะ', 't', ['ปกติ', 'เสร็จแล้ว'], 1]);
  assert.match(W.akSet(fc, new Set(['c']), 'สถานะ', 'ไม่มี'), /ไม่อยู่ในรายการ/);
  assert.equal(fc.features[2].properties.สถานะ, undefined, 'ผิด = ไม่แก้');
  assert.equal(W.akSet(fc, new Set(['c']), 'สถานะ', 'เสร็จแล้ว'), '');
  assert.equal(W.akSet(fc, new Set(['c']), 'สถานะ', ''), '');
  assert.equal(W.akLOut(fc, 'สถานะ'), 1, 'b = อื่นๆ อยู่นอกรายการ');
  W.akSetL(fc, 'สถานะ', ['ปกติ'], 0);
  assert.equal(W.akSet(fc, new Set(['c']), 'สถานะ', 'อะไรก็ได้'), '');
  W.akSetL(fc, 'สถานะ', [], 1);
  assert.deepEqual(W.akCols(fc)[0], ['สถานะ', 't'], 'รายการว่าง = ลบรายการ');
});

test('akRenF คงรายการ · akTypeF แปลงรายการตามชนิดใหม่ (แปลงไม่ได้ = ไม่แก้)', () => {
  const fc = mk();
  W.akSetL(fc, 'จนท', [5, 2, 10], 1);
  assert.equal(W.akRenF(fc, 'จนท', 'คน'), '');
  assert.deepEqual(W.akCols(fc)[1], ['คน', 'n', [5, 2, 10], 1]);
  assert.equal(W.akTypeF(fc, 'คน', 't'), '');
  assert.deepEqual(W.akCols(fc)[1][2], ['5', '2', '10']);
  W.akSetL(fc, 'สถานะ', ['ปกติ'], 1);
  fc.features.forEach(f => delete f.properties.สถานะ);
  assert.match(W.akTypeF(fc, 'สถานะ', 'n'), /ค่าในรายการ/);
  assert.equal(W.akCols(fc)[0][1], 't');
});

test('akKvFix (ฟอร์มหลังวาด) ตรวจรายการบังคับ · akLHave ค่าที่มีเรียงแล้ว', () => {
  const fc = mk();
  W.akSetL(fc, 'สถานะ', ['ปกติ', 'เสร็จแล้ว'], 1);
  const kv = { สถานะ: 'ไม่มี' };
  assert.match(W.akKvFix({ fc }, kv), /ไม่อยู่ในรายการ/);
  const ok = { สถานะ: 'ปกติ', จนท: '3' };
  assert.equal(W.akKvFix({ fc }, ok), '');
  assert.deepEqual(ok, { สถานะ: 'ปกติ', จนท: 3 });
  assert.deepEqual(W.akLHave(fc, 'สถานะ', 't'), ['ปกติ', 'อื่นๆ']);
  assert.deepEqual(W.akLHave(fc, 'จนท', 'n'), [2, 5]);
});
