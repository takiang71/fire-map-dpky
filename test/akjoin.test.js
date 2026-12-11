// AK Join (11 ธ.ค. 69 ผู้ใช้สั่ง "ทำ Join ตาราง Excel/CSV ต่อเลย"): เชื่อมตารางจากไฟล์เข้ากับวัตถุของชั้นตามคอลัมน์คีย์
//  - ฟังก์ชันล้วนในบล็อก lz-ul (akTab akHdr akKey akJGuess akJoin) + ตัวแยก CSV ของ GIO (csvRows/dec) ดึงจาก index.html มารันใน Node
//  - คีย์ซ้ำในไฟล์ = แถวแรก · ค่าว่างในไฟล์ไม่ลบค่าเดิม · ไม่เขียนทับ = เติมเฉพาะช่องว่าง · ชนิดไม่ตรงฟิลด์เดิม = ข้าม · dry ไม่แก้อะไร
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load } = require('./helpers.cjs');

const A = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const AKT=[\s\S]*?)\nfunction akShow\(/);
const B = grab(/<script type="text\/x-lazy" id="lz-ul">[\s\S]*?(const akDay=[\s\S]*?)\n\/\* อ่านไฟล์ /);
const W = load(A + '\n' + B, ['akTab', 'akHdr', 'akKey', 'akJV', 'akJGuess', 'akJoin', 'akCols']);
const CSV = grab(/(function csvRows\(t\)\{[\s\S]*?return R\.filter\(x=>x\.some\(v=>v\.trim\(\)!==''\)\)\})/);
const csvRows = load(CSV, ['csvRows']).csvRows;

const fc = () => ({
  type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { _id: 'a', name: 'หน่วย ขญ.1', รหัส: 'K01', สถานะ: 'ปกติ', จนท: 2 }, geometry: { type: 'Point', coordinates: [101.5, 14.3] } },
    { type: 'Feature', properties: { _id: 'b', name: 'หน่วย  ขญ.2', รหัส: 'K02' }, geometry: { type: 'Point', coordinates: [101.6, 14.4] } },
    { type: 'Feature', properties: { _id: 'c', name: 'จุดอื่น', รหัส: 'K03' }, geometry: { type: 'Point', coordinates: [101.7, 14.5] } },
  ]
});
const tab = () => W.akTab([[null, null], ['ชื่อ', 'จนท', 'วันที่ตรวจ', 'สถานะ', ''], ['หน่วย ขญ.1', 5, new Date(2026, 11, 5), 'พบไฟ', 'x'], ['หน่วย ขญ.2', 7, '2026-12-01', '', null], ['หน่วย ขญ.2', 99, null, 'ซ้ำ', null], ['ไม่มีในชั้น', 1, null, null, null], ['จุดอื่น', 'สาม', null, null, null]]);

test('akTab/akHdr: ตัดแถวว่างก่อนหัว · หัว = แถวที่มีค่ามากสุดใน 10 แถวแรก · หัวว่าง = คอลัมน์ n · หัวซ้ำต่อท้าย _2 · ตัด _ นำหน้า', () => {
  const T = tab();
  assert.deepEqual(T.H, ['ชื่อ', 'จนท', 'วันที่ตรวจ', 'สถานะ', 'คอลัมน์ 5']);
  assert.equal(T.R.length, 5);
  assert.deepEqual(W.akHdr(['a', 'a', '_id', ' ']), ['a', 'a_2', 'id', 'คอลัมน์ 4']);
  assert.equal(W.akTab([[null], ['', ' ']]), null);
  const R = W.akTab([['รายงานผลการทำแนวกันไฟ'], ['ปีงบ 2570', null, 'หน่วย'], ['ชื่อ', 'จนท', 'สถานะ'], ['ก', 1, 'x']]);
  assert.deepEqual([R.H, R.R.length], [['ชื่อ', 'จนท', 'สถานะ'], 1], 'ข้ามแถวชื่อรายงานด้านบน');
});

test('akKey: ตัวเลข/วันที่/ข้อความ · ไม่สนตัวพิมพ์และช่องว่างซ้อน', () => {
  assert.equal(W.akKey(7, 1), '7');
  assert.equal(W.akKey(new Date(2026, 0, 2), 0), '2026-01-02');
  assert.equal(W.akKey(' Hello   World ', 1), 'hello world');
  assert.equal(W.akKey(' Hello ', 0), 'Hello');
  assert.equal(W.akKey(null, 1), '');
});

