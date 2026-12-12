// TP แผนที่ภูมิประเทศ L7018 (12 ธ.ค. 69): scripts/lib/pmtiles.js (เขียน/อ่าน PMTiles v3) + worker/layers.mjs (บัตรผ่าน + ไทล์จาก R2 จำลอง)
//  · ลำดับ id ตามสเปก PMTiles (ค่าทดสอบเดียวกับ pmtiles.js: z1 = 1..4 · 12/3423/1763 = 19078479)
//  · ไดเรกทอรีรากเกิน 16 KB → แตก leaf แล้วอ่านกลับครบ · Worker อ่านไฟล์เดียวกันได้ไทล์ตรงทุกแผ่น
//  · บัตรผ่าน: ไม่ล็อกอิน = 401 · ไม่มีบัตร/บัตรปลอม/หมดอายุ = 401 · ไม่มีไทล์ = 204 · ไม่ผูก R2 = 503
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), { pathToFileURL } = require('url');
const P = require('../scripts/lib/pmtiles.js');

test('zxyToId ตามสเปก PMTiles v3', () => {
  assert.deepEqual([[0, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0], [2, 0, 0]].map(a => P.zxyToId(...a)), [0, 1, 2, 3, 4, 5]);
  assert.equal(P.zxyToId(12, 3423, 1763), 19078479);
});

function sample(n) { const T = []; for (let x = 0; T.length < n; x++) for (let y = 0; y < 64 && T.length < n; y++) T.push({ z: 15, x: 25600 + x, y: 15000 + y, data: Buffer.from(`t${x}/${y}` + 'x'.repeat((x * 7 + y) % 50)) }); return T }

test('pmWrite/pmGet: ไดเรกทอรีรากเล็ก + แตก leaf เมื่อเกิน 16 KB', () => {
  for (const n of [50, 20000]) {
    const T = sample(n), b = P.pmWrite(T, { name: 't' }, { bounds: [101, 13.5, 103.25, 14.75] }), H = P.pmHeader(b);
    assert.equal(H.tiles, n); assert.equal(H.type, 4); assert.equal(H.minz, 15); assert.ok(H.rootOff + H.rootLen <= 16384);
    if (n > 1000) assert.ok(H.leafLen > 0, 'ต้องมี leaf');
    for (const t of T) assert.deepEqual(P.pmGet(b, t.z, t.x, t.y), t.data);
    assert.equal(P.pmGet(b, 15, 1, 1), null); assert.equal(P.pmGet(b, 14, 12800, 7500), null);
    assert.deepEqual(JSON.parse(b.subarray(H.metaOff, H.metaOff + H.metaLen)), { name: 't' });
  }
});

class KV { constructor() { this.m = new Map() } async get(k, o) { const v = this.m.get(k); if (v == null) return null; return (o && (o.type || o)) === 'json' ? JSON.parse(v) : v } async put(k, v) { this.m.set(k, String(v)) } async delete(k) { this.m.delete(k) } async list() { return { keys: [], list_complete: true } } }
class R2 { constructor(b) { this.b = b; this.n = 0 } async get(k, o) { if (k !== 'topo-l7018.pmtiles') return null; this.n++; const { offset, length } = o.range, s = this.b.subarray(offset, offset + length); return { etag: 'e1', arrayBuffer: async () => s.buffer.slice(s.byteOffset, s.byteOffset + s.byteLength) } } }

