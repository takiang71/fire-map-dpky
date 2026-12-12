// TP แผนที่ภูมิประเทศ L7018 (12 ธ.ค. 69): scripts/lib/pmtiles.js (เขียน/อ่าน PMTiles v3) + worker/layers.mjs (บัตรผ่าน + ไทล์จาก D1 จำลอง) + scripts/upload_topo.js
//  · ลำดับ id ตามสเปก PMTiles (ค่าทดสอบเดียวกับ pmtiles.js: z1 = 1..4 · 12/3423/1763 = 19078479)
//  · ไดเรกทอรีรากเกิน 16 KB → แตก leaf แล้วอ่านกลับครบ · Worker อ่านไฟล์เดียวกันได้ไทล์ตรงทุกแผ่น
//  · บัตรผ่าน: ไม่ล็อกอิน = 401 · ไม่มีบัตร/บัตรปลอม/หมดอายุ = 401 · ไม่มีไทล์ = 204 · ยังไม่อัปโหลด = 204 · ไม่ผูก D1 = 503 · อัปโหลดเฉพาะผู้ดูแล ≤ 40 ไทล์/คำขอ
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
/* D1 จำลอง: เฉพาะคำสั่งที่ worker ใช้กับตาราง tile · BLOB คืนเป็น Array ของตัวเลข (แบบ D1 รุ่นเก่า) หรือ ArrayBuffer · นับคำสั่งต่อคำขอ (ฟรี ≤ 50) */
class D1 { constructor(arr) { this.m = new Map(); this.arr = arr; this.q = 0; this.has = false; this.meta = new Map() }
  prepare(sql) { const db = this; return { a: [], bind(...a) { this.a = a; return this }, async first(c) { return (await db.ex(sql, this.a))[0]?.[c] ?? (c ? null : (await db.ex(sql, this.a))[0] ?? null) }, async run() { await db.ex(sql, this.a); return { success: true } }, async all() { return { results: await db.ex(sql, this.a) } }, sql } }
  async batch(Q) { for (const q of Q) await this.ex(q.sql, q.a); return [] }
  async ex(sql, a) { this.q++;
    if (/^CREATE TABLE/.test(sql)) { this.has = true; return [] } if (!this.has) throw new Error('D1_ERROR: no such table: tile');
    if (/^SELECT id, d FROM tile WHERE id >= \? ORDER BY id LIMIT \?/.test(sql)) return [...this.m.keys()].sort((x, y) => x - y).filter(id => id >= a[0]).slice(0, a[1]).map(id => { const v = this.m.get(id); return { id, d: this.arr ? [...v] : v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) } });
    if (/^SELECT d FROM tile/.test(sql)) { const v = this.m.get(a[0]); return v ? [{ d: this.arr ? [...v] : v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) }] : [] }
    if (/^INSERT OR REPLACE INTO tile/.test(sql)) { this.m.set(a[0], new Uint8Array(a[1])); return [] }
    if (/^DELETE FROM tile/.test(sql)) { this.m.clear(); return [] }
    if (/^INSERT OR REPLACE INTO tmeta/.test(sql)) { this.meta.set('ver', a[0]); return [] }
    if (/^SELECT v FROM tmeta/.test(sql)) { const v = this.meta.get('ver'); return v ? [{ v }] : [] }
    if (/^SELECT COUNT/.test(sql)) { let b = 0; for (const v of this.m.values()) b += v.length; return [{ n: this.m.size, b }] }
    throw new Error('sql? ' + sql) } }

