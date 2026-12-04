// วันแล้งต่อเนื่อง (CDD) กรมอุตุฯ: ถอด GIF (scripts/lib/gif.js) → ตารางระดับ (scripts/lib/cdd.js) — fixture = ภาพจริงจาก arcims.tmd.go.th
//   cdd_031226.gif ถึง 3 ธ.ค. 2569 (สีครบ 15 ระดับ) · cdd_150421.gif ถึง 15 เม.ย. 2564 (สีระดับ 10–14 กับ 15–19 วันซ้ำกันในภาพ → ช่วงรวม)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { readGIF } = require('../scripts/lib/gif');
const C = require('../scripts/lib/cdd');
const F = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));

test('readGIF อ่านภาพ 320×650 พาเลต 256 สี', () => {
  const g = readGIF(F('cdd_031226.gif'));
  assert.equal(g.w, 320); assert.equal(g.h, 650); assert.equal(g.pal.length, 256);
  assert.equal(g.idx.length, 320 * 650);
  assert.deepEqual(g.pal[g.idx[0]], [255, 255, 255]); /* มุมซ้ายบนเป็นพื้นขาว */
  assert.throws(() => readGIF(Buffer.from('not a gif')), /ไม่ใช่ไฟล์ GIF/);
});

test('decode ภาพ 3 ธ.ค. 69: พิกัดและค่าตรงกับภาพต้นทาง', () => {
  const r = C.decode(F('cdd_031226.gif'));
  assert.ok(r.n > 55000 && r.n < 62000, 'จำนวนช่องที่มีค่า ' + r.n);
  assert.deepEqual(r.mg, []);
  const at = (lo, la) => C.label(r.cls[C.cell(lo, la)], r.mg);
  assert.equal(at(101.37, 14.44), '15–19 วัน');  /* เขาใหญ่ */
  assert.equal(at(98.98, 18.79), '20–24 วัน');   /* เชียงใหม่ */
  assert.equal(at(104.9, 15.5), '25–29 วัน');    /* อุบลราชธานี */
  assert.equal(at(100.47, 7.0), '0 วัน');        /* หาดใหญ่ ฝนตก */
  assert.equal(at(102.6, 13.0), 'ไม่มีข้อมูล');  /* กัมพูชา */
  assert.equal(C.cell(90, 14), -1);
  assert.deepEqual(C.areaStats(r.cls), [[20, 20], [20, 20], [20, 20], [15, 20], [20, 20]]);
});

test('decode ภาพที่สีสองระดับซ้ำกัน → ช่วงรวม 10–19 วัน', () => {
  const r = C.decode(F('cdd_150421.gif'));
  assert.deepEqual(r.mg, [[5, 6]]);
  const v = [...r.cls].find(x => x === 25);
  assert.equal(v, 25, 'มีช่องช่วงรวม (20+ระดับ 5)');
  assert.equal(C.label(25, r.mg), '10–19 วัน');
  assert.equal(C.low(25), 5); assert.equal(C.high(25, r.mg), 6);
});

test('enc/dec ตารางเป็นข้อความ และป้ายช่วง', () => {
  const a = Uint8Array.from([0, 1, 14, 20, 25, 255]), s = C.enc(a);
  assert.equal(s, 'aboAF.');
  assert.deepEqual([...C.dec(s)], [...a]);
  assert.equal(C.label(0), '0 วัน'); assert.equal(C.label(1), '1 วัน'); assert.equal(C.label(2), '2–4 วัน');
  assert.equal(C.label(13), '60–99 วัน'); assert.equal(C.label(14), '100 วันขึ้นไป'); assert.equal(C.label(255), 'ไม่มีข้อมูล');
  assert.equal(C.fileOf('2026-12-03'), 'DrySpell031226.gif');
});

test('readXls + stations: DryDay.xls รายสถานี (BIFF5) 124 สถานี', () => {
  const { readXls } = require('../scripts/lib/xls');
  const rows = readXls(F('cdd_dryday_031226.xls'));
  assert.deepEqual(rows[0], ['STN_LONG', 'STN_LAT', 'DryDays', 'STNCODE']);
  const a = C.stations(rows);
  assert.equal(a.length, 124);
  assert.deepEqual(a[0], { code: '436201', lon: 103.2481, lat: 15.2258, n: 26 });
  const by = Object.fromEntries(a.map(s => [s.code, s.n]));
  assert.equal(by['440401'], 18); /* สระแก้ว — แผนที่วันเดียวกัน 15–19 วัน */
  assert.throws(() => C.stations([['LON', 'LAT', 'X']]), /หัวตาราง/);
  assert.deepEqual(C.stations([['STN_LONG', 'STN_LAT', 'DryDays', 'STNCODE'], [101, 14, '', 1], [0, 0, 3, 2], [101, 14, 5, 3]]), [{ code: '3', lon: 101, lat: 14, n: 5 }]);
  assert.throws(() => readXls(Buffer.alloc(600)), /ไม่ใช่ไฟล์ .xls/);
});