test('Worker: บัตรผ่าน + ไทล์จาก R2 (ไม่อ่าน KV ตอนส่งไทล์)', async () => {
  const W = (await import(pathToFileURL(path.join(__dirname, '..', 'worker', 'layers.mjs')).href)).default;
  const T = sample(20000), file = P.pmWrite(T, {}, {}), kv = new KV(), r2 = new R2(file);
  const env = { LAYERS: kv, ADMIN_PASS: 'admin-secret-pass', TOPO: r2 };
  const call = async (p, o = {}) => { const r = await W.fetch(new Request('https://x.test' + p, o), env); return { s: r.status, r } };
  assert.equal((await (await call('/')).r.json()).topo, true);
  assert.equal((await call('/topo-pass', { method: 'POST' })).s, 401, 'ไม่ล็อกอินขอบัตรไม่ได้');
  const tok = (await (await call('/login', { method: 'POST', body: JSON.stringify({ u: 'admin', p: 'admin-secret-pass' }) })).r.json()).token;
  const pr = await call('/topo-pass', { method: 'POST', headers: { authorization: 'Bearer ' + tok } }); assert.equal(pr.s, 200);
  const { k, exp } = await pr.r.json(); assert.ok(exp > Date.now() + 6 * 36e5 && exp <= Date.now() + 12 * 36e5, 'อายุ 6–12 ชม.');
  assert.ok(!/admin/.test(k), 'บัตรไม่มีชื่อผู้ใช้');
  const t = T[12345]; let kvGets = 0; const g0 = kv.get.bind(kv); kv.get = (...a) => { kvGets++; return g0(...a) };
  const ok = await call(`/topo/${t.z}/${t.x}/${t.y}?k=${k}`); assert.equal(ok.s, 200); assert.equal(ok.r.headers.get('content-type'), 'image/webp');
  assert.deepEqual(Buffer.from(await ok.r.arrayBuffer()), t.data); assert.match(ok.r.headers.get('cache-control'), /private/);
  for (const u of T.slice(0, 300)) assert.deepEqual(Buffer.from(await (await call(`/topo/${u.z}/${u.x}/${u.y}?k=${k}`)).r.arrayBuffer()), u.data);
  assert.equal(kvGets, 0, 'ส่งไทล์ต้องไม่อ่าน KV');
  assert.equal((await call(`/topo/15/1/1?k=${k}`)).s, 204, 'ไม่มีไทล์');
  assert.equal((await call(`/topo/${t.z}/${t.x}/${t.y}`)).s, 401, 'ไม่มีบัตร');
  const [a, h] = k.split('.');
  assert.equal((await call(`/topo/${t.z}/${t.x}/${t.y}?k=${a}.${h}.AAAAAAAAAAAAAAAAAAAAAA`)).s, 401, 'ลายเซ็นปลอม');
  assert.equal((await call(`/topo/${t.z}/${t.x}/${t.y}?k=${(Date.now() - 1000).toString(36)}.${h}.${k.split('.')[2]}`)).s, 401, 'หมดอายุ/แก้วันที่');
  assert.equal((await call(`/topo/15/a/1?k=${k}`)).s, 400);
  delete env.TOPO; assert.equal((await call(`/topo/${t.z}/${t.x}/${t.y}?k=${k}`)).s, 503, 'ไม่ผูก R2');
});

test('build_topo หน้ากาก: ในแนวเขต = 1 · ห่าง 1.9 กม. ยังเห็น · เกิน 2.1 กม. = 0 (ขอบจาง ~60 ม.) · รูในรูปหลายเหลี่ยมนอกระยะ = 0', () => {
  const { buildMask, maskA, maskHits } = require('../scripts/build_topo.js');
  /* สี่เหลี่ยม 0.2° (~22 กม.) มีรูกลาง 0.1° — ระยะจากขอบรูถึงกลางรู ~5.5 กม. > 2 กม. */
  const sq = (w, s, e, n) => [[w, s], [e, s], [e, n], [w, n], [w, s]], M = buildMask([sq(102, 14, 102.2, 14.2), sq(102.05, 14.05, 102.15, 14.15)], 2000);
  const mLon = 111320 * Math.cos(14.1 * Math.PI / 180);
  assert.equal(maskA(M, 102.02, 14.1), 1, 'ในแนวเขต');
  assert.equal(maskA(M, 102.2 + 1500 / mLon, 14.1), 1, 'นอกขอบ 1.5 กม.');
  assert.equal(maskA(M, 102.2 + 2200 / mLon, 14.1), 0, 'นอกขอบ 2.2 กม.');
  /* ขอบจาง: กริดหน้ากาก ~44 ม. → ตำแหน่งขอบคลาดได้ ~1 ช่อง (วัดจริง: จางช่วง ~1960–2040 ม.) */
  const f = [1960, 1980, 2000, 2020, 2040].map(d => maskA(M, 102.2 + d / mLon, 14.1)); assert.ok(f.some(v => v > 0 && v < 1) && f[0] >= f[4], 'ขอบจาง ' + f);
  assert.equal(maskA(M, 102.2 + 1940 / mLon, 14.1), 1); assert.equal(maskA(M, 102.2 + 2100 / mLon, 14.1), 0);
  assert.equal(maskA(M, 102.1, 14.1), 0, 'กลางรู (ห่างขอบ ~5.5 กม.)');
  assert.equal(maskA(M, 102.05 + 1000 / mLon, 14.1), 1, 'ในรูแต่ห่างขอบ 1 กม.');
  assert.equal(maskHits(M, 102.3, 14.3, 102.4, 14.4), false); assert.equal(maskHits(M, 102.19, 14.1, 102.21, 14.11), true);
  assert.equal(maskA(M, 105, 14.1), 0, 'นอกกริด');
});
