// NP แท็บบริเวณที่มักเกิดไฟ / โอกาสพบไฟวันถัดไป (29 ธ.ค. 69) — ฟังก์ชันบริสุทธิ์ใน lz-np (คั่น NP-LIB) จาก index.html จริง
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), src = h.slice(h.indexOf('/*NP-LIB-BEGIN*/'), h.indexOf('/*NP-LIB-END*/'));
const N = vm.runInThisContext('(()=>{' + src + ';return {NPKX,NPKY,npMo,npFy,npCe,npAB,npKm,npLv,npRank,npSq,npClus,npNear,npRing}})()');
const day = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5, at = (x, y, d) => ({ lo: x / N.NPKX, la: y / N.NPKY, d }), all = () => true;
test('npFy/npMo: ปีงบเริ่ม 1 ต.ค.', () => { assert.equal(N.npFy(day(2026, 9, 30)), 2569); assert.equal(N.npFy(day(2026, 10, 1)), 2570); assert.equal(N.npMo(day(2026, 12, 29)), 12) });
test('npLv: ขอบระดับ 3/4 และ 9/10 จุด', () => assert.deepEqual([1, 3, 4, 9, 10, 50].map(N.npLv), [1, 1, 2, 2, 3, 3]));
test('npSq/npCe: จุดอยู่ในช่องของตัวเอง · ช่อง 2×2 กม.', () => {
  const p = { lo: 102.0312, la: 14.4871 }, q = N.npSq(N.npCe(p))[0]; assert.ok(p.lo >= q[0][0] && p.lo <= q[1][0] && p.la >= q[0][1] && p.la <= q[2][1]);
  assert.ok(Math.abs(N.npKm({ lo: q[0][0], la: q[0][1] }, { lo: q[1][0], la: q[1][1] }) - 2) < .01); assert.ok(Math.abs(N.npKm({ lo: q[1][0], la: q[1][1] }, { lo: q[2][0], la: q[2][1] }) - 2) < .01);
});
test('npRank: ไหม้หลายปีมาก่อนไหม้ปีเดียวหลายจุด · เดือนติดกันครึ่งน้ำหนัก (ข้ามปี ธ.ค.–ม.ค.) · เดือนอื่นไม่นับ · ตัดนอกแนวเขต', () => {
  const A = at(11001, 1601, 0), B = at(11101, 1601, 0), P = [];
  for (const y of [2023, 2024, 2025]) P.push({ ...A, d: day(y, 2, 10) });
  for (let i = 0; i < 9; i++) P.push({ ...B, d: day(2024, 2, 1 + i) });
  P.push({ ...at(11201, 1601, 0), d: day(2024, 7, 1) });
  const R = N.npRank(P, 2, all, 200); assert.equal(R[0].k, N.npCe(A)); assert.equal(R[0].s, 3); assert.equal(R.find(c => c.k === N.npCe(B)).s, 1); assert.equal(R.length, 18, 'สองที่ × 9 ช่อง · ก.ค. ไม่เข้า');
  assert.equal(N.npRank([{ ...A, d: day(2024, 12, 5) }], 1, all, 9)[0].s, .5); assert.equal(N.npRank([{ ...A, d: day(2024, 1, 5) }], 12, all, 9)[0].s, .5); assert.equal(N.npRank([{ ...A, d: day(2024, 11, 5) }], 1, all, 9).length, 0);
  assert.ok(N.npRank(P, 2, lo => lo > (11050) / N.NPKX, 200).every(c => N.npAB(c.k)[0] > 5520)); assert.equal(N.npRank(P, 2, all, 5).length, 5);
});
test('npClus: ต่อเป็นลูกโซ่ ≤1 กม. · กองใหญ่มาก่อน', () => {
  const C = N.npClus([at(100, 100), at(100.9, 100), at(101.8, 100), at(110, 100)]); assert.deepEqual(C.map(c => c.length), [3, 1]);
  assert.ok(N.npNear(at(102, 100), C[0], 2)); assert.ok(!N.npNear(at(104, 100), C[0], 2));
});
test('npRing: พื้นที่วง 2 กม. ≈ 4π ตร.กม. · วงปิด · สองจุดชิดกันรวมเป็นรูปเดียว · กองวงแหวนมีรู', () => {
  const ar = r => Math.abs(r.slice(1).reduce((s, q, i) => s + (r[i][0] - r[0][0]) * N.NPKX * (q[1] - r[0][1]) * N.NPKY - (q[0] - r[0][0]) * N.NPKX * (r[i][1] - r[0][1]) * N.NPKY, 0) / 2);
  const a = N.npRing([at(11000, 1600)], 2); assert.equal(a.length, 1); assert.deepEqual(a[0][0], a[0].at(-1)); assert.ok(Math.abs(ar(a[0]) - 4 * Math.PI) < .3, String(ar(a[0])));
  const b = N.npRing([at(11000, 1600), at(11000.9, 1600)], 2); assert.equal(b.length, 1); assert.ok(ar(b[0]) > ar(a[0]) + 3 && ar(b[0]) < ar(a[0]) + 4.2, String(ar(b[0])));
  const o = N.npRing(Array.from({ length: 40 }, (_, i) => at(11000 + 5 * Math.cos(i * Math.PI / 20), 1600 + 5 * Math.sin(i * Math.PI / 20))), 2); assert.equal(o.length, 2, 'วงนอก + รู'); assert.ok(Math.abs(ar(o[1]) - 9 * Math.PI) < 1.5, String(ar(o[1])));
});