test('akJGuess: หัว "ชื่อ" ↔ name เมื่อค่าตรงกันมากสุด · หัวตรงชื่อฟิลด์ (รหัส)', () => {
  assert.deepEqual(W.akJGuess(fc(), tab()), { fk: 0, lk: 'name' });
  assert.deepEqual(W.akJGuess(fc(), W.akTab([['x', 'รหัส'], [1, 'K02'], [2, 'K03']])), { fk: 1, lk: 'รหัส' });
});

test('akJoin: ตรงตามคีย์ (ไม่สนช่องว่างซ้อน) · คีย์ซ้ำ = แถวแรก · ค่าว่างไม่ลบ · ไม่เขียนทับ = เติมช่องว่าง · ชนิดไม่ตรง = ข้าม · ฟิลด์ใหม่เดาชนิด', () => {
  const f = fc(), T = tab(), o = { fk: 0, lk: 'name', cols: [1, 2, 3], ow: false, ci: true };
  const d = W.akJoin(f, T, Object.assign({ dry: 1 }, o)), s = JSON.stringify(f);
  assert.equal(JSON.stringify(f), s, 'dry ไม่แก้');
  assert.deepEqual([d.m, d.nf, d.dup, d.bad], [3, 1, 1, 1]);
  assert.deepEqual(d.u, []);
  assert.deepEqual(d.add, ['วันที่ตรวจ']);
  const r = W.akJoin(f, T, o), P = i => f.features.find(x => x.properties._id === i).properties;
  assert.equal(r.set, d.set);
  assert.equal(P('a').สถานะ, 'ปกติ', 'ไม่เขียนทับค่าเดิม');
  assert.equal(P('a').จนท, 2, 'ไม่เขียนทับตัวเลขเดิม');
  assert.equal(P('a').วันที่ตรวจ, '2026-12-05', 'Date จาก Excel → ปปปป-ดด-วว');
  assert.equal(P('b').จนท, 7, 'คีย์ซ้ำใช้แถวแรก');
  assert.ok(!('สถานะ' in P('b')), 'ค่าว่างในไฟล์ไม่ใส่');
  assert.ok(!('จนท' in P('c')), '"สาม" ไม่ใช่ตัวเลข (ฟิลด์เดิมเป็นตัวเลข) = ข้าม');
  assert.deepEqual(W.akCols(f).find(c => c[0] === 'วันที่ตรวจ'), ['วันที่ตรวจ', 'd']);
  W.akJoin(f, T, Object.assign({}, o, { ow: true }));
  assert.equal(P('a').สถานะ, 'พบไฟ', 'เขียนทับเมื่อเลือก');
  assert.equal(P('a').จนท, 5);
});

test('akJoin: ไม่สนตัวพิมพ์ปิด = ต้องตรงทุกตัว · ไม่เลือกคอลัมน์ / ชื่อคอลัมน์ผิดกติกา = ผิด ไม่แก้', () => {
  const f = fc();
  assert.equal(W.akJoin(f, tab(), { fk: 0, lk: 'name', cols: [1], ci: false, dry: 1 }).m, 2);
  assert.ok(W.akJoin(f, tab(), { fk: 0, lk: 'name', cols: [0] }).e);
  const s = JSON.stringify(f), r = W.akJoin(f, W.akTab([['รหัส', 'name'], ['K01', 'ใหม่']]), { fk: 0, lk: 'รหัส', cols: [1], ow: true });
  assert.equal(r.m, 1);
  assert.equal(f.features[0].properties.name, 'ใหม่', 'คอลัมน์ชื่อ name ใส่ลงชื่อวัตถุ');
  assert.notEqual(JSON.stringify(f), s);
});

test('GIO.csvRows: เดาตัวคั่น ; และอัญประกาศ → akTab', () => {
  const T = W.akTab(csvRows('ชื่อ;จนท\r\n"หน่วย; ขญ.1";5\r\n\r\nหน่วย 2;6\r\n'));
  assert.deepEqual(T.H, ['ชื่อ', 'จนท']);
  assert.deepEqual(T.R, [['หน่วย; ขญ.1', '5'], ['หน่วย 2', '6']]);
});
