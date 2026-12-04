// แหล่งเชื้อเพลิง SAVI คำนวณเองจาก Sentinel-2 (scripts/lib/s2.js) — สูตร/การบังเมฆ/ค่ามากสุดของเดือน/อ่านหัว COG · ไม่ใช้เครือข่าย
const test = require('node:test'), assert = require('node:assert/strict');
const S2 = require('../scripts/lib/s2');

test('val = NDVI จาก DN ดิบ ÷ 0.7 × 10000 (สูตรที่ตรงกับไฟล์ตามรอยเผา ม.ค. 69)', () => {
  // ค่าจริงจากภาพ 47PRR ที่ตามรอยเผาให้ 6738 / 8550 / 6801 (±7)
  assert.ok(Math.abs(S2.val(3272, 1176) - 6738) <= 7);
  assert.ok(Math.abs(S2.val(4798, 1205) - 8550) <= 7);
  assert.ok(Math.abs(S2.val(3490, 1240) - 6801) <= 7);
  assert.equal(S2.val(0, 0), S2.NONE);
  assert.ok(S2.val(500, 1500) < 0, 'น้ำ/ไม่ใช่พืช = ค่าลบ (หน้าเว็บไม่ระบายสี)');
});

test('SCL ที่ใช้ = 2,4,5,6,7 (ไม่รวมเมฆ เงาเมฆ ซีร์รัส หิมะ ข้อมูลเสีย)', () => {
  assert.deepEqual([...S2.OK_SCL.keys()].filter(i => S2.OK_SCL[i]), [2, 4, 5, 6, 7]);
});

test('mergeTile: ค่ามากสุดของพิกเซลใส ข้ามเมฆและค่า 0 · ขอบกริดไม่ล้น', () => {
  const C = new Int16Array(S2.W * S2.W).fill(S2.NONE), n = S2.TB * S2.TB;
  const scl = new Uint8Array(n).fill(4), red = new Uint16Array(n).fill(1200), nir = new Uint16Array(n).fill(3000);
  scl[1] = 9; nir[2] = 0;
  assert.equal(S2.mergeTile(C, 0, 0, scl, red, nir), n - 2);
  assert.equal(C[0], S2.val(3000, 1200));
  assert.equal(C[1], S2.NONE, 'เมฆ');
  assert.equal(C[2], S2.NONE, 'ไม่มีข้อมูล');
  // ภาพที่สองเขียวกว่าที่พิกเซล 0 เท่านั้น
  const nir2 = new Uint16Array(n).fill(2000); nir2[0] = 5000;
  S2.mergeTile(C, 0, 0, new Uint8Array(n).fill(5), red, nir2);
  assert.equal(C[0], S2.val(5000, 1200));
  assert.equal(C[3], S2.val(3000, 1200), 'ค่าเดิมที่มากกว่าคงอยู่');
  assert.equal(C[1], S2.val(2000, 1200), 'พิกเซลที่เคยมีเมฆได้ค่าจากภาพใส');
  // แผ่นสุดท้ายของแถว/คอลัมน์ (5490 = 10×512 + 370)
  nir[2] = 3000;
  const last = S2.NB - 1, k = S2.mergeTile(C, last, last, scl.fill(4), red, nir);
  assert.equal(k, (S2.W - last * S2.TB) ** 2);
  assert.equal(C[S2.W * S2.W - 1], S2.val(3000, 1200));
});

test('asTiff: ไม่มีข้อมูล → -9999 แบบไฟล์ตามรอยเผา', () => {
  const C = new Int16Array(S2.W * S2.W).fill(S2.NONE); C[5] = 7000;
  const b = S2.asTiff({ w: S2.W, h: S2.W, x0: 0, y0: 0, px: [20, 20], epsg: 32647 }, C).band(0);
  assert.equal(b[5], 7000); assert.equal(b[0], -9999);
});

test('parseIFDs: อ่านภาพเต็ม + ภาพย่อ (COG) และบอกว่าหัวยาวเกินที่อ่าน', () => {
  // TIFF LE สองชั้น: 10980 / 5490 แผ่น 512
  const tags = w => [[256, 4, [w]], [257, 4, [w]], [258, 3, [16]], [259, 3, [8]], [317, 3, [2]], [322, 3, [512]], [323, 3, [512]], [324, 4, [111]], [325, 4, [222]]];
  const ifd = (T, next) => { const b = Buffer.alloc(2 + T.length * 12 + 4); b.writeUInt16LE(T.length, 0); T.forEach(([t, ty, v], i) => { const e = 2 + i * 12; b.writeUInt16LE(t, e); b.writeUInt16LE(ty, e + 2); b.writeUInt32LE(1, e + 4); ty === 3 ? b.writeUInt16LE(v[0], e + 8) : b.writeUInt32LE(v[0], e + 8) }); b.writeUInt32LE(next, 2 + T.length * 12); return b };
  const h = Buffer.alloc(8); h.write('II', 0, 'latin1'); h.writeUInt16LE(42, 2); h.writeUInt32LE(8, 4);
  const a = ifd(tags(10980), 0), o2 = 8 + a.length, b2 = ifd(tags(5490), 0); a.writeUInt32LE(o2, a.length - 4);
  const L = S2.parseIFDs(Buffer.concat([h, a, b2]));
  assert.deepEqual(L.map(x => [x.w, x.tw, x.comp, x.pred, x.off[0], x.cnt[0]]), [[10980, 512, 8, 2, 111, 222], [5490, 512, 8, 2, 111, 222]]);
  assert.throws(() => S2.parseIFDs(Buffer.from('MM\0*')), /ไม่ใช่ TIFF LE/);
});