for (const arr of [false, true]) test('Worker + upload_topo: อัปโหลดเข้า D1 (ผู้ดูแล) · บัตรผ่าน · ไทล์ตรงทุกไบต์ · ไม่อ่าน KV ตอนส่งไทล์' + (arr ? ' (BLOB เป็น Array)' : ''), async () => {
  const W = (await import(pathToFileURL(path.join(__dirname, '..', 'worker', 'layers.mjs')).href)).default, U = require('../scripts/upload_topo.js');
  const T = sample(3000), all = P.pmEach(P.pmWrite(T, {}, {})), kv = new KV(), db = new D1(arr);
  const env = { LAYERS: kv, ADMIN_PASS: 'admin-secret-pass', TOPODB: db };
  const call = async (p, o = {}) => { db.q = 0; const r = await W.fetch(new Request('https://x.test' + p, o), env); return { s: r.status, r } };
  assert.equal(all.length, T.length); assert.equal((await (await call('/')).r.json()).topo, true);
  assert.equal((await call('/topo-pass', { method: 'POST' })).s, 401, 'ไม่ล็อกอินขอบัตรไม่ได้');
  const tok = (await (await call('/login', { method: 'POST', body: JSON.stringify({ u: 'admin', p: 'admin-secret-pass' }) })).r.json()).token, A = { authorization: 'Bearer ' + tok };
  const pr = await call('/topo-pass', { method: 'POST', headers: A }); assert.equal(pr.s, 200);
  const { k, exp, v: v0 } = await pr.r.json(); assert.equal(v0, '', 'ยังไม่อัปโหลด = เลขรุ่นว่าง'); assert.ok(exp > Date.now() + 6 * 36e5 && exp <= Date.now() + 12 * 36e5, 'อายุ 6–12 ชม.'); assert.ok(!/admin/.test(k), 'บัตรไม่มีชื่อผู้ใช้');
  const t = T[1234]; assert.equal((await call(`/topo/${t.z}/${t.x}/${t.y}?k=${k}`)).s, 204, 'ยังไม่อัปโหลด = ตารางว่าง (ภาพโปร่งใส)');
  /* อัปโหลด */
  const B = U.batches(all); assert.ok(B.every(b => b.length <= 40));
  assert.equal((await call('/topo-up', { method: 'POST', body: U.pack(B[0]) })).s, 401, 'ไม่ล็อกอินอัปโหลดไม่ได้');
  db.m.set(999999, new Uint8Array([1])); db.has = true;
  for (let i = 0; i < B.length; i++) { const r = await call('/topo-up' + (i ? '' : '?clear=1'), { method: 'POST', headers: A, body: U.pack(B[i]) }); assert.equal(r.s, 200); assert.ok(db.q <= 50, 'คำสั่ง D1 ต่อคำขอ ' + db.q) }
  assert.equal(db.m.has(999999), false, 'clear=1 ลบของเดิม');
  const pass = async () => (await (await call('/topo-pass', { method: 'POST', headers: A })).r.json()).v, v1 = await pass(); assert.ok(v1, 'อัปโหลดแล้วมีเลขรุ่น');
  await new Promise(r => setTimeout(r, 5)); await call('/topo-up', { method: 'POST', headers: A, body: U.pack(B[0]) }); assert.notEqual(await pass(), v1, 'อัปโหลดใหม่ = เลขรุ่นเปลี่ยน (ที่อยู่ไทล์เปลี่ยน ไม่ใช้แคชเก่า)'); assert.equal((await (await call('/topo-up', { headers: A })).r.json()).n, T.length);
  assert.equal((await call('/topo-up', { method: 'POST', headers: A, body: U.pack(all.slice(0, 41)) })).s, 400, 'เกิน 40 ไทล์');
  assert.equal((await call('/topo-up', { method: 'POST', headers: A, body: Buffer.from([1, 2, 3]) })).s, 400, 'ข้อมูลขาด');
  /* ส่งไทล์ */
  let kvGets = 0; const g0 = kv.get.bind(kv); kv.get = (...a) => { kvGets++; return g0(...a) };
  const ok = await call(`/topo/${t.z}/${t.x}/${t.y}?k=${k}`); assert.equal(ok.s, 200); assert.equal(ok.r.headers.get('content-type'), 'image/webp');
  assert.deepEqual(Buffer.from(await ok.r.arrayBuffer()), t.data); assert.match(ok.r.headers.get('cache-control'), /private/);
  for (const u of T.slice(0, 200)) assert.deepEqual(Buffer.from(await (await call(`/topo/${u.z}/${u.x}/${u.y}?k=${k}`)).r.arrayBuffer()), u.data);
  for (const [id] of all.slice(0, 50)) { const [z, x, y] = U.idToZxy(id); assert.equal((await call(`/topo/${z}/${x}/${y}?k=${k}`)).s, 200) }
  assert.equal(kvGets, 0, 'ส่งไทล์ต้องไม่อ่าน KV');
  { const r = await call(`/topo/15/1/1?k=${k}`); assert.equal(r.s, 204, 'ไม่มีไทล์'); assert.equal(r.r.headers.get('cache-control'), 'private, max-age=3600', 'ไม่มีไทล์จำแค่ 1 ชม.') } assert.equal((await call(`/topo/3/9/1?k=${k}`)).s, 204, 'พิกัดเกินขอบ');
  assert.equal((await call(`/topo/${t.z}/${t.x}/${t.y}`)).s, 401, 'ไม่มีบัตร');
  const [a, h] = k.split('.');
  assert.equal((await call(`/topo/${t.z}/${t.x}/${t.y}?k=${a}.${h}.AAAAAAAAAAAAAAAAAAAAAA`)).s, 401, 'ลายเซ็นปลอม');
  assert.equal((await call(`/topo/${t.z}/${t.x}/${t.y}?k=${(Date.now() - 1000).toString(36)}.${h}.${k.split('.')[2]}`)).s, 401, 'หมดอายุ/แก้วันที่');
  assert.equal((await call(`/topo/15/a/1?k=${k}`)).s, 400);
  /* ชุดไทล์ /topo-pack (แอป Android เก็บไว้ดูออฟไลน์): ทั้งชุดครบทุกไบต์ ไม่อ่าน KV · n/b เฉพาะชุดแรก · บัตรผิด = 401 */
  { const got = new Map(); let a = 0, req = 0, hd0 = null;
    for (;;) { const r = await call('/topo-pack?a=' + a + '&n=999&k=' + k); assert.equal(r.s, 200); req++; assert.ok(db.q <= 50);
      const b = Buffer.from(await r.r.arrayBuffer()), hl = b.readUInt32LE(0), hd = JSON.parse(b.subarray(4, 4 + hl)); if (!a) hd0 = hd; else assert.equal(hd.n, undefined);
      let o = 4 + hl; while (o < b.length) { const id = b.readDoubleLE(o), n = b.readUInt32LE(o + 8); got.set(id, b.subarray(o + 12, o + 12 + n)); o += 12 + n }
      if (hd.next == null) break; a = hd.next }
    assert.equal(hd0.n, T.length); assert.equal(hd0.b, T.reduce((s, t) => s + t.data.length, 0)); assert.ok(hd0.v, 'มีเลขรุ่น');
    assert.equal(req, Math.ceil(T.length / 40) + (T.length % 40 ? 0 : 1), 'ครั้งละ 40 ไทล์ (n เกินถูกตัด)'); assert.equal(got.size, T.length);
    for (const [id, d] of all) assert.deepEqual(got.get(id), Buffer.from(d), 'ไทล์ ' + id);
    assert.equal(kvGets, 0, 'ชุดไทล์ต้องไม่อ่าน KV');
    assert.equal((await call('/topo-pack?a=0')).s, 401, 'ไม่มีบัตร'); assert.equal((await call('/topo-pack?a=0&k=zz.yy.xx')).s, 401, 'บัตรปลอม') }
  delete env.TOPODB; assert.equal((await call(`/topo/${t.z}/${t.x}/${t.y}?k=${k}`)).s, 503, 'ไม่ผูก D1'); assert.equal((await (await call('/')).r.json()).topo, false);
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
