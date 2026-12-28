// SQ (24 ธ.ค. 69) ติดตามตำแหน่งทีม: worker/layers.mjs /team กับ KV จำลอง + D1 จำลองด้วย node:sqlite (SQL จริง) — ไม่ต่อเน็ต
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), { pathToFileURL } = require('url'), { DatabaseSync } = require('node:sqlite');
class KV { constructor() { this.m = new Map() }
  async get(k, o) { const v = this.m.get(k); if (v == null) return null; return (o && (o.type || o)) === 'json' ? JSON.parse(v) : v }
  async put(k, v) { this.m.set(k, String(v)) } async delete(k) { this.m.delete(k) }
  async list({ prefix = '' } = {}) { return { keys: [...this.m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true } } }
class D1 { constructor() { this.db = new DatabaseSync(':memory:') }
  prepare(sql) { const self = this, st = { sql, args: [], bind(...a) { return { ...st, args: a } }, async run() { return self.ex(this.sql, this.args) }, async all() { return self.ex(this.sql, this.args) } }; return st }
  ex(sql, args) { const p = this.db.prepare(sql); if (/^\s*select/i.test(sql)) return { results: p.all(...args).map(r => ({ ...r })) }; p.run(...args); return { results: [] } }
  async batch(L) { return L.map(s => this.ex(s.sql, s.args)) } }
let W, env, T = {};
const api = async (p, { m = 'GET', tok, body, e = env } = {}) => { const h = {}; if (tok) h.authorization = 'Bearer ' + tok;
  const r = await W.fetch(new Request('https://x.test' + p, { method: m, headers: h, body: body == null ? undefined : JSON.stringify(body) }), e); return { s: r.status, j: await r.json().catch(() => null) } };
const post = (p, tok, body = {}) => api(p, { m: 'POST', tok, body });
test.before(async () => {
  W = (await import(pathToFileURL(path.join(__dirname, '..', 'worker', 'layers.mjs')).href)).default;
  env = { LAYERS: new KV(), ADMIN_PASS: 'admin-secret-pass', DB: new D1() };
  T.admin = (await post('/login', null, { u: 'admin', p: 'admin-secret-pass' })).j.token;
  for (const u of ['aaa', 'bbb', 'ccc']) { const r = await api('/users', { m: 'POST', tok: T.admin, body: { u, d: 'ชื่อ ' + u, p: 'password-' + u } }); assert.equal(r.s, 200, JSON.stringify(r.j)); T[u] = (await post('/login', null, { u, p: 'password-' + u })).j.token }
});
const mk = async (o = {}) => (await post('/team', T.aaa, { n: 'ภารกิจ', h: 8, tn: 'ทีม 1', ...o })).j.m;

test('ต้องล็อกอิน · ไม่มี D1 = 503 · ชื่อว่าง = 400 · รหัส 6 ตัว · อายุ ≤ 24 ชม.', async () => {
  for (const [p, m] of [['/team', 'GET'], ['/team', 'POST'], ['/team/join', 'POST'], ['/team/x', 'GET']]) assert.equal((await api(p, { m, body: m === 'POST' ? {} : null })).s, 401, p);
  assert.equal((await api('/team', { tok: T.aaa, e: { ...env, DB: undefined } })).s, 503);
  assert.equal((await post('/team', T.aaa, { n: '  ' })).s, 400);
  const m = await mk({ h: 999 }); assert.match(m.c, /^[A-HJ-NP-Z2-9]{6}$/); assert.ok(m.x - m.t0 <= 24 * 36e5); assert.equal(m.own, true); await post('/team/' + m.id + '/end', T.aaa);
});

test('เห็นเฉพาะคนที่เข้าด้วยรหัส (ผู้ดูแลก็ไม่เห็น) · ไม่ส่งชื่อผู้ใช้ออก · ส่งซ้ำไม่ซ้ำแถว · cursor ส่งเฉพาะของใหม่', async () => {
  const m = await mk({ la: 14.4, lo: 101.4 }), t = Date.now(), P = [[t - 6e4, 14.41, 101.41, 8, 0, ''], [t, 14.42, 101.42, 9, 1, 'ถึงจุดไฟ']];
  for (const k of ['bbb', 'admin']) assert.deepEqual((await api('/team/' + m.id, { tok: T[k] })).j, { gone: true }, k);
  assert.equal((await post('/team/' + m.id, T.bbb, { p: P, sh: 1 })).j.gone, true, 'คนนอกส่งไม่ได้');
  let r = (await post('/team/' + m.id, T.aaa, { p: P, sh: 1 })).j; assert.equal(r.p.length, 2); assert.equal(r.p[1][6], 'ถึงจุดไฟ'); const s = r.s;
  r = (await post('/team/' + m.id, T.aaa, { p: P, sh: 1, s })).j; assert.equal(r.p.length, 0, 'ซ้ำ = ไม่เพิ่ม'); assert.equal(r.s, s);
  assert.equal((await post('/team/join', T.bbb, { c: m.c.slice(0, 3).toLowerCase() + '-' + m.c.slice(3), tn: 'ทีม 2' })).j.m.id, m.id, 'รหัสพิมพ์เล็ก/มีขีดได้');
  const g = await api('/team/' + m.id + '', { tok: T.bbb }); assert.equal(g.j.p.length, 2); assert.equal(g.j.mem.length, 2); assert.equal(g.j.m.own, false);
  assert.ok(!/"(u)":|"aaa"|"bbb"/.test(JSON.stringify(g.j)), 'ไม่มีชื่อผู้ใช้เข้าระบบ');
  r = (await post('/team/' + m.id, T.bbb, { p: [[t + 1000, 14.5, 101.5, 5, 0, 'x']], s: g.j.s })).j; assert.equal(r.p.length, 1); assert.equal(r.p[0][6], '', 'ข้อความเฉพาะเช็กอิน'); assert.equal(r.mem.find(x => x.h === r.me).sh, 0);
  const o = (await post('/team/' + m.id, T.aaa, { s, sh: 0 })).j; assert.equal(o.p.length, 1, 'ได้เฉพาะจุดใหม่ของทีม 2'); assert.equal(o.mem[0].sh, 0);
  assert.equal((await post('/team/' + m.id + '/end', T.bbb)).s, 403); assert.equal((await post('/team/' + m.id + '/leave', T.aaa)).s, 400);
  assert.equal((await post('/team/' + m.id + '/leave', T.bbb)).j.ok, true); assert.equal((await api('/team/' + m.id, { tok: T.aaa })).j.p.length, 2, 'ถอนตัว = ลบตำแหน่งของตัวเอง');
  await post('/team/' + m.id + '/end', T.aaa); assert.equal((await api('/team/' + m.id, { tok: T.aaa })).j.gone, true);
  assert.equal(env.DB.db.prepare('SELECT COUNT(*) AS n FROM sqt').get().n, 0, 'จบ = ลบตำแหน่งหมด');
});

test('จุดผิดรูป/นอกประเทศ/เวลาเพี้ยน = ทิ้ง · ภารกิจสองอันไม่ปนกัน', async () => {
  const a = await mk(), b = await mk(), t = Date.now();
  const r = (await post('/team/' + a.id, T.aaa, { p: [null, [t], [t, 'x', 101], [t, 50, 101], [t - 864e5, 14, 101], [t + 9e5, 14, 101], [t, null, null], [t, 14, 101, null, 7, "'; DROP TABLE sqt"]] })).j;
  assert.equal(r.p.length, 1); assert.equal(r.p[0][5], 0);
  await post('/team/' + b.id, T.aaa, { p: [[t, 15, 102, 1, 0]] }); assert.equal((await post('/team/' + a.id, T.aaa, { s: r.s })).j.p.length, 0);
  assert.equal((await api('/team', { tok: T.aaa })).j.list.length, 2); await post('/team/' + a.id + '/end', T.aaa); await post('/team/' + b.id + '/end', T.aaa);
});

test('หมดอายุ: เข้าไม่ได้ทันที · GET /flags ลบข้อมูลจริง', async () => {
  const m = await mk(); await post('/team/' + m.id, T.aaa, { p: [[Date.now(), 14, 101, 1, 0]] }); env.DB.db.prepare('UPDATE sqm SET x = 1').run();
  assert.equal((await api('/team/' + m.id, { tok: T.aaa })).j.gone, true); assert.equal((await post('/team/join', T.ccc, { c: m.c })).s, 404);
  assert.equal((await api('/flags')).s, 200); for (const k of ['sqm', 'sqp', 'sqt']) assert.equal(env.DB.db.prepare('SELECT COUNT(*) AS n FROM ' + k).get().n, 0, k);
});

test('เดารหัสผิดเกิน 20 ครั้ง/วัน = 429 · สร้างพร้อมกัน ≤ 5', async () => {
  let r; for (let i = 0; i < 25; i++) r = await post('/team/join', T.ccc, { c: 'ZZZZZZ' }); assert.equal(r.s, 429);
  const L = []; for (let i = 0; i < 5; i++) L.push(await mk()); assert.equal((await post('/team', T.aaa, { n: 'x' })).s, 400); for (const m of L) await post('/team/' + m.id + '/end', T.aaa);
});

test('ลบบัญชี: ภารกิจที่สร้างหายทั้งหมด · ตำแหน่งในภารกิจคนอื่นหาย', async () => {
  const m = await mk(), q = (await post('/team', T.bbb, { n: 'ของ bbb' })).j.m; await post('/team/join', T.bbb, { c: m.c }); await post('/team/' + m.id, T.bbb, { p: [[Date.now(), 14, 101, 1, 0]] });
  assert.equal((await post('/account/delete', T.bbb, { p: 'password-bbb' })).s, 200);
  const r = (await api('/team/' + m.id, { tok: T.aaa })).j; assert.equal(r.p.length, 0); assert.equal(r.mem.length, 1); assert.equal(env.DB.db.prepare('SELECT COUNT(*) AS n FROM sqm WHERE id = ?').get(q.id).n, 0);
});

test('ภาพ/จุดในภารกิจ: เห็นเฉพาะคนในภารกิจ · ส่งซ้ำไม่ซ้ำ · ถอนตัว/จบ = ลบ', async () => {
  const m = await mk(), P = '/9j/' + 'A'.repeat(40), B = { k: 'abcdefgh1', t: Date.now(), la: 14.4, lo: 101.4, ac: 7, p: P, x: 'แนวไฟ' }; env.DB.db.exec('DELETE FROM sqf'); await post('/team/join', T.ccc, { c: m.c, tn: 'ทีม 3' });
  const pic = (t, b) => post('/team/' + m.id + '/pic', t, b); assert.equal((await pic(T.ccc, B)).j.ok, true); assert.equal((await pic(T.ccc, B)).j.ok, true); assert.equal((await pic(T.aaa, { ...B, k: 'abcdefgh2', p: '', ac: null, x: 'จุดนัดพบ' })).j.ok, true);
  assert.equal((await pic(T.aaa, { k: 'abcdefgh3', x: 'ไม่มีจุด' })).s, 400); assert.equal((await pic(T.admin, B)).j.gone, true);
  const r = (await api('/team/' + m.id, { tok: T.aaa })).j; assert.equal(r.i.length, 2); assert.deepEqual(r.i[0].slice(3), [14.4, 101.4, 7, 'แนวไฟ', 1]); assert.equal(r.i[1][7], 0); assert.ok(!JSON.stringify(r.i).includes(P));
  assert.equal((await api('/team/' + m.id + '/pic/' + r.i[0][0], { tok: T.aaa })).j.b, P); assert.equal((await api('/team/' + m.id + '/pic/' + r.i[0][0], { tok: T.admin })).j.gone, true);
  await post('/team/' + m.id + '/leave', T.ccc); assert.equal((await api('/team/' + m.id, { tok: T.aaa })).j.i.length, 1); await post('/team/' + m.id + '/end', T.aaa); assert.equal(env.DB.db.prepare('SELECT COUNT(*) AS n FROM sqi').get().n, 0);
});

// ---- หน้าเว็บ: ส่วนคำนวณ /*SQD-PURE*/ ----
const { HTML, grab, load } = require('./helpers.cjs');
const Q = load(grab(/\/\*SQD-PURE-BEGIN\*\/([\s\S]*?)\/\*SQD-PURE-END\*\//), ['sqdTake', 'sqdThin', 'sqdAgo', 'sqdSt']);
test('sqdTake: จุดแรก · ≥55 วิ + ≥10 ม. · อยู่กับที่ส่งทุก 5 นาที · GPS แย่ไม่เก็บ', () => {
  assert.ok(Q.sqdTake(0, 1e12, 0, 8)); assert.ok(!Q.sqdTake(1e12, 1e12 + 5e4, 99, 8)); assert.ok(Q.sqdTake(1e12, 1e12 + 6e4, 12, 8)); assert.ok(!Q.sqdTake(1e12, 1e12 + 6e4, 3, 8)); assert.ok(Q.sqdTake(1e12, 1e12 + 3e5, 0, 8)); assert.ok(!Q.sqdTake(0, 1, 0, 101)); });
test('sqdThin: คิวเกิน = ลดจุดสด เก็บเช็กอินครบ · sqdAgo · sqdSt', () => {
  const q = Array.from({ length: 1000 }, (_, i) => [i, 0, 0, 0, i % 100 === 0 ? 1 : 0, '']), r = Q.sqdThin(q, 300); assert.ok(r.length <= 300); assert.equal(r.filter(p => p[4]).length, 10); assert.ok(Q.sqdThin(q.map(p => [p[0], 0, 0, 0, 1, '']), 300).length === 300);
  assert.equal(Q.sqdAgo(3e4), 'เมื่อสักครู่'); assert.equal(Q.sqdAgo(23 * 6e4), '23 นาทีก่อน'); assert.equal(Q.sqdAgo(125 * 6e4), '2 ชม. 5 นาทีก่อน');
  assert.equal(Q.sqdSt({ sh: 1, t: 0 }, 1e5)[0], 'ok'); assert.equal(Q.sqdSt({ sh: 1, t: 0 }, 4e5)[0], 'st'); assert.equal(Q.sqdSt({ sh: 0, t: 0 }, 4e5)[0], 'no'); });
test('โครงสร้าง SQD: watchPosition ตัวเดียว · ส่งผ่าน ulApi เท่านั้น · ถามยืนยันก่อนแชร์/ลบ', () => {
  assert.equal((HTML.match(/watchPosition\(/g) || []).length, 1); const b = grab(/<script type="text\/x-lazy" id="lz-sqd">([\s\S]*?)<\/script>/); assert.ok(!/\bfetchT?\(|sendBeacon/.test(b)); assert.equal((b.match(/confirm\(/g) || []).length, 4, 'สองจุดใหม่ = เข้าจากห้องเหตุการณ์ (สลับภารกิจ + ยืนยันก่อนแชร์)'); });
