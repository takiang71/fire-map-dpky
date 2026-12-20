// ตัวเทียบ GEM-15 กับ ICESat-2 (scripts/icesat2_cmp.js): ถอด predictor 3, จีออยด์, สุ่มไทล์ bilinear, สถิติ, เกณฑ์กรอง
const test = require('node:test'), assert = require('node:assert/strict'), zlib = require('zlib');
const M = require('../scripts/icesat2_cmp.js'), { lon2x, lat2y, x2lon, y2lat } = require('../scripts/lib/gem15');
const near = (a, b, e = 1e-4) => assert.ok(Math.abs(a - b) < e, a + ' ≠ ' + b);

// เข้ารหัส float32 แบบ predictor 3 (แยกไบต์สูง→ต่ำแล้วเก็บผลต่าง)
function pred3(v, w, h) {
  const o = Buffer.alloc(w * h * 4), b = Buffer.alloc(4);
  for (let y = 0; y < h; y++) { const r = o.subarray(y * w * 4, (y + 1) * w * 4); for (let x = 0; x < w; x++) { b.writeFloatBE(v[y * w + x]); for (let k = 0; k < 4; k++) r[x + w * k] = b[k] } for (let i = w * 4 - 1; i > 0; i--) r[i] = (r[i] - r[i - 1]) & 255 }
  return o;
}
test('icesat2_cmp: unpred3 ไป-กลับ', () => { const v = Float32Array.from([-28.5, -27.25, 3.5, 1e3, 0, -0.125]); assert.deepEqual(M.unpred3(pred3(v, 3, 2), 3, 2), v) });

test('icesat2_cmp: openGeoid จุดกริดอยู่ที่มุมพิกเซล', async () => {
  const W = 16, v = new Float32Array(W * W); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) v[y * W + x] = -30 + x + y * .5;
  const z = zlib.deflateSync(pred3(v, W, W)), E = [[256, 3, [W]], [257, 3, [W]], [322, 3, [W]], [323, 3, [W]], [324, 4, [400]], [325, 4, [z.length]], [33550, 12, [.25, .25, 0]], [33922, 12, [0, 0, 0, 100, 16, 0]]], b = Buffer.alloc(400 + z.length);
  b.write('II'); b.writeUInt16LE(42, 2); b.writeUInt32LE(8, 4); b.writeUInt16LE(E.length, 8); let x = 200;
  E.forEach(([t, ty, vs], i) => { const o = 10 + i * 12; b.writeUInt16LE(t, o); b.writeUInt16LE(ty, o + 2); b.writeUInt32LE(vs.length, o + 4); if (ty === 12) { b.writeUInt32LE(x, o + 8); for (const q of vs) { b.writeDoubleLE(q, x); x += 8 } } else if (ty === 3) b.writeUInt16LE(vs[0], o + 8); else b.writeUInt32LE(vs[0], o + 8) });
  z.copy(b, 400); const g = await M.openGeoid(async (a, n) => b.subarray(a, a + n));
  near(await g(100.5, 15.75), -30 + 2 + .5); near(await g(100.125, 15.875), -30 + .5 + .25);
});

test('icesat2_cmp: sampler ข้ามรอยต่อไทล์และข้ามค่าว่าง', () => {
  const X = Math.floor(lon2x(101.5, 13)), Y = Math.floor(lat2y(14.3, 13)), s = M.sampler((x, y) => x > X + 1 ? null : Float32Array.from({ length: 65536 }, (_, i) => (x - X) * 256 + (i & 255)));
  near(s(x2lon(X + 1, 13), y2lat(Y + .5, 13)), 255.5, 1e-3); near(s(x2lon(X + 10.5 / 256, 13), y2lat(Y + .5, 13)), 10, 1e-3); assert.ok(Number.isNaN(s(x2lon(X + 3, 13), y2lat(Y + .5, 13))));
});

test('icesat2_cmp: stat/corr/เกณฑ์', () => {
  const s = M.stat([1, 2, 3, 4, 100]); assert.equal(s.med, 3); near(s.nmad, 1.4826); near(M.corr([1, 2, 3], [2, 4, 6]), 1);
  const r = { strong: 1, night: 1, cloud: 1, water: 0, te: 300, N: -28, nte: 30, ref: 2, g: 330, a: 335, c: 1, hc: null, hm: null, nca: 0 };
  assert.ok(M.good(r) && M.goodC(r) && M.isOpen(r)); assert.equal(M.ground(r), 328); assert.ok(!M.good({ ...r, nte: 19 }) && !M.good({ ...r, cloud: 2 }) && !M.good({ ...r, ref: null }));
  const t = { ...r, hc: 15, hm: 8, nca: 90 }; assert.ok(!M.isOpen(t)); near(M.lidC(t).Hm, 6);
});
