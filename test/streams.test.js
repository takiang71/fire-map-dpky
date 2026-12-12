// ชั้นแม่น้ำ ลำน้ำสาขา (scripts/build_streams.js) — ทิศการไหล/พื้นที่รับน้ำ/Strahler บนตารางจำลอง
const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../scripts/build_streams');

test('Heap: ออกตามคีย์น้อยไปมาก', () => {
  const h = new B.Heap(10); [5, 1, 4, 2, 3].forEach((k, i) => h.push(k, i));
  const o = []; while (h.n) o.push(h.pop()); assert.deepEqual(o, [1, 3, 4, 2, 0]);
});

test('flow + accum: หุบเขารูปตัว V ไหลลงร่องกลางแล้วออกขอบล่าง · แอ่งถูกเติมจนไหลผ่าน', () => {
  const W = 5, H = 6, z = new Float64Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) z[y * W + x] = Math.abs(x - 2) * 10 + (H - y);
  z[3 * W + 2] = 0; /* แอ่งกลางร่อง */
  const F = B.flow(z, W, H), A = B.accum(F.dir, F.order, W);
  assert.equal(F.order.length, W * H);
  assert.equal(A[(H - 1) * W + 2] >= 10, true, 'ทางออกล่างกลางรับน้ำจากร่อง');
  assert.equal(F.dir[3 * W + 2], 2, 'แอ่งไหลลงล่าง (ทิศ 2 = y+1)');
  const total = [...F.dir.keys()].filter(i => F.dir[i] < 0).reduce((s, i) => s + A[i], 0);
  assert.equal(total, W * H, 'น้ำทุกเซลล์ออกขอบ');
});

test('strahler: สองสาขาลำดับ 1 บรรจบ = 2 · สาขาลำดับ 1 เข้าลำดับ 2 ไม่เพิ่ม', () => {
  /* W=4 H=2: (0,0)→(1,1) · (2,0)→(1,1) · (1,1)→(2,1) · (3,0)→(2,1) · (2,1)→(3,1) · (3,1) ออกขอบ */
  const W = 4, dir = Int8Array.from([1, -1, 3, 3, -1, 0, 0, -1]), st = Uint8Array.from([1, 0, 1, 1, 0, 1, 1, 1]);
  const o = B.strahler(dir, Int32Array.from([7, 6, 5, 3, 2, 0]), st, W);
  assert.deepEqual([o[0], o[2], o[3], o[5], o[6], o[7]], [1, 1, 1, 2, 2, 2]);
  const L = B.links(dir, st, o, Uint8Array.from([1, 1, 1, 1, 1, 1, 1, 1]), W);
  assert.deepEqual(L.map(l => [l.o, l.p]).sort(), [[1, [0, 5]], [1, [2, 5]], [1, [3, 6]], [2, [5, 6]], [2, [6, 7]]].sort());
});

test('dp: เส้นตรงเหลือ 2 จุด · มุมคงไว้', () => {
  assert.deepEqual(B.dp([[0, 0], [1, 0.1], [2, 0], [3, 0]], 0.5), [[0, 0], [3, 0]]);
  assert.deepEqual(B.dp([[0, 0], [5, 0], [5, 5]], 0.5), [[0, 0], [5, 0], [5, 5]]);
});

test('rasterize + พิกัด: สี่เหลี่ยมระบายถูกช่อง · lon/lat ↔ พิกเซลกลับค่าเดิม', () => {
  const z = 12, lo = 101.5, la = 14.3;
  assert.ok(Math.abs(B.x2lon(B.lon2x(lo, z), z) - lo) < 1e-9 && Math.abs(B.y2lat(B.lat2y(la, z), z) - la) < 1e-9);
  const X0 = Math.floor(B.lon2x(101.49, z)), Y0 = Math.floor(B.lat2y(14.31, z));
  const sq = [[101.495, 14.305], [101.505, 14.305], [101.505, 14.295], [101.495, 14.295], [101.495, 14.305]];
  const m = B.rasterize([{ geometry: { type: 'Polygon', coordinates: [sq] } }], 200, 200, X0, Y0, z);
  const cx = Math.floor(B.lon2x(101.5, z) - X0), cy = Math.floor(B.lat2y(14.3, z) - Y0);
  assert.equal(m[cy * 200 + cx], 1); assert.equal(m[0], 0);
  const n = m.reduce((s, v) => s + v, 0); assert.ok(n > 500 && n < 1500, 'ราว 30×30 พิกเซล: ' + n);
});
