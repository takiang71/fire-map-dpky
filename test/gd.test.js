// GD วันที่ถ่าย/ผู้ให้ภาพ Google (บล็อก lz-gd): ถอด protobuf · เส้นทาง octree · วันที่ · โหนดตามระดับไทล์ · รอยต่อภาพ — ข้อมูลจำลอง ไม่ต่อเน็ต
const test = require('node:test'), assert = require('node:assert/strict');
const { HTML, load } = require('./helpers.cjs');
const code = HTML.split('id="lz-gd">')[1].split('</script>')[0];
const vi = n => { const o = []; do { const b = n % 128; n = Math.floor(n / 128); o.push(n ? b | 128 : b) } while (n); return o };
const N = (f, v) => [...vi(f * 8), ...vi(v)], L = (f, b) => [...vi(f * 8 + 2), ...vi(b.length), ...b];
const day = (y, m, d) => y * 512 + m * 32 + d;
const thD = d => d.getDate() + '/' + (d.getMonth() + 1) + '/' + (d.getFullYear() + 543);
const mk = hit => { const log = []; return Object.assign(load(code, ['GD', 'gdPb', 'gdF', 'gdQuad', 'gdD', 'gdAt', 'gdFmt'], { thD, dbg() { }, FTO: { aux: 1 }, fetchT: async u => { const p = decodeURIComponent(u.split('/rt/earth/')[1]); log.push(p); const b = hit(p); return b ? { ok: true, status: 200, arrayBuffer: async () => Uint8Array.from(b).buffer } : { ok: false, status: 404 } } }), { log }) };

test('gdPb: ตัวเลขหลายไบต์/ก้อนข้อมูล/ข้ามชนิดคงที่ · ข้อมูลขาด = throw', () => {
  const g = mk(() => null), o = g.gdPb(Uint8Array.from([...N(1, 1036899), ...L(3, [7, 8]), 5 * 8 + 5, 1, 2, 3, 4, ...N(6, 5)]));
  assert.equal(g.gdF(o, 1), 1036899); assert.deepEqual([...g.gdF(o, 3)], [7, 8]); assert.equal(g.gdF(o, 6), 5);
  assert.throws(() => g.gdPb(Uint8Array.from([10, 50, 1])));
});
test('gdQuad: ประเทศไทยอยู่ช่อง 3,1 และจุดต่างกันแยกเส้นทาง · gdD ถอดวันที่', () => {
  const g = mk(() => null), a = g.gdQuad(14.1691823, 101.9157272, 20);
  assert.equal(a.length, 20); assert.deepEqual(a.slice(0, 2), [3, 1]); assert.ok(a.every(x => x >= 0 && x < 4));
  assert.notDeepEqual(a, g.gdQuad(14.1691823, 101.9257, 20));
  assert.deepEqual({ ...g.gdD(day(2025, 2, 27)) }, { y: 2025, m: 2, d: 27 }); assert.equal(g.gdD(0), null);
});
test('gdAt: เดินโหนดจากรากถึงระดับไทล์ → วันที่ + ผู้ให้ภาพ', async () => {
  const la = 14.1691823, lo = 101.9157272; let path;
  const node = (seg, f, dt) => L(1, [...N(1, [...seg].reduceRight((v, c) => v * 8 + +c, 0) * 4 + seg.length - 1 + f * 4 * 8 ** seg.length), ...N(2, 9), ...(dt ? L(12, L(1, N(1, dt))) : [])]);
  const g = mk(p => {
    if (p === 'PlanetoidMetadata') return L(1, N(2, 77));
    if (p.startsWith('Copyrights')) return L(1, [...N(1, 398), ...L(3, [...Buffer.from('Airbus')])]);
    if (p.startsWith('NodeData')) return N(3, 398);
    const m = /^BulkMetadata\/pb=!1m2!1s(\d*)!2u/.exec(p), at = m[1].length; if (at > 12) return null;
    const seg = path.slice(at, at + 4).join(''), b = [];
    if (at === 12) b.push(...node(seg.slice(0, 2), 4, day(2025, 2, 27)));
    b.push(...node(seg, at === 12 ? 4 : 0)); return b;
  });
  path = g.gdQuad(la, lo, 20);
  const r = await g.gdAt(lo, la, 14); assert.ok(r, g.log.join('\n'));
  assert.equal(g.gdFmt(r), 'ภาพถ่าย 27/2/2568 · Airbus');
});
test('gdAt: ต้นทางล้ม = throw (ผู้เรียกขึ้นว่าอ่านไม่ได้) และไม่จำรุ่นเดิม · gdFmt รอยต่อ/เดือน/ช่วง', async () => {
  const g = mk(() => null); await assert.rejects(g.gdAt(101, 14, 15)); assert.equal(g.GD.ep, 0);
  const A = { d: { y: 2025, m: 1, d: 6 }, by: 'Airbus' }, B = { d: { y: 2025, m: 2, d: 27 }, by: 'Airbus' };
  assert.equal(g.gdFmt({ mx: [A, B] }), 'รอยต่อภาพถ่าย 6/1/2568 / 27/2/2568 · Airbus');
  assert.equal(g.gdFmt({ d: A.d, d2: B.d, by: '' }), 'ภาพถ่าย 6/1/2568 – 27/2/2568');
});
test('หน้าพิมพ์รวม marker อ่าง/แม่น้ำ/สถานีฝุ่น · แถบความทึบชั้นผู้ใช้ไม่ชนคำสั่งโฟลเดอร์ (data-a ขึ้นต้น f)', () => {
  const f = /function pmMarks\([^\n]*/.exec(HTML) || /pmMarks=[^\n]*/.exec(HTML); for (const k of ['RLM', 'RWM', 'STM']) assert.ok(f && f[0].includes(k), k);
  assert.ok(HTML.includes('type="range" data-a="po"')); assert.ok(!/type="range" data-a="f/.test(HTML));
});
