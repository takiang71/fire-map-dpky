// AK ส่งออก + Excel (11 ธ.ค. 69 ผู้ใช้สั่ง "ทำข้อ 5"): akXRows / akXFld ในบล็อก lz-ul
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');

const SRC = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKT=[\s\S]*?)\nfunction akShow\(/);
const X = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKXF=[\s\S]*?)\nfunction akXlsx\(/);
const STUB = `const akGeoV=(g,k)=>({la:14.1234567,lo:101.7654321,ue:812345.4,un:1612345.6,uz:'47P',lm:/Line/.test(g.type)?1234.56:null,ar:/Polygon/.test(g.type)?12.345:null})[k];`;
const W = load(SRC + '\n' + STUB + '\n' + X, ['akXRows', 'akXFld', 'AKXF']);

const fc = { type: 'FeatureCollection', _ft: [['สถานะ', 't', ['ปกติ', 'เสร็จแล้ว'], 1], ['จนท', 'n'], ['วันที่', 'd']], features: [
  { properties: { _id: 'a', name: 'แนว A', สถานะ: 'ปกติ', จนท: 12, วันที่: '2026-12-05' }, geometry: { type: 'LineString', coordinates: [] } },
  { properties: { _id: 'b', name: 'แปลง', จนท: '' }, geometry: { type: 'Polygon', coordinates: [] } }] };

test('akXRows: หัว + ค่าตามชนิด (ตัวเลขเป็นตัวเลข วันที่เป็น Date ท้องถิ่น ว่าง = null) + พิกัด/ขนาด', () => {
  const A = W.akXRows(fc, fc.features);
  assert.deepEqual(A[0], ['ชื่อ', 'รายละเอียด', 'ชนิด', 'สถานะ', 'จนท', 'วันที่', 'ละติจูด', 'ลองจิจูด', 'UTM E', 'UTM N', 'UTM โซน', 'ความยาว / เส้นรอบรูป (ม.)', 'พื้นที่ (ไร่)']);
  const r = A[1];
  assert.deepEqual(r.slice(0, 5), ['แนว A', null, 'เส้น', 'ปกติ', 12]);
  assert.ok(r[5] instanceof Date && r[5].getFullYear() === 2026 && r[5].getMonth() === 11 && r[5].getDate() === 5);
  assert.deepEqual(r.slice(6), [14.123457, 101.765432, 812345, 1612346, '47P', 1234.6, null]);
  assert.deepEqual(A[2].slice(0, 6), ['แปลง', null, 'พื้นที่', null, null, null]);
  assert.equal(A[2][12], 12.35);
  assert.equal(W.akXRows(fc, [fc.features[1]]).length, 2, 'ส่งออกเฉพาะแถวที่ส่งมา');
});

test('akXFld: ชีตฟิลด์บอกชนิดและรายการค่าให้เลือก · AKXF มี xlsx เป็นรูปแบบแรก', () => {
  const S = W.akXFld(fc);
  assert.deepEqual(S[3], ['สถานะ', 'ข้อความ', 'ปกติ, เสร็จแล้ว', 'ใช่']);
  assert.deepEqual(S[5], ['วันที่', 'วันที่', null, null]);
  assert.equal(W.AKXF[0][0], 'xlsx');
});
