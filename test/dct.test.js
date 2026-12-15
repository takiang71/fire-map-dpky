// เส้นชั้นความสูงของแผนที่ฐานโทนมืด (dctSeg ใน index.html): ตำแหน่งตัดขอบ, ระดับ, อานม้า, ช่องว่าง NaN, ขอบไทล์ต่อกัน
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load, HTML } = require('./helpers.cjs');
const { dctSeg } = load(grab(/function dctSeg[\s\S]*?(?=\nmaplibregl\.addProtocol\('dct')/), ['dctSeg'], {});
const run = (E, w, h, iv) => { const o = []; dctSeg(Float32Array.from(E), w, h, iv, (...a) => o.push(a)); return o };

test('พื้นเอียงตามแกน x: เส้นตั้งที่ตำแหน่งประมาณค่าเชิงเส้น ครบทุกระดับ', () => {
  const o = run([10, 60, 10, 60], 2, 2, 20); /* ระดับ 20, 40, 60 */
  assert.deepEqual(o.map(a => a[0]), [20, 40, 60]);
  for (const [L, x1, , x2] of o) { assert.ok(Math.abs(x1 - (L - 10) / 50) < 1e-6); assert.ok(Math.abs(x2 - x1) < 1e-6) }
});
test('ราบ / มี NaN / ต่ำกว่าระดับแรก = ไม่มีเส้น', () => {
  assert.equal(run([20, 20, 20, 20], 2, 2, 20).length, 0);
  assert.equal(run([NaN, 60, 10, 60], 2, 2, 20).length, 0);
  assert.equal(run([-30, 5, -30, 5], 2, 2, 20).length, 0);
});
test('อานม้า: สองเส้นไม่ไขว้กัน และแยกตามค่ากลาง', () => {
  const hi = run([30, 15, 15, 30], 2, 2, 20), lo = run([22, 5, 5, 22], 2, 2, 20);
  for (const o of [hi, lo]) assert.equal(o.length, 2);
  assert.ok(hi[0][1] > 0 && hi[0][2] === 0 && hi[0][3] === 1); /* ค่ากลางสูง: บน–ขวา */
  assert.ok(lo[0][2] === 0 && lo[0][3] === 0); /* ค่ากลางต่ำ: บน–ซ้าย */
});
test('เนินปิด: ปลายทุกเส้นต่อกันเป็นวง (แต่ละจุดใช้ 2 ครั้ง)', () => {
  const w = 21, E = Array.from({ length: w * w }, (_, i) => 103.5 - ((i % w) - 10) ** 2 - ((i / w | 0) - 10) ** 2), n = new Map();
  for (const [L, a, b, c, d] of run(E, w, w, 50)) for (const k of [[L, a, b], [L, c, d]].map(v => v.map(x => x.toFixed(4)).join())) n.set(k, (n.get(k) || 0) + 1);
  assert.ok(n.size > 10); assert.ok([...n.values()].every(v => v === 2));
});
test('คลาสป้ายเมฆไม่ชนฉากหลังป๊อปอัป .md (เคยคลุมทั้งแผงดาวเทียม 16 ธ.ค. 69)', () => {
  assert.ok(!/em\.className='vcc'[^;]*' md'/.test(HTML)); assert.ok(HTML.includes("' vmd'") && HTML.includes('em.vcc.vmd{'));
});
