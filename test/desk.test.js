// QC (25 ธ.ค. 69) แชทหน้างาน–ศูนย์: worker/layers.mjs /desk กับ KV จำลอง + D1 จำลองด้วย node:sqlite (SQL จริง) — ไม่ต่อเน็ต
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), { pathToFileURL } = require('url'), { DatabaseSync } = require('node:sqlite');
class KV { constructor() { this.m = new Map() }
  async get(k, o) { const v = this.m.get(k); if (v == null) return null; return (o && (o.type || o)) === 'json' ? JSON.parse(v) : v }
  async put(k, v) { this.m.set(k, String(v)) } async delete(k) { this.m.delete(k) }
  async list({ prefix = '' } = {}) { return { keys: [...this.m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true } } }
class D1 { constructor() { this.db = new DatabaseSync(':memory:') }
  prepare(sql) { const self = this, st = { sql, args: [], bind(...a) { return { ...st, args: a } }, async run() { return self.ex(this.sql, this.args) }, async all() { return self.ex(this.sql, this.args) } }; return st }
  ex(sql, args) { const p = this.db.prepare(sql); if (/^\s*select|\breturning\b/i.test(sql)) return { results: p.all(...args).map(r => ({ ...r })) }; p.run(...args); return { results: [] } }
  async batch(L) { return L.map(s => this.ex(s.sql, s.args)) } }
let W, env, T = {};
const api = async (p, { m = 'GET', tok, body, e = env } = {}) => { const h = {}; if (tok) h.authorization = 'Bearer ' + tok;
  const r = await W.fetch(new Request('https://x.test' + p, { method: m, headers: h, body: body == null ? undefined : JSON.stringify(body) }), e); return { s: r.status, j: await r.json().catch(() => null) } };
const post = (p, tok, body = {}) => api(p, { m: 'POST', tok, body });
test.before(async () => {
  W = (await import(pathToFileURL(path.join(__dirname, '..', 'worker', 'layers.mjs')).href)).default;
  env = { LAYERS: new KV(), ADMIN_PASS: 'admin-secret-pass', DB: new D1() };
  T.admin = (await post('/login', null, { u: 'admin', p: 'admin-secret-pass' })).j.token;
  for (const [u, o] of [['fa'], ['fb'], ['ca', { dk: true }], ['cb', { dk: true }], ['adm', { a: true }]]) { const n = u + 'x'; const r = await api('/users', { m: 'POST', tok: T.admin, body: { u: n, d: 'ชื่อ ' + u, p: 'password-' + u, ...o } }); assert.equal(r.s, 200, JSON.stringify(r.j)); T[u] = (await post('/login', null, { u: n, p: 'password-' + u })).j.token }
});
let kn = 0; const q = (x, o = {}) => ({ k: 'key' + String(++kn).padStart(8, '0'), t: Date.now(), x, ...o });
const wipe = () => { for (const t of ['qct', 'qcm', 'qcp', 'qcd', 'qcg', 'qck', 'qcx', 'qcy', 'qcj', 'qcja', 'qcv', 'qcz', 'qcs', 'qca', 'qcb', 'qcbl']) try { env.DB.db.exec('DELETE FROM ' + t) } catch { } };
const cnt = t => env.DB.db.prepare('SELECT COUNT(*) AS n FROM ' + t).get().n;

test('สิทธิ์: ไม่ล็อกอิน 401 · ไม่มี D1 503 · ฝั่งศูนย์เฉพาะคนที่ติ๊ก dk (ผู้ดูแลทั่วไปไม่เห็น ผู้ดูแลหลักเห็น) · /me บอก dk+qc', async () => {
  for (const p of ['/desk/me', '/desk/c', '/desk/x', '/desk/p/1']) assert.equal((await api(p)).s, 401, p);
  assert.equal((await api('/desk/me', { tok: T.fa, e: { ...env, DB: undefined } })).s, 503);
  for (const p of ['/desk/c', '/desk/x']) { assert.equal((await api(p, { tok: T.fa })).s, 403, p); assert.equal((await api(p, { tok: T.adm })).s, 403, p); assert.equal((await api(p, { tok: T.ca })).s, 200, p); assert.equal((await api(p, { tok: T.admin })).s, 200, p) }
  const me = async k => (await api('/me', { tok: T[k] })).j.user; assert.equal((await me('fa')).dk, false); assert.equal((await me('ca')).dk, true); assert.equal((await me('ca')).qc, 1); assert.equal((await api('/me', { tok: T.fa, e: { ...env, DB: undefined } })).j.user.qc, 0);
  assert.equal((await api('/users/fbx', { m: 'PUT', tok: T.admin, body: { dk: true } })).j.user.dk, true); assert.equal((await api('/desk/c', { tok: T.fb })).s, 200); await api('/users/fbx', { m: 'PUT', tok: T.admin, body: { dk: false } }); assert.equal((await api('/desk/c', { tok: T.fb })).s, 403);
  { const j = (await api('/')).j; assert.equal(j.desk, 13); assert.equal(j.push, 0); }
});

test('ไปกลับครบ: แจ้ง → ศูนย์เห็น → ตอบ (รับเรื่องเอง) → อ่านแล้ว → ปิด → แจ้งใหม่ = เรื่องใหม่', async () => {
  wipe(); let f = (await api('/desk/me', { tok: T.fa })).j; assert.equal(f.c, null); assert.equal(cnt('qct'), 0, 'แค่เปิดดูไม่สร้างเรื่อง');
  f = (await post('/desk/me', T.fa, { tn: 'ทีม 1', q: [q('ถึงจุดแล้ว', { la: 14.4, lo: 101.4, ac: 8 })] })).j; assert.equal(f.c.st, 0); assert.equal(f.m.length, 1); const id = f.c.id;
  let c = (await post('/desk/c', T.ca, { c: id })).j; assert.equal(c.L.length, 1); assert.equal(c.L[0].tn, 'ทีม 1'); assert.equal(c.L[0].la, 14.4); assert.equal(c.L[0].lx, 'ถึงจุดแล้ว'); assert.ok(c.L[0].ln > c.L[0].rc, 'ยังไม่อ่าน'); assert.equal(c.L[0].st, 0, 'เปิดดูอย่างเดียว = ยังไม่รับเรื่อง');
  c = (await post('/desk/c', T.ca, { c: id, ci: id, s: c.s, rd: c.s, q: [q('รับทราบ')] })).j; assert.deepEqual(c.m.map(x => [x[1], x[4]]), [[2, 'take'], [1, 'รับทราบ']]); assert.equal(c.L[0].st, 1); assert.equal(c.L[0].bd, 'ชื่อ ca'); assert.equal(c.L[0].rc, c.L[0].ln);
  await post('/desk/c', T.cb, { c: id, act: 'take' }); assert.equal((await api('/desk/c', { tok: T.cb })).j.L[0].bd, 'ชื่อ ca', 'คนที่สองกดรับ = ไม่แย่งเรื่อง');
  f = (await post('/desk/me', T.fa, { ci: id, s: f.s, rd: 0 })).j; assert.equal(f.m.length, 2, 'cursor ส่งเฉพาะของใหม่'); assert.equal(f.c.by, 'ชื่อ ca'); assert.ok(f.c.rc >= 1);
  await post('/desk/me', T.fa, { ci: id, s: f.s, rd: f.s }); assert.equal((await api('/desk/c', { tok: T.ca })).j.L[0].rf, f.s);
  await post('/desk/c', T.ca, { c: id, act: 'done' }); c = (await post('/desk/c', T.ca, { c: id, ci: id, s: 0, q: [q('สายไป')] })).j; assert.equal(c.L[0].st, 2); assert.ok(!c.m.some(x => x[4] === 'สายไป'), 'ปิดแล้วส่งเพิ่มไม่ได้');
  f = (await api('/desk/me', { tok: T.fa })).j; assert.equal(f.c.st, 2, 'ผู้แจ้งยังเห็นเรื่องที่ปิด');
  f = (await post('/desk/me', T.fa, { q: [q('ไฟลุกอีก')], ci: id, s: f.s })).j; assert.notEqual(f.c.id, id); assert.equal(f.m.length, 1, 'เรื่องใหม่ = ส่งตั้งแต่ต้น'); assert.equal(cnt('qct'), 2);
});

test('ส่งซ้ำ (คำตอบหาย) ไม่ซ้ำข้อความ ไม่เปิดเรื่องใหม่ แม้ศูนย์ปิดไปแล้ว · ส่งพร้อมกันสองเครื่อง = เรื่องเดียว', async () => {
  wipe(); const a = q('ก'); const f = (await post('/desk/me', T.fa, { q: [a] })).j; await post('/desk/me', T.fa, { q: [a] }); assert.equal(cnt('qcm'), 1);
  await post('/desk/c', T.ca, { c: f.c.id, act: 'done' }); await post('/desk/me', T.fa, { q: [a] }); assert.equal(cnt('qct'), 1);
  await Promise.all([post('/desk/me', T.fa, { q: [q('x')] }), post('/desk/me', T.fa, { q: [q('y')] })]); assert.equal(env.DB.db.prepare('SELECT COUNT(*) AS n FROM qct WHERE st < 2').get().n, 1); assert.equal(cnt('qcm'), 4);
});

test('หน้างานลบแชทที่ปิดแล้ว: เรื่องที่ยังเปิดลบไม่ได้ · หายเฉพาะฝั่งตัวเอง ศูนย์/ส่งออกอยู่ครบ · เรื่องเก่ากว่าไม่โผล่แทน · แจ้งใหม่ได้ · 90 วันล้างรายการ', async () => {
  wipe(); const mk = async (k, x) => (await post('/desk/me', T[k], { q: [q(x)] })).j.c.id, done = c => post('/desk/c', T.ca, { c, act: 'done' });
  const a = await mk('fa', 'หนึ่ง'); let f = (await post('/desk/me', T.fa, { del: 1 })).j; assert.equal(f.dl, 1); assert.equal(f.c.id, a, 'ยังไม่ปิด = ลบไม่ได้'); assert.equal(cnt('qcx'), 0);
  await done(a); const b = await mk('fa', 'สอง'); await done(b); const o = await mk('fb', 'คนอื่น'); await done(o); assert.equal((await api('/desk/me', { tok: T.fa })).j.c.id, b);
  const k0 = (await api('/desk/w?f=1', { tok: T.fa })).j.k; f = (await post('/desk/me', T.fa, { ci: b, s: 1, del: 1 })).j; assert.equal(f.c, null); assert.deepEqual(f.m, []); assert.equal(f.s, 0); assert.equal((await api('/desk/me', { tok: T.fa })).j.c, null, 'เครื่องอื่นของบัญชีเดียวกันก็หาย');
  assert.notEqual((await api('/desk/w?f=1&k=' + k0, { tok: T.fa })).j.k, k0); assert.equal((await api('/desk/me', { tok: T.fb })).j.c.id, o, 'ของคนอื่นไม่ถูกลบ');
  assert.equal((await api('/desk/c', { tok: T.ca })).j.L.length, 3); assert.ok((await api('/desk/c?c=' + b, { tok: T.ca })).j.m.some(m => m[4] === 'สอง')); assert.equal((await api('/desk/x', { tok: T.ca })).j.m.filter(m => m.f === 0).length, 3);
  const n = await mk('fa', 'สาม'); assert.ok(![a, b].includes(n)); await done(n); assert.equal((await api('/desk/me', { tok: T.fa })).j.c.id, n);
  env.DB.db.prepare('UPDATE qct SET tu = 1 WHERE id = ?').run(a); await api('/flags'); assert.equal(cnt('qcx'), 1);
});

test('ศูนย์ลบแชทที่ปิดแล้ว: ยังเปิดอยู่ลบไม่ได้ · หายจากเจ้าหน้าที่ทุกคน (รวมดู 90 วัน) · หน้างาน/ส่งออกอยู่ครบ · ห้องไปทั้งห้อง · หน้างานสั่งลบไม่ได้', async () => {
  wipe(); const mk = async (k, x) => (await post('/desk/me', T[k], { q: [q(x)] })).j.c.id, act = (c, a, o = {}) => post('/desk/c', T.ca, { c, act: a, ...o }), ids = async (h = 0) => (await api('/desk/c?h=' + h, { tok: T.cb })).j.L.map(x => x.id);
  const a = await mk('fa', 'หนึ่ง'), o = await mk('fb', 'สอง'); assert.equal((await act(a, 'del')).s, 409); assert.equal(cnt('qcy'), 0); await act(a, 'done');
  assert.equal((await post('/desk/c', T.fa, { c: a, act: 'del' })).s, 403); const r = await act(a, 'del'); assert.equal(r.s, 200); assert.equal(r.j.dl, 1); assert.deepEqual(r.j.L.map(x => x.id), [o]);
  assert.deepEqual(await ids(1), [o]); assert.equal((await api('/desk/me', { tok: T.fa })).j.c.id, a, 'หน้างานยังเห็น'); assert.equal((await api('/desk/x', { tok: T.ca })).j.m.filter(m => m.f === 0).length, 2, 'CSV ครบ');
  const b = await mk('fa', 'สาม'); assert.ok((await ids()).includes(b), 'เรื่องใหม่ของคนเดิมยังขึ้น'); const g = (await post('/desk/c', T.ca, { act: 'room', n: 'ไฟ 1', m: [b, o] })).j.nr; assert.equal((await act(g, 'del')).s, 409); await act(g, 'done');
  await act(b, 'del'); assert.equal((await ids()).length, 3, 'สมาชิกของห้องลบเดี่ยวไม่ได้'); await act(g, 'del'); assert.deepEqual(await ids(1), [], 'สมาชิกไม่โผล่เป็นเรื่องเดี่ยว'); await act('ไม่มีจริง', 'del'); assert.equal(cnt('qcy'), 4);
  env.DB.db.prepare('UPDATE qct SET tu = 1 WHERE id = ?').run(a); await api('/flags'); assert.equal(cnt('qcy'), 3);
});

test('คนอื่นไม่เห็นเรื่อง/ภาพของกัน · ไม่ส่งชื่อผู้ใช้เข้าระบบออก · ภาพต้องเป็น JPEG', async () => {
  wipe(); const f = (await post('/desk/me', T.fa, { q: [q('', { p: '/9j/AAAA' })] })).j, n = f.m[0][0]; assert.equal(f.m[0][8], 1);
  assert.equal((await api('/desk/me', { tok: T.fb })).j.c, null); assert.equal((await api('/desk/p/' + n, { tok: T.fb })).s, 404); assert.equal((await api('/desk/p/' + n, { tok: T.adm })).s, 404);
  assert.equal((await api('/desk/p/' + n, { tok: T.fa })).j.b, '/9j/AAAA'); assert.equal((await api('/desk/p/' + n, { tok: T.ca })).j.b, '/9j/AAAA');
  await post('/desk/c', T.ca, { c: f.c.id, du: 1, q: [q('ok')] }); for (const [p, k] of [['/desk/me', 'fa'], ['/desk/c?c=' + f.c.id, 'ca'], ['/desk/x', 'ca']]) assert.ok(!/"(fax|cax)"/.test(JSON.stringify((await api(p, { tok: T[k] })).j)), p);
  const c0 = cnt('qcm'); await post('/desk/me', T.fa, { q: [q('', { p: 'PHN2Zz4=' }), q('  '), { x: 'ไม่มี k' }, null] }); assert.equal(cnt('qcm'), c0, 'ไม่ใช่ภาพ/ว่าง/ผิดรูป = ทิ้ง');
  assert.equal((await post('/desk/me', T.fa, { q: [q('x'.repeat(4e5))] })).s, 413);
  const r = (await post('/desk/me', T.fa, { ci: f.c.id, s: 0, q: [q("'; DROP TABLE qct", { la: 50, lo: 101, t: 5 })] })).j, z = r.m.at(-1); assert.equal(z[5], null, 'พิกัดนอกประเทศ = ไม่ใช้'); assert.ok(Math.abs(z[3] - Date.now()) < 1e4, 'เวลาเพี้ยน = ใช้เวลาเซิร์ฟเวอร์');
});

test('คนเฝ้า: เปิด = หน้างานเห็นจำนวน · เงียบเกิน 3 นาที/ปิดสวิตช์ = ไม่มีคนเฝ้า', async () => {
  wipe(); await post('/desk/c', T.ca, { du: 1 }); await post('/desk/c', T.cb, { du: 1 }); { const j = (await api('/desk/me', { tok: T.fa })).j; assert.equal(j.du, 2); assert.deepEqual(j.dn, ['ชื่อ ca', 'ชื่อ cb'], 'หน้างานเห็นชื่อคนเฝ้า') }
  await post('/desk/c', T.cb, { du: 0 }); assert.deepEqual((await api('/desk/c', { tok: T.ca })).j.du, ['ชื่อ ca']);
  env.DB.db.prepare('UPDATE qcd SET t = ?').run(Date.now() - 2e5); assert.equal((await api('/desk/me', { tok: T.fa })).j.du, 0);
});

test('90 วัน: GET /flags ลบเรื่อง ข้อความ ภาพ · เรื่องใหม่ยังอยู่ · ส่งถี่เกิน = 429', async () => {
  wipe(); const f = (await post('/desk/me', T.fa, { q: [q('', { p: '/9j/AAAA' })] })).j; await post('/desk/me', T.fb, { q: [q('ใหม่')] }); env.DB.db.prepare('UPDATE qct SET tu = ? WHERE id = ?').run(Date.now() - 91 * 864e5, f.c.id);
  assert.equal((await api('/flags')).s, 200); assert.deepEqual([cnt('qct'), cnt('qcm'), cnt('qcp')], [1, 1, 0]);
  let r; for (let i = 0; i < 14; i++) r = await post('/desk/me', T.fb, { q: Array.from({ length: 10 }, () => q('z')) }); assert.equal(r.s, 429);
});

test('ลบบัญชี: เรื่องที่แจ้งหายทั้งหมด · ข้อความที่ตอบในฐานะศูนย์คงไว้แต่ไม่มีชื่อ', async () => {
  wipe(); const a = (await post('/desk/me', T.fa, { q: [q('a', { p: '/9j/AAAA' })] })).j.c.id, b = (await post('/desk/me', T.fb, { q: [q('b')] })).j.c.id; for (const c of [a, b]) await post('/desk/c', T.cb, { c, du: 1, q: [q('ตอบ')] });
  assert.equal((await post('/account/delete', T.fa, { p: 'password-fa' })).s, 200); assert.deepEqual([cnt('qct'), cnt('qcm'), cnt('qcp')], [1, 3, 0]);
  assert.equal((await post('/account/delete', T.cb, { p: 'password-cb' })).s, 200); const j = JSON.stringify((await api('/desk/c?c=' + b, { tok: T.ca })).j); assert.ok(!/ชื่อ cb/.test(j)); assert.ok(/ตอบ/.test(j)); assert.equal(cnt('qcd'), 0);
});

test('ถามค้าง /desk/w: ไม่มีอะไรเปลี่ยน = ค้างไว้ · ข้อความ/รวมห้อง/รับทราบ/อ่านแล้ว = ตอบใน ~2 วิ · ไม่รั่วข้อมูล', async () => {
  wipe(); const g = (t, o) => api('/desk/w?' + new URLSearchParams(o), { tok: t }).then(r => r.j), at = async (p, f) => { const t = Date.now(); let done = 0; p.then(() => { done = 1 }); await new Promise(r => setTimeout(r, 300)); assert.equal(done, 0, 'ต้องค้างไว้'); await f(); const j = await p; assert.ok(Date.now() - t < 2500, 'ช้า ' + (Date.now() - t)); return j };
  assert.equal((await api('/desk/w')).s, 401); const mk = async u => { await api('/users', { m: 'POST', tok: T.admin, body: { u, d: 'คน ' + u, p: 'password-' + u } }); return (await post('/login', null, { u, p: 'password-' + u })).j.token }, A = await mk('wta'), B = await mk('wtb');
  const F = async t => (await g(t, { f: 1 })).k, D = async c => (await g(T.ca, { d: 1, c })).k; const d0 = await D(''); let a, b;
  await at(g(T.ca, { d: 1, c: '', k: d0 }), async () => { a = (await post('/desk/me', A, { w: 2, q: [q('ไฟ')] })).j.c.id }); b = (await post('/desk/me', B, { w: 2, q: [q('ไฟ 2')] })).j.c.id;
  await at(g(A, { f: 1, k: await F(A) }), () => post('/desk/c', T.ca, { w: 2, c: a, q: [q('ตอบ')] })); await at(g(A, { f: 1, k: await F(A) }), () => post('/desk/c', T.ca, { w: 2, c: a, rd: 9999 }));
  let r; await at(g(B, { f: 1, k: await F(B) }), async () => { r = (await post('/desk/c', T.ca, { w: 2, act: 'room', n: 'ห้อง', m: [a, b] })).j }); await at(g(A, { f: 1, k: await F(A) }), () => post('/desk/me', B, { w: 2, q: [q('ถึงห้อง', { g: r.nr })] }));
  const o = (await post('/desk/c', T.ca, { w: 2, c: r.nr, q: [q('ถอย', { a: 1 })] })).j.m.pop()[0]; await at(g(T.ca, { d: 1, c: r.nr, k: await D(r.nr) }), () => post('/desk/me', A, { w: 2, ak: o }));
  assert.deepEqual(Object.keys(await g(A, { f: 1, d: 1, c: b })), ['k']); assert.ok(!(await g(A, { f: 1, d: 1, c: b })).k.startsWith(b), 'หน้างานถามแทนศูนย์ไม่ได้');
});

// ---- PU แจ้งเตือนเข้าแอปแม้ปิดแอป (Google จำลอง ตรวจลายเซ็นด้วยกุญแจจริง) ----
const crypto = require('crypto'), KP = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const SA = { project_id: 'px', private_key_id: 'k' + Date.now(), client_email: 'sa@px.test', private_key: KP.privateKey.export({ type: 'pkcs8', format: 'pem' }) };
const TK = k => 'token-' + k + ':' + 'A'.repeat(40);
async function gg(f, { bad = {}, oauth = 200, at = () => 'AT' } = {}) { /* รัน f โดยดัก fetch ของ Worker → [{tok, data}] */
  const o = globalThis.fetch, L = []; L.oauth = 0; globalThis.fetch = async (u, q) => { u = String(u); const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
    if (u === 'https://oauth2.googleapis.com/token') { L.oauth++; const a = new URLSearchParams(q.body).get('assertion').split('.'); assert.ok(crypto.verify('RSA-SHA256', Buffer.from(a[0] + '.' + a[1]), KP.publicKey, Buffer.from(a[2], 'base64url')), 'ลายเซ็น JWT'); const c = JSON.parse(Buffer.from(a[1], 'base64url')); assert.equal(c.iss, SA.client_email); assert.match(c.scope, /firebase\.messaging$/); return oauth === 200 ? J({ access_token: at(L.oauth), expires_in: 3600 }) : J({ error: 'invalid_grant', error_description: 'Invalid JWT' }, oauth) }
    assert.equal(u, 'https://fcm.googleapis.com/v1/projects/px/messages:send'); const m = JSON.parse(q.body).message; assert.ok(!('topic' in m) && !('notification' in m)); assert.equal(m.android.priority, 'HIGH'); for (const v of Object.values(m.data)) assert.equal(typeof v, 'string');
    const e = bad[m.token]; if (typeof e === 'function') { const r = e(q.headers.authorization); if (r) return J({ error: { message: 'x' } }, r) } else if (e) return J({ error: { message: 'gone', details: [{ errorCode: 'UNREGISTERED' }] } }, e); L.push({ tok: m.token, d: m.data }); return J({ name: 'ok' }) };
  try { await f(L) } finally { globalThis.fetch = o } return L }
const eP = () => ({ ...env, FCM_SA: JSON.stringify(SA) }), pp = (p, tok, body) => api(p, { m: 'POST', tok, body, e: eP() }), who = L => L.map(x => x.tok.split(':')[0].slice(6)).sort().join();
const alive = async () => { for (const k of ['fa', 'fb', 'ca', 'cb']) if ((await api('/desk/me', { tok: T[k] })).s === 401) { const u = k + 'x', p = 'password-' + k; await api('/users', { m: 'POST', tok: T.admin, body: { u, d: 'ชื่อ ' + k, p, dk: k[0] === 'c' } }); T[k] = (await post('/login', null, { u, p })).j.token } }; /* เทสต์ก่อนหน้าลบบัญชีไป */
const reg = async (...K) => { for (const k of K) assert.equal((await pp('/desk/push', T[k.slice(0, 2)], { t: TK(k), on: 1 })).s, 200, k) };

test('แจ้งเตือนเข้าแอป: เปิด/ปิดรายเครื่อง · ส่งทดสอบจริงก่อนบันทึก · ไม่ตั้ง Secret = 503 · Secret ผิด/Google ปฏิเสธ = บอกเหตุ ไม่บันทึก', async () => {
  await alive(); wipe(); assert.equal((await api('/desk/push', { m: 'POST', body: { t: TK('fa'), on: 1 } })).s, 401);
  assert.equal((await post('/desk/push', T.fa, { t: TK('fa'), on: 1 })).s, 503); assert.equal((await api('/desk/me', { tok: T.fa })).j.pu, 0); assert.equal((await api('/desk/me', { tok: T.fa, e: eP() })).j.pu, 1); assert.equal((await api('/', { e: eP() })).j.push, 1);
  let r = await api('/desk/push', { m: 'POST', tok: T.fa, body: { t: TK('fa'), on: 1 }, e: { ...env, FCM_SA: 'AIza-ผิดไฟล์' } }); assert.equal(r.s, 503); assert.match(r.j.error, /service account/); assert.equal((await pp('/desk/push', T.fa, { t: 'สั้น', on: 1 })).s, 400);
  await gg(async () => { r = await pp('/desk/push', T.fa, { t: TK('fa'), on: 1, test: 1 }); assert.equal(r.s, 502); assert.match(r.j.error, /Invalid JWT/); assert.equal(cnt('qck'), 0) }, { oauth: 400 });
  await gg(async () => { r = await pp('/desk/push', T.fa, { t: TK('fa'), on: 1, test: 1 }); assert.equal(r.s, 502); assert.equal(cnt('qck'), 0) }, { bad: { [TK('fa')]: 404 } });
  const L = await gg(async () => { r = await api('/desk/push', { m: 'POST', tok: T.fa, body: { t: TK('fa'), on: 1, test: 1 }, e: { ...env, FCM_SA: Buffer.from(JSON.stringify(SA)).toString('base64') } }); assert.equal(r.s, 200, JSON.stringify(r.j)) }); assert.equal(L.length, 1); assert.equal(L[0].d.k, 'test'); assert.equal(L[0].d.c, 'chat');
  await reg('fa2', 'fa3', 'fa4'); assert.equal(cnt('qck'), 3, 'คนละ ≤3 เครื่อง'); await pp('/desk/push', T.fb, { t: TK('fa4'), on: 1 }); assert.equal(env.DB.db.prepare('SELECT u FROM qck WHERE t = ?').get(TK('fa4')).u, 'fbx', 'เครื่องเดียวกันเปลี่ยนคน = ย้ายไปบัญชีใหม่');
  await post('/desk/push', T.fb, { t: TK('fa4'), on: 0 }); assert.equal(env.DB.db.prepare('SELECT COUNT(*) AS n FROM qck WHERE t = ?').get(TK('fa4')).n, 0, 'ปิดได้แม้ไม่ได้ตั้ง Secret');
});
test('แจ้งเตือนเข้าแอป: ถึงเฉพาะคนที่เกี่ยวข้อง ไม่ถึงผู้ส่ง · มีข้อความ ไม่มีชื่อ พิกัด ภาพ · ส่งซ้ำ/ปิดเรื่องแล้ว = ไม่แจ้ง', async () => {
  await alive(); wipe(); await reg('fa', 'fb', 'ca', 'cb'); let f, x; const a = q('ไฟลามลับสุดยอด', { la: 14.4, lo: 101.4, ac: 5 }), all = [];
  const go = async (n, fn, o) => { const L = await gg(fn, o); assert.equal(who(L), n, fn.toString().slice(0, 140)); all.push(...L); return L };
  let L = await go('ca,cb', async () => { f = (await pp('/desk/me', T.fa, { w: 2, q: [a] })).j }); assert.equal(L[0].d.t, 'เรื่องใหม่จากหน้างาน'); assert.equal(L[0].d.b, 'ไฟลามลับสุดยอด'); assert.equal(L[0].d.u, 'https://takiang71.github.io/fire-map-dpky/?qc=' + f.c.id); assert.equal(L[0].d.g, 'qc-' + f.c.id);
  await go('', () => pp('/desk/me', T.fa, { w: 2, q: [a] })); /* ส่งซ้ำ */
  const r = q('รับทราบลับสุดยอด'); L = await go('fa', () => pp('/desk/c', T.ca, { w: 2, c: f.c.id, q: [r] })); assert.match(L[0].d.t, /ศูนย์สั่งการฯ ส่งข้อความ/); assert.equal(L[0].d.b, 'รับทราบลับสุดยอด'); assert.match(L[0].d.u, /\?qc=me$/); await go('', () => pp('/desk/c', T.ca, { w: 2, c: f.c.id, q: [r] }));
  L = await go('ca', () => pp('/desk/me', T.fa, { w: 2, q: [q('ก่อน'), q('🔥'.repeat(300))] })); /* มีคนรับแล้ว = คนนั้นคนเดียว · หลายข้อความ = ล่าสุด · ยาว = ตัดไม่ผ่ากลางอีโมจิ */ assert.equal(L[0].d.b, '🔥'.repeat(200) + '…');
  L = await go('ca', () => pp('/desk/me', T.fa, { w: 2, q: [q('', { p: '/9j/AAAA' })] })); assert.equal(L[0].d.b, 'ส่งภาพ');
  await pp('/desk/push', T.ca, { t: TK('ca'), on: 0 }); await go('cb', () => pp('/desk/me', T.fa, { w: 2, q: [q('ต่อ')] })); /* คนรับไม่มีเครื่องและไม่ได้เฝ้า = ทุกคนในศูนย์ */
  await pp('/desk/c', T.ca, { w: 2, du: 1 }); await go('', () => pp('/desk/me', T.fa, { w: 2, q: [q('ต่อ')] })); await pp('/desk/c', T.ca, { w: 2, du: 0 }); await reg('ca');
  const b = (await post('/desk/me', T.fb, { w: 2, q: [q('ไฟ 2')] })).j; L = await go('fa,fb', async () => { x = (await pp('/desk/c', T.ca, { w: 2, act: 'room', n: 'เขาลับสุดยอด', m: [f.c.id, b.c.id] })).j }); assert.match(L[0].d.t, /รวมคุณเข้าห้องเหตุการณ์/); assert.equal(L[0].d.b, 'แตะเพื่อเปิดอ่าน');
  L = await go('fa,fb', () => pp('/desk/c', T.ca, { w: 2, c: x.nr, q: [q('ถอย', { a: 1 }), q('ปกติ')] })); assert.match(L[0].d.t, /คำสั่งจากศูนย์/); assert.equal(L[0].d.b, 'ถอย'); await go('fb', () => pp('/desk/c', T.ca, { w: 2, c: x.nr, to: b.c.id, q: [q('เฉพาะ')] }));
  L = await go('ca,fb', () => pp('/desk/me', T.fa, { w: 2, q: [q('ถึงห้อง', { g: x.nr })] })); assert.equal(L.find(z => z.tok === TK('ca')).d.u.split('=')[1], x.nr); for (const z of L) assert.equal(z.d.b, 'ถึงห้อง'); await go('ca', () => pp('/desk/me', T.fa, { w: 2, q: [q('ถึงศูนย์')] }));
  await go('', () => pp('/desk/c', T.ca, { w: 2, c: x.nr, act: 'done' })); await go('', () => pp('/desk/c', T.ca, { w: 2, c: x.nr, q: [q('สาย')] }));
  const J = JSON.stringify(all.map(z => z.d)); assert.ok(!/เขาลับสุดยอด|ชื่อ |14\.4|101\.4|fax|cax|9j/.test(J), J); for (const z of all) assert.match(new URL(z.d.u).search, /^\?qc=[A-Za-z0-9]{1,40}$/, 'MainActivity รับลิงก์นี้');
});
test('แจ้งเตือนเข้าแอป: เครื่องที่ถอนแอป = ลบทิ้ง · token Google หมดอายุ = ขอใหม่ครั้งเดียว · ออกทุกอุปกรณ์/ถอดสิทธิ์ศูนย์ = ไม่ส่ง · Google ล่มไม่ทำให้ส่งแชทไม่ได้ · ลบบัญชี = ลบเครื่อง', async () => {
  await alive(); wipe(); await reg('fa', 'ca', 'cb'); let L = await gg(() => pp('/desk/me', T.fa, { q: [q('1')] }), { bad: { [TK('ca')]: 404 } }); assert.equal(who(L), 'cb'); assert.equal(env.DB.db.prepare('SELECT COUNT(*) AS n FROM qck WHERE u = ?').get('cax').n, 0);
  let n = 0; L = await gg(() => pp('/desk/me', T.fa, { q: [q('2')] }), { bad: { [TK('cb')]: () => n++ ? 0 : 401 } }); assert.equal(who(L), 'cb'); assert.equal(L.oauth, 1);
  const o = globalThis.fetch, lg = console.log; globalThis.fetch = async () => { throw new Error('เน็ตล่ม') }; console.log = () => { }; try { const r = await pp('/desk/me', T.fa, { q: [q('3')] }); assert.equal(r.s, 200); assert.equal(r.j.m.length, 3) } finally { globalThis.fetch = o; console.log = lg }
  await api('/users/cbx', { m: 'PUT', tok: T.admin, body: { dk: false } }); assert.equal(who(await gg(() => pp('/desk/me', T.fa, { q: [q('4')] }))), '', 'ไม่ใช่เจ้าหน้าที่ศูนย์แล้ว'); await api('/users/cbx', { m: 'PUT', tok: T.admin, body: { dk: true } });
  assert.equal(who(await gg(() => pp('/desk/me', T.fa, { q: [q('5')] }))), 'cb'); await post('/logout-all', T.cb); assert.equal(who(await gg(() => pp('/desk/me', T.fa, { q: [q('6')] }))), '', 'ออกจากระบบทุกอุปกรณ์'); T.cb = (await post('/login', null, { u: 'cbx', p: 'password-cb' })).j.token;
  await api('/users', { m: 'POST', tok: T.admin, body: { u: 'delp', d: 'ลบ', p: 'password-del' } }); const t = (await post('/login', null, { u: 'delp', p: 'password-del' })).j.token; await pp('/desk/push', t, { t: TK('zz'), on: 1 }); assert.equal((await post('/account/delete', t, { p: 'password-del' })).s, 200); assert.equal(env.DB.db.prepare('SELECT COUNT(*) AS n FROM qck WHERE u = ?').get('delp').n, 0);
});

// ---- หน้าเว็บ: ส่วนคำนวณ /*QCH-PURE*/ ----
const { HTML, grab, load } = require('./helpers.cjs');
const Q = load(grab(/\/\*QCH-PURE-BEGIN\*\/([\s\S]*?)\/\*QCH-PURE-END\*\//), ['qchHr', 'qchNote', 'qchBat', 'qchGap', 'qchCsv', 'qcSp', 'qchDn', 'qchGrp', 'qcDx', 'qcDws', 'qcDz', 'qcSmO', 'qcLs', 'qcU', 'qcHd', 'qcOwn', 'qcFw', 'qcQt', 'QCTY', 'qcT', 'qcFq', 'qcCq', 'qcTm', 'qcTw', 'qcRn', 'qcTf']);
const TH = s => Date.parse(s + ':00+07:00');
test('qchHr: จ.–ศ. 08:30–16:30 เวลาไทย (25 ธ.ค. 69 = ศุกร์)', () => { for (const [s, v] of [['2026-12-25T08:29', false], ['2026-12-25T08:30', true], ['2026-12-25T16:29', true], ['2026-12-25T16:30', false], ['2026-12-26T10:00', false], ['2026-12-27T10:00', false], ['2026-12-28T08:30', true]]) assert.equal(Q.qchHr(TH(s)), v, s) });
test('qchNote: มีคนเฝ้า = ไม่เตือน แม้นอกเวลา (เวร) · ไม่มีคน = เตือน · ไม่มีสัญญาณมาก่อน', () => {
  const d = TH('2026-12-25T10:00'), n = TH('2026-12-25T20:00'); assert.equal(Q.qchNote(1, 1, n), ''); assert.equal(Q.qchNote(1, null, n), ''); assert.match(Q.qchNote(1, 0, n), /นอกเวลาราชการ.*ส่งข้อความได้/); assert.match(Q.qchNote(1, 0, d), /ยังไม่มีคนเฝ้า/); assert.match(Q.qchNote(0, 2, d), /ศูนย์ยังไม่ได้รับ/) });
test('qchBat: เรียงลำดับ ภาพไปทีละภาพ ≤10 ข้อความ · qchCsv กันสูตร', () => {
  const t = n => Array.from({ length: n }, (_, i) => ({ k: i })), p = { k: 'p', p: 'x' }; assert.equal(Q.qchBat([]).length, 0); assert.equal(Q.qchBat(t(12)).length, 10); assert.equal(Q.qchBat([...t(3), p, ...t(2)]).length, 3); assert.deepEqual(Q.qchBat([p, ...t(3)]), [p]);
  assert.equal(Q.qchCsv('=1+1'), "'=1+1"); assert.equal(Q.qchCsv(-14.5), '-14.5'); assert.equal(Q.qchCsv('a"b,c'), '"a""b,c"'); assert.equal(Q.qchCsv(null), '') });
test('qchGap: แผงปิดและไม่มีเรื่องค้าง = ไม่ถามเซิร์ฟเวอร์เลย · 10 คนคุย 4 ชม. + ศูนย์ 3 คน 8 ชม. < 50,000 คำขอ/วัน', () => {
  assert.equal(Q.qchGap({}), Infinity); assert.equal(Q.qchGap({ hid: 1 }), Infinity); assert.equal(Q.qchGap({ hid: 1, wk: 1, dk: 1 }), 15e3); assert.equal(Q.qchGap({ hid: 1, wk: 1 }), 25e3); assert.ok(10 * 4 * 36e5 / Q.qchGap({ op: 1 }) + 3 * 8 * 36e5 / Q.qchGap({ op: 1, ch: 1, dk: 1 }) < 5e4) });
test('โครงสร้าง QC: ส่งผ่าน ulApi เท่านั้น · หน้าแรกมีแค่สตับ', () => { const b = grab(/<script type="text\/x-lazy" id="lz-qc">([\s\S]*?)<\/script>/); assert.ok(!/\bfetchT?\(|sendBeacon/.test(b)); new Function(b); assert.equal(HTML.split('fm-qch').length - 1, b.split('fm-qch').length - 1) });
test('ชื่อในแชท = ชื่อ · ตำแหน่ง · หน่วยงาน (25 ธ.ค. 69): ผู้ดูแลแก้ในบัญชี → ข้อความใหม่และหัวเรื่องเปลี่ยนตาม · บัญชีเดิมไม่มีข้อมูล = ชื่ออย่างเดียว', async () => {
  wipe(); let f = (await post('/desk/me', T.fb, { q: [q('แรก')] })).j; assert.equal(f.m[0][2], 'ชื่อ fb');
  const put = (u, body) => api('/users/' + u, { m: 'PUT', tok: T.admin, body }), u = (await api('/users', { tok: T.admin })).j.users, id = k => u.find(x => x.d === 'ชื่อ ' + k).u;
  let r = await put(id('fb'), { pos: ' พนักงานราชการ ', o: 'สถานีควบคุมไฟป่าทับลาน' }); assert.equal(r.j.user.pos, 'พนักงานราชการ'); assert.equal(r.j.user.o, 'สถานีควบคุมไฟป่าทับลาน'); await put(id('ca'), { o: 'สบอ.1' });
  f = (await post('/desk/me', T.fb, { ci: f.c.id, s: f.s, q: [q('สอง')] })).j; assert.equal(f.m[0][2], 'ชื่อ fb · พนักงานราชการ · สถานีควบคุมไฟป่าทับลาน');
  const c = (await post('/desk/c', T.ca, { c: f.c.id, q: [q('ตอบ')], du: 1 })).j; assert.equal(c.L[0].d, 'ชื่อ fb · พนักงานราชการ · สถานีควบคุมไฟป่าทับลาน'); assert.equal(c.L[0].bd, 'ชื่อ ca · สบอ.1'); assert.deepEqual(c.du, ['ชื่อ ca · สบอ.1']);
  r = await put(id('fb'), { d: 'ชื่อ fb' }); assert.equal(r.j.user.pos, 'พนักงานราชการ', 'ไม่ส่ง pos = ไม่เปลี่ยน'); await put(id('fb'), { pos: '', o: '' }); await put(id('ca'), { o: '' });
  f = (await post('/desk/me', T.fb, { ci: f.c.id, s: 0, q: [q('สาม')] })).j; assert.equal(f.m[f.m.length - 1][2], 'ชื่อ fb');
  assert.equal(Q.qchDn(1, ['ก ข · ราชการ · สบอ.1']), 'เจ้าหน้าที่ศูนย์: ก ข'); assert.equal(Q.qchDn(4, ['ก', 'ข', 'ค', 'ง']), 'เจ้าหน้าที่ศูนย์ 4 คน: ก, ข, ค, ง'); assert.equal(Q.qchDn(7, ['ก', 'ข']), 'เจ้าหน้าที่ศูนย์ 7 คน: ก, ข และอีก 5 คน'); assert.equal(Q.qchDn(1), 'มีเจ้าหน้าที่เฝ้าอยู่');
  assert.deepEqual(Q.qcSp('ก ข · ราชการ · สบอ.1'), ['ก ข', 'ราชการ · สบอ.1']); assert.deepEqual(Q.qcSp('ก ข'), ['ก ข', '']); assert.deepEqual(Q.qcSp(null), ['', '']) });

test('qchGrp: ภาพจุดเดียวกันของเรื่องเดียวกันรวมกอง · จุดที่เลือกเองแยกหมุด · ข้อความพิกัด GPS ธรรมดา/ภาพไม่มีพิกัด/ข้อความซ้ำ ไม่เพิ่มหมุด', () => {
  const M = [[1, 0, 'ก', 1, '', 14.4, 101.4, 8, 1, 'a'], [2, 0, 'ก', 2, '', 14.40001, 101.40001, 5, 1, 'a'], [2, 0, 'ก', 2, '', 14.40001, 101.40001, 5, 1, 'a'], [3, 0, 'ข', 3, '', 14.4, 101.4, 8, 1, 'b'], [4, 1, 'ศ', 4, 'จุดนัดพบ', 14.5, 101.5, null, 0, 'a'], [5, 0, 'ก', 5, 'ถึงแล้ว', 14.4, 101.4, 8, 0, 'a'], [6, 0, 'ก', 6, '', null, null, null, 1, 'a'], [7, 2, 'ศ', 7, 'take', null, null, null, 0, 'a']];
  const G = [...Q.qchGrp(M).values()].map(v => v.map(m => m[0])); assert.deepEqual(G, [[1, 2], [3], [4]]);
});

test('หมุด ph: ภาพ/จุดที่เลือกของเรื่องที่ยังไม่ปิดเท่านั้น · จุดที่เลือกไม่ย้ายหมุดของผู้แจ้ง · ศูนย์ส่งภาพและจุดได้ · ชื่อคนเฝ้าครบทุกคน', async () => {
  wipe(); const P = '/9j/' + 'A'.repeat(40);
  let f = (await post('/desk/me', T.fb, { q: [q('จุดไฟ', { la: 14.6, lo: 101.6 })] })).j; const id = f.c.id;
  let c = (await api('/desk/c', { tok: T.ca })).j; assert.equal(c.L[0].la, 14.6, 'ยังไม่มี GPS = ใช้จุดที่เลือก'); assert.equal(c.ph.length, 1); assert.equal(c.ph[0][9], id);
  await post('/desk/me', T.fb, { ci: id, q: [q('', { p: P, la: 14.4, lo: 101.4, ac: 8 })] }); await post('/desk/me', T.fb, { ci: id, q: [q('จุดไฟ 2', { la: 14.7, lo: 101.7 }), q('ไม่มีพิกัด')] });
  c = (await api('/desk/c', { tok: T.ca })).j; assert.equal(c.L[0].la, 14.4, 'หมุดผู้แจ้ง = GPS'); assert.deepEqual(c.ph.map(m => m[5]), [14.7, 14.4, 14.6]);
  c = (await post('/desk/c', T.ca, { c: id, q: [q('จุดนัดพบ', { la: 14.5, lo: 101.5 })] })).j; assert.equal(c.L[0].la, 14.4); assert.equal(c.ph[0][1], 1);
  c = (await post('/desk/c', T.ca, { c: id, q: [q('', { p: P })] })).j; f = (await api('/desk/me', { tok: T.fb })).j; const pic = f.m.find(m => m[1] === 1 && m[8]); assert.ok(pic); assert.equal((await api('/desk/p/' + pic[0], { tok: T.fb })).j.b, P);
  const now = Date.now(), M0 = env.LAYERS.m.get('meta'), M1 = JSON.parse(M0); for (let i = 0; i < 8; i++) M1.users['d' + i] = { d: 'เวร ' + i, dk: true, g: [], v: 'x' }; env.LAYERS.m.set('meta', JSON.stringify(M1)); for (let i = 0; i < 9; i++) env.DB.db.prepare('INSERT INTO qcd (u, d, t) VALUES (?, ?, ?)').run('d' + i, 'เวร ' + i, now); f = (await api('/desk/me', { tok: T.fb })).j; assert.equal(f.du, 8); assert.equal(f.dn.length, 8, 'บัญชีที่ไม่ใช่เจ้าหน้าที่ศูนย์แล้ว (d8) = ไม่นับ'); env.LAYERS.m.set('meta', M0);
  await post('/desk/c', T.ca, { c: id, act: 'done' }); assert.equal((await api('/desk/c', { tok: T.ca })).j.ph.length, 0);
  const pl = env.DB.db.prepare("EXPLAIN QUERY PLAN SELECT m.n FROM qct CROSS JOIN qcm m ON m.c = qct.id WHERE qct.st < 2 AND m.la IS NOT NULL ORDER BY m.n DESC LIMIT 40").all().map(r => r.detail).join(' | '); assert.match(pl, /SEARCH m USING INDEX qcm_c/); assert.match(pl, /qct_u/);
});

test('ห้องเหตุการณ์: รวม → ข้อความเดิมไม่หลุด → สั่งครั้งเดียวถึงทุกคน → รับทราบ → ส่งเฉพาะคน → แยก → ปิดพร้อมกัน', async () => {
  wipe(); const P = '/9j/' + 'B'.repeat(40), me = async (t, b) => (await post('/desk/me', t, { w: 2, ...b })).j, dk = async b => (await post('/desk/c', T.ca, { w: 2, ...b }));
  const mk = async u => { await api('/users', { m: 'POST', tok: T.admin, body: { u, d: 'คน ' + u, p: 'password-' + u } }); return (await post('/login', null, { u, p: 'password-' + u })).j.token }, A = await mk('rma'), B = await mk('rmb'), C = await mk('rmc');
  const a = (await me(A, { q: [q('ลับของ A', { la: 14.4, lo: 101.4, ac: 8 })] })).c.id, b = (await me(B, { q: [q('ลับของ B')] })).c.id, c = (await me(C, { q: [q('ลับของ C')] })).c.id;
  assert.equal((await dk({ act: 'room', n: ' ', m: [a, b] })).s, 400); assert.equal((await dk({ act: 'room', n: 'x', m: [a, a, 'zz'] })).s, 400, 'ต้อง 2 เรื่องจริง'); assert.equal((await post('/desk/c', A, { act: 'room', n: 'x', m: [a, b] })).s, 403);
  { const n0 = cnt('qct'), z = await dk({ act: 'room', n: 'x', m: [a, b, ...Array.from({ length: 39 }, (_, i) => 'z' + i)] }); assert.equal(z.s, 400, 'เลือก 41 คน = แจ้ง ไม่ตัดออกเงียบๆ'); assert.match(z.j.error, /ไม่เกิน 40 คน.*41/); assert.equal(cnt('qct'), n0, 'ไม่สร้างห้องค้าง') }
  let r = (await dk({ act: 'room', n: 'ไฟเขาแหลม', m: [a, b] })).j; const g = r.nr; assert.ok(g); const R = r.L.find(x => x.id === g); assert.equal(R.k, 1); assert.equal(R.st, 1); assert.deepEqual(r.L.filter(x => x.g === g).map(x => x.id).sort(), [a, b].sort()); assert.ok(r.L.filter(x => x.g === g).every(x => x.st === 1)); assert.ok(!/"u":|rma|#/.test(JSON.stringify(r.L).split('คน rma').join('')), 'ไม่ส่งชื่อผู้ใช้');
  assert.equal((await dk({ act: 'room', n: 'ซ้ำ', m: [a, c] })).s, 400, 'อยู่ห้องอื่นแล้ว'); assert.ok(r.L.find(x => x.id === a).o < r.L.find(x => x.id === b).o, 'ลำดับคน = ลำดับที่เลือก');
  let fa = await me(A), fb = await me(B); assert.equal(fa.c.g.n, 'ไฟเขาแหลม'); assert.equal(fa.c.g.m.length, 2); assert.ok(fa.m.some(m => m[4] === 'ลับของ A') && !fa.m.some(m => m[4] === 'ลับของ B'), 'ข้อความก่อนรวมเห็นเฉพาะเจ้าตัว'); assert.ok(fa.m.some(m => m[4] === 'room:ไฟเขาแหลม'));
  assert.ok(!(await dk({ c: g })).j.m.some(m => /ลับ/.test(m[4])), 'ห้องฝั่งศูนย์ไม่ปนข้อความเดิม'); assert.ok((await dk({ c: a })).j.m.some(m => m[4] === 'ลับของ A'), 'เปิดดูแชทเดิมได้');
  /* พิมพ์ไว้ก่อนรู้ว่าเข้าห้อง = ถึงศูนย์เท่านั้น · รู้แล้ว = ทั้งห้อง */
  fa = await me(A, { ci: fa.c.ci, s: fa.s, q: [q('ค้างจากก่อนรวม'), q('ถึงทุกคน', { g, p: P, la: 14.41, lo: 101.41, ac: 5 })] }); assert.equal(fa.m.length, 2); assert.equal(fa.m.find(m => m[4] === 'ค้างจากก่อนรวม')[10], a); assert.equal(fa.m.find(m => m[4] === 'ถึงทุกคน')[9], a);
  fb = await me(B, { ci: fb.c.ci, s: fb.s }); assert.deepEqual(fb.m.filter(m => m[1] === 0).map(m => m[4]), ['ถึงทุกคน']); const pn = fb.m.find(m => m[8])[0]; assert.equal((await api('/desk/p/' + pn, { tok: B })).j.b, P); assert.equal((await api('/desk/p/' + pn, { tok: C })).s, 404, 'คนนอกห้องไม่เห็นภาพ'); assert.equal(fb.c.g.m.find(x => x[0] === a)[2], 14.41);
  r = (await dk({ c: g })).j; assert.ok(r.m.some(m => m[4] === 'ค้างจากก่อนรวม' && m[10] === a)); const G = r.L.find(x => x.id === g); assert.ok(G.ln > G.rc);
  r = (await dk({ c: g, ci: g, s: r.s, rd: r.s, q: [q('ไปจุดรวมพล', { a: 1, la: 14.45, lo: 101.45 })] })).j; const o = r.m.find(m => m[1] === 3); assert.ok(o); assert.ok(r.L.find(x => x.id === g).ln <= r.L.find(x => x.id === g).rc, 'อ่านห้อง = อ่านข้อความส่วนตัวด้วย');
  fa = await me(A, { ci: fa.c.ci, s: fa.s, ak: o[0], rd: o[0] }); assert.ok((await me(B, { ak: 1e9 })).c.g.ak < 1e6, 'รับทราบล่วงหน้าไม่ได้'); env.DB.db.exec("UPDATE qcg SET ak = 0 WHERE u = 'rmb'"); assert.ok(fa.m.some(m => m[0] === o[0])); assert.equal(fa.c.g.ak, o[0]); r = (await dk()).j; assert.equal(r.L.find(x => x.id === a).ak, o[0]); assert.equal(r.L.find(x => x.id === b).ak, 0); assert.ok(r.L.find(x => x.id === a).ts > 0); assert.equal(r.L.find(x => x.id === a).rf, o[0]);
  { const old = (await api('/desk/me?ci=' + a + '&s=0', { tok: A })).j.m; assert.ok(old.every(m => m[1] < 2 || /^(take|done)$/.test(m[4])), 'หน้าเว็บรุ่นเก่าไม่ได้ข้อความที่แปลไม่ออก'); assert.equal(old.find(m => m[4] === 'ไปจุดรวมพล')[1], 1); const n = old[old.length - 1][0]; assert.equal((await api('/desk/me?ci=' + a + '&s=' + n, { tok: A })).j.m.length, 0, 'รุ่นเก่าไม่ได้ข้อความซ้ำ') }
  await dk({ c: g, to: b, q: [q('เฉพาะ B', { a: 1 })] }); assert.ok((await me(B)).m.some(m => m[4] === 'เฉพาะ B' && m[10] === b)); assert.ok(!(await me(A)).m.some(m => m[4] === 'เฉพาะ B')); assert.equal((await dk({ c: g, to: c, q: [q('x')] })).s, 409);
  /* เพิ่มทีหลัง = เห็นคำสั่งเดิม · แยกออก = ไม่เห็นห้องอีก */
  await dk({ c: g, act: 'add', m: [c] }); let fc = await me(C); assert.ok(fc.m.some(m => m[4] === 'ไปจุดรวมพล') && !fc.m.some(m => m[4] === 'เฉพาะ B')); await dk({ c: g, act: 'out', m: [c] }); fc = await me(C); assert.equal(fc.c.g, null); assert.equal(fc.c.st, 1); assert.ok(!fc.m.some(m => m[4] === 'ไปจุดรวมพล')); assert.equal((await api('/desk/p/' + pn, { tok: C })).s, 404);
  await me(C, { ci: fc.c.ci, q: [q('ยังพิมพ์ถึงห้อง', { g })] }); assert.ok(!(await me(A)).m.some(m => m[4] === 'ยังพิมพ์ถึงห้อง'), 'ถูกแยกแล้วส่งเข้าห้องไม่ได้');
  await dk({ c: g, act: 'done' }); r = (await dk()).j; assert.ok([g, a, b].every(i => r.L.find(x => x.id === i).st === 2)); assert.equal(r.L.find(x => x.id === c).st, 1); fa = await me(A); assert.equal(fa.c.st, 2); assert.equal(fa.c.g.st, 2);
  fa = await me(A, { q: [q('ไฟใหม่', { g })] }); assert.notEqual(fa.c.id, a); assert.equal(fa.c.g, null);
  assert.equal((await post('/account/delete', B, { p: 'password-rmb' })).s, 200); assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM qcg WHERE u = 'rmb'").get().n, 0); assert.ok(!JSON.stringify((await dk({ c: g })).j).includes('คน rmb'), 'ลบบัญชี = ไม่เหลือชื่อในห้อง');
  env.DB.db.exec('UPDATE qct SET tu = 1'); await api('/flags'); for (const k of ['qct', 'qcm', 'qcp', 'qcg']) assert.equal(cnt(k), 0, k);
});

// ---- 28 ธ.ค. 69: สรุปเหตุการณ์ · ตำแหน่งสดของห้อง · เส้นที่ศูนย์วาด ----
let rn = 0; const sqt = () => { for (const t of ['sqm', 'sqp', 'sqt', 'sqi', 'qca', 'qcs']) try { env.DB.db.exec('DELETE FROM ' + t) } catch { } };
const me2 = async (t, b) => (await post('/desk/me', t, { w: 2, ...b })).j, dk2 = async b => (await post('/desk/c', T.ca, { w: 2, ...b }));
async function room(n = 2) { wipe(); sqt(); rn++; const U = []; for (let i = 0; i < n; i++) { const u = 'r' + rn + 'x' + i; await api('/users', { m: 'POST', tok: T.admin, body: { u, d: 'คน' + i, p: 'password-' + u } }); const tok = (await post('/login', null, { u, p: 'password-' + u })).j.token; U.push({ u, tok, c: (await me2(tok, { q: [q('ลับ' + i, { la: 14.4 + i / 100, lo: 101.4, ac: 8 })] })).c.id }) }
  return { U, g: (await dk2({ act: 'room', n: 'ไฟทดสอบ', m: U.map(x => x.c) })).j.nr } }
const LN = { k: 'in', n: 'ทางเข้า', p: [[101.4, 14.4], [101.41, 14.41]] };

test('ฐานเดิมที่ไม่มีคอลัมน์ j: เพิ่มให้เองครั้งเดียว ข้อความเดิมอยู่ครบ', async () => {
  const E = { ...env, DB: new D1() }; E.DB.db.exec("CREATE TABLE qcm (n INTEGER PRIMARY KEY AUTOINCREMENT, c TEXT NOT NULL, f INTEGER NOT NULL, u TEXT NOT NULL, d TEXT NOT NULL, t INTEGER NOT NULL, ts INTEGER NOT NULL, x TEXT NOT NULL DEFAULT '', la REAL, lo REAL, ac INTEGER, p INTEGER NOT NULL DEFAULT 0, k TEXT UNIQUE)");
  E.DB.db.exec("INSERT INTO qcm (c, f, u, d, t, ts, x, k) VALUES ('zz', 0, 'a', 'ก', 1, 1, 'เดิม', 'old1')"); assert.equal((await api('/desk/c', { tok: T.ca, e: E })).s, 200);
  E.DB = Object.assign(new D1(), { db: E.DB.db }); assert.equal((await api('/desk/c', { tok: T.ca, e: E })).s, 200, 'เปิดซ้ำไม่ล้ม'); assert.equal(E.DB.db.prepare("SELECT x || j AS v FROM qcm").get().v, 'เดิม') });

test('เส้นที่ศูนย์วาด: ถึงทุกคนในห้อง · รูปผิด/นอกประเทศ/จุดเกิน = ข้อความเปล่าไม่มีรูป · หน้างานวาดไม่ได้ · ส่งซ้ำไม่ซ้ำ · ลบ', async () => {
  const { U: [A, B], g } = await room(); const m = q('เส้นทางเข้า: ทางเข้า (1.5 กม.)', { a: 1, j: LN }); await dk2({ c: g, q: [m] }); await dk2({ c: g, q: [m] });
  for (const u of [A, B]) { const M = (await me2(u.tok)).m.filter(x => x[11]); assert.equal(M.length, 1); assert.deepEqual(M[0][11], LN); assert.equal(M[0][1], 3, 'ให้กดรับทราบได้') }
  const bad = [{ k: 'xx', p: LN.p }, { k: 'in', p: [LN.p[0]] }, { k: 'no', p: LN.p }, { k: 'in', p: [[101, 14], [0, 0]] }, { k: 'in', p: Array(101).fill([101, 14]) }, { k: 'in', p: 'x' }, { k: 'in', p: [[101, 14], null] }]; for (const j of bad) await dk2({ c: g, q: [q('เสีย', { j })] });
  await me2(A.tok, { q: [q('หน้างานวาด', { g, j: LN })] }); const M = (await me2(B.tok)).m; assert.equal(M.filter(x => x[11]).length, 1); assert.equal(M.filter(x => x[4] === 'เสีย').length, bad.length);
  const n = M.find(x => x[11])[0]; await dk2({ c: B.c, act: 'undraw', n }); assert.ok(!(await me2(A.tok)).m.some(x => /^undraw/.test(x[4])), 'เรื่องอื่นลบเส้นของห้องไม่ได้'); await dk2({ c: g, act: 'undraw', n }); assert.ok((await me2(A.tok)).m.some(x => x[1] === 2 && x[4] === 'undraw:' + n));
  const old = (await api('/desk/me?ci=' + A.c + '&s=0', { tok: A.tok })).j.m; assert.ok(!old.some(x => /^undraw/.test(x[4]))); assert.ok(old.some(x => /1\.5 กม/.test(x[4])), 'หน้าเว็บเก่าอ่านเป็นข้อความได้');
  await dk2({ c: g, to: A.c, q: [q('เฉพาะ A', { j: LN })] }); assert.ok((await me2(A.tok)).m.some(x => x[4] === 'เฉพาะ A' && x[11])); assert.ok(!(await me2(B.tok)).m.some(x => x[4] === 'เฉพาะ A')) });

test('ตำแหน่งสดของห้อง: ศูนย์ขอ → เข้าเองไม่ใช้รหัส → เห็นกันในห้อง · คนนอกเข้าไม่ได้ · ไม่ยอมรับ = ไม่มีตำแหน่ง · แยก/ปิด/จบ = ลบ', async () => {
  const { U: [A, B], g } = await room(); const jn = t => post('/team/join', t, { g }); assert.equal((await jn(A.tok)).s, 404, 'ยังไม่ได้ขอ'); assert.equal((await post('/desk/c', A.tok, { c: g, act: 'team' })).s, 403);
  await dk2({ c: g, act: 'team' }); await dk2({ c: g, act: 'team' }); assert.equal(cnt('sqm'), 1, 'ขอซ้ำ = ภารกิจเดิม'); let a = await me2(A.tok); assert.ok(a.c.g.tm.id); assert.ok(a.m.some(x => x[4] === 'team')); assert.equal(cnt('sqp'), 0, 'ขอแล้วยังไม่มีใครแชร์จนกว่าจะกดเอง');
  assert.equal((await jn(T.fb)).s, 404, 'คนนอกห้อง'); const j = await jn(A.tok); assert.equal(j.s, 200); assert.equal(j.j.m.own, false); const now = Date.now(); assert.equal((await post('/team/' + j.j.m.id, A.tok, { sh: 1, p: [[now, 14.55, 101.55, 9, 0, '']] })).s, 200);
  const r = (await dk2({ c: g })).j, z = r.L.find(x => x.id === A.c), y = r.L.find(x => x.id === B.c); assert.equal(r.ic, 1); assert.deepEqual([z.la, z.lo, z.lv[0], z.lv[2]], [14.55, 101.55, 1, 1]); assert.equal(y.lv, undefined); assert.equal(y.la, 14.41); assert.ok(r.L.find(x => x.id === g).tm.x > now); assert.ok(!JSON.stringify(r.L).includes(A.u), 'ไม่ส่งชื่อผู้ใช้');
  const b = (await me2(B.tok)).c.g.m.find(x => x[0] === A.c); assert.deepEqual([b[2], b[3], b[5][0]], [14.55, 101.55, 1]); assert.equal((await jn(T.ca)).s, 200, 'ศูนย์เปิดดูเส้นทางเดินได้');
  await dk2({ c: g, act: 'out', m: [A.c] }); assert.equal((await jn(A.tok)).s, 404); assert.equal(cnt('sqt'), 0, 'แยกออก = ลบตำแหน่ง'); await jn(B.tok); await post('/team/' + j.j.m.id, B.tok, { sh: 1, p: [[now, 14.6, 101.6, 9, 0, '']] }); assert.equal(cnt('sqt'), 1);
  await dk2({ c: g, act: 'teamend' }); for (const t of ['sqm', 'sqp', 'sqt', 'qcs']) assert.equal(cnt(t), 0, t); assert.equal((await me2(B.tok)).c.g.tm, null); assert.ok((await me2(B.tok)).m.some(x => x[4] === 'team0'));
  await dk2({ c: g, act: 'team' }); await jn(B.tok); await dk2({ c: g, act: 'done' }); for (const t of ['sqm', 'sqp', 'qcs']) assert.equal(cnt(t), 0, 'ปิดเหตุการณ์ ' + t); await dk2({ c: g, act: 'team' }); assert.equal(cnt('sqm'), 0, 'ปิดแล้วขอไม่ได้') });

test('สรุปเหตุการณ์ /desk/s: เฉพาะศูนย์ · เวลารับทราบ · ข้อความส่วนตัวมีป้าย · คนที่แยกออกไม่เอาที่คุยหลังจากนั้น · ไม่ส่งชื่อผู้ใช้ · เรื่องเดี่ยวก็ได้', async () => {
  const { U: [A, B], g } = await room(); assert.equal((await api('/desk/s/' + g, { tok: A.tok })).s, 403); assert.equal((await api('/desk/s/zzz', { tok: T.ca })).s, 404);
  await dk2({ c: g, q: [q('ถอย', { a: 1 })] }); await dk2({ c: g, to: B.c, q: [q('เฉพาะ B', { a: 1 })] }); const M = (await me2(A.tok)).m, o = M.find(x => x[4] === 'ถอย')[0]; await me2(A.tok, { ak: o }); await me2(A.tok, { ak: o }); assert.equal(cnt('qca'), 1);
  await dk2({ c: g, act: 'out', m: [B.c] }); await me2(B.tok, { q: [q('หลังแยก')] }); const j = (await api('/desk/s/' + g, { tok: T.ca })).j; assert.ok(!j.m.some(x => x[5] === 'หลังแยก')); assert.deepEqual(j.m.filter(x => x[11] && x[1] !== 2).map(x => x[5]).sort(), ['ลับ0', 'ลับ1', 'เฉพาะ B'].sort()); assert.ok(j.m.every(x => x[4] > 0)); assert.ok(![A.u, B.u].some(u => JSON.stringify(j).includes(u))); assert.deepEqual(j.mem.map(z => z.i), [1, 0]);
  const O = Q.qcSmO(j); assert.equal(O.length, 2); const x = O.find(k => k.m[5] === 'ถอย'); assert.equal(x.to.length, 2, 'ตอนสั่งอยู่ครบสองคน แม้แยกออกทีหลัง'); assert.ok(x.to.find(k => k.c === A.c).t > 0); assert.equal(x.to.find(k => k.c === B.c).t, null); assert.deepEqual(O.find(k => k.m[5] === 'เฉพาะ B').to.map(k => k.c), [B.c]);
  const s = (await api('/desk/s/' + A.c, { tok: T.ca })).j; assert.equal(s.c.k, 0); assert.deepEqual(s.mem, []); assert.ok(s.m.some(x => x[5] === 'ลับ0' && !x[11])) ;
  env.DB.db.exec('UPDATE qct SET tu = 1'); await api('/flags'); assert.equal(cnt('qca'), 0, '90 วัน') });

test('คำนวณฝั่งเว็บ: qcSmO รับทราบสะสม/ไม่มีเวลา · เส้นที่ลบแล้วไม่แสดง · ความยาว/พื้นที่ · ขาดการติดต่อ 10 นาที', () => {
  const j = { mem: [{ c: 'a', d: 'ก', ak: 9 }, { c: 'b', d: 'ข', ak: 5 }], a: [['a', 9, 500]], m: [[1, 2, 'ก', 1, 1, 'add:a'], [2, 2, 'ข', 1, 1, 'add:b'], [5, 3, 'ศ', 2, 2, 'หนึ่ง'], [9, 3, 'ศ', 3, 3, 'สอง'], [10, 2, 'ข', 4, 4, 'left:b'], [11, 3, 'ศ', 5, 5, 'สาม']].map(x => [...x, null, null, null, 0, '', 0]) };
  assert.deepEqual(Q.qcSmO(j).map(o => o.to.map(z => z.c + ':' + z.t)), [['a:500', 'b:0'], ['a:500', 'b:null'], ['a:null']]);
  const g = (n, j) => [n, 1, '', 0, 'x', null, null, null, 0, '', '', j], M = [g(1, LN), g(2, LN), [3, 2, '', 0, 'undraw:1']]; assert.deepEqual(Q.qcDws(M).map(m => m[0]), [2]); assert.deepEqual([...Q.qcDx(M)], [1]);
  assert.ok(Math.abs(Q.qcDz('in', [[101, 14], [101, 14.01]]) - 1112) < 2); const sq = Q.qcDz('no', [[101, 14], [101.01, 14], [101.01, 14.01], [101, 14.01]]); assert.ok(Math.abs(sq / (1112 * 1079) - 1) < .01, sq); assert.equal(Q.qcDz('in', []), 0);
  const t = 1e9; assert.equal(Q.qcLs({ lv: [1, t - 7e5, 1] }, t), true); assert.equal(Q.qcLs({ lv: [1, t - 5e5, 1] }, t), false); assert.equal(Q.qcLs({ lv: [0, 0, 1] }, t), false, 'หยุดแชร์เอง = ไม่เตือน'); assert.equal(Q.qcLs({}, t), false) });

/* ---- ศูนย์ของหน่วยงาน (30 ธ.ค. 69) ---- */
const A = 'สถานีควบคุมไฟป่าทับลาน (ด้านทิศใต้)', B = 'อุทยานแห่งชาติเขาใหญ่';
let uOk = 0; const units = async () => { if (uOk++) return; for (const [u, o] of [['ua1', { dh: true, o: A }], ['ua2', { dh: true, o: A + ' ' }], ['ub1', { dh: true, o: B }], ['fa1', { o: A }], ['fa2', { o: A }], ['fb1', { o: B }], ['fc1', { o: 'สถานีควบคุมไฟป่าวังน้ำเขียว' }]]) { const r = await api('/users', { m: 'POST', tok: T.admin, body: { u, d: 'ชื่อ ' + u, p: 'password-' + u, ...o } }); assert.equal(r.s, 200, JSON.stringify(r.j)); T[u] = (await post('/login', null, { u, p: 'password-' + u })).j } for (const u in T) if (T[u].token) { T['_' + u] = T[u].user; T[u] = T[u].token } };
const say = async (k, x, o = {}) => (await post('/desk/me', T[k], { w: 3, q: [q(x, o)] })).j, C = async (k, b = {}) => (await post('/desk/c', T[k], { w: 3, ...b })).j, ids = async k => (await C(k)).L.map(x => x.id).sort(), duty = (k, on = 1) => post('/desk/c', T[k], { du: on });

test('ศูนย์หน่วยงาน สิทธิ์: ต้องมีชื่อหน่วยงาน · สบอ.1/อักขระแปลก = ไม่ใช่หน่วยงาน · /me บอก dh+ou · ถอนสิทธิ์มีผลทันที', async () => {
  wipe(); await units(); assert.equal(T._ua1.dh, true); assert.equal(T._ua1.dk, false); assert.equal(T._ua2.ou, A, 'ช่องว่างท้ายชื่อ = หน่วยงานเดียวกัน'); assert.equal((await api('/me', { tok: T.fa1 })).j.user.dh, false);
  for (const o of [undefined, '', 'สบอ.1', 'สำนักบริหารพื้นที่อนุรักษ์ที่ 1 (ปราจีนบุรี)', "x' OR '1'='1"]) assert.equal((await api('/users', { m: 'POST', tok: T.admin, body: { u: 'bad1', p: 'password-x', dh: true, o } })).s, 400, String(o));
  assert.equal((await api('/users/ua2', { m: 'PUT', tok: T.admin, body: { o: '' } })).s, 400, 'ลบชื่อหน่วยงานของเจ้าหน้าที่ศูนย์ไม่ได้');
  assert.equal((await api('/desk/c', { tok: T.fa1 })).s, 403); assert.equal((await api('/desk/c', { tok: T.ua2 })).s, 200); assert.equal((await api('/users/ua2', { m: 'PUT', tok: T.admin, body: { dh: false } })).j.user.dh, false); assert.equal((await api('/desk/c', { tok: T.ua2 })).s, 403); await api('/users/ua2', { m: 'PUT', tok: T.admin, body: { dh: true } });
});

test('ศูนย์หน่วยงาน: มีคนเฝ้า = ถึงหน่วยงานเท่านั้น · สบอ.1 และหน่วยงานอื่นเปิด/ดูภาพ/สรุป/ส่งออก/สั่งไม่ได้ · ภาพรวมมีแค่จำนวน', async () => {
  wipe(); await units(); const P = '/9j/' + 'A'.repeat(40); await duty('ua1'); let f = (await api('/desk/me', { tok: T.fa1 })).j; assert.equal(f.o, A); assert.deepEqual(f.dn, ['ชื่อ ua1 · ' + A]);
  f = await say('fa1', 'ความลับหน่วยงาน', { p: P, la: 14.2, lo: 101.9, ac: 5 }); const id = f.c.id, n = f.m[0][0]; assert.equal(f.c.o, A); assert.equal(f.c.up, 0); assert.equal(f.m.length, 1);
  assert.deepEqual(await ids('ua1'), [id]); assert.deepEqual(await ids('ua2'), [id]); for (const k of ['ca', 'ub1', 'admin']) { const c = await C(k, { c: id }); assert.deepEqual(c.L, [], k); assert.deepEqual(c.m, [], k); assert.deepEqual(c.ph, [], k); assert.equal((await api('/desk/p/' + n, { tok: T[k] })).s, 404, k); assert.equal((await api('/desk/s/' + id, { tok: T[k] })).s, 404, k); assert.equal((await api('/desk/x', { tok: T[k] })).j.m.length, 0, k); await C(k, { c: id, act: 'done', q: [q('แทรก')] }) }
  let c = await C('ua1', { c: id }); assert.equal(c.L[0].st, 0, 'คนนอกปิดเรื่องไม่ได้'); assert.equal(c.m.length, 1, 'คนนอกแทรกข้อความไม่ได้'); assert.equal(c.ph.length, 1); assert.equal((await api('/desk/p/' + n, { tok: T.ua1 })).s, 200); assert.equal((await api('/desk/s/' + id, { tok: T.ua1 })).s, 200); assert.equal((await api('/desk/x', { tok: T.ua1 })).j.m.length, 1);
  const s = await C('ca'); assert.deepEqual(s.ov, [[A, 1, 0, 1], [B, 0, 0, 0]]); assert.ok(!/ความลับ|\bfa1\b/.test(JSON.stringify(s))); assert.equal((await C('ua1')).ov, undefined); assert.ok(!/"ua1"|"fa1"/.test(JSON.stringify(c)), 'ไม่ส่งชื่อผู้ใช้');
  c = await C('ua1', { c: id, q: [q('รับแล้ว')] }); assert.equal(c.L[0].st, 1); f = (await api('/desk/me?w=3', { tok: T.fa1 })).j; assert.equal(f.m.at(-1)[4], 'รับแล้ว');
});

test('ศูนย์หน่วยงาน: ส่งต่อ สบอ.1 → เห็นทั้งเรื่อง ตอบได้ทั้งสองศูนย์ · ย้ำไม่ซ้ำ · คนอื่นส่งต่อแทนไม่ได้ · สบอ.1 ลบของหน่วยงานไม่ได้', async () => {
  wipe(); await units(); await duty('ua1'); const id = (await say('fa1', 'ไฟใหญ่')).c.id; assert.equal((await post('/desk/c', T.ub1, { c: id, act: 'up' })).s, 200); assert.deepEqual(await ids('ca'), [], 'หน่วยงานอื่นส่งต่อแทนไม่ได้');
  let c = await C('ua1', { c: id, act: 'up' }); assert.deepEqual(c.m.map(m => m[4]), ['ไฟใหญ่', 'take', 'up']); assert.equal(c.L[0].up, 1); assert.equal(c.L[0].ud, 0); await C('ua2', { c: id, act: 'up' }); assert.equal((await C('ua1', { c: id })).m.length, 3);
  c = await C('ca', { c: id }); assert.equal(c.m.length, 3); assert.equal(c.L[0].ou, A); assert.equal(c.L[0].ud, 0); c = await C('ca', { c: id, q: [q('ส่งกำลังไป')] }); assert.deepEqual(c.m.slice(3).map(m => m[4]), ['ua', 'ส่งกำลังไป']); assert.equal(c.L[0].ud, 1); assert.match(c.L[0].bd, /ua1/, 'ผู้ดูแลเดิมไม่เปลี่ยน');
  c = await C('ua1', { c: id, q: [q('ขอบคุณ')] }); assert.equal(c.m.at(-1)[4], 'ขอบคุณ'); assert.ok(!('ua' in c.L[0])); const f = (await api('/desk/me', { tok: T.fa1 })).j; assert.equal(f.c.up, 1);
  assert.equal((await post('/desk/c', T.ub1, { c: id })).j.L.length, 0); await C('ca', { c: id, act: 'done' }); assert.equal((await post('/desk/c', T.ca, { c: id, act: 'del' })).s, 403); assert.equal((await post('/desk/c', T.ua1, { c: id, act: 'up' })).s, 409); assert.equal((await post('/desk/c', T.ua1, { c: id, act: 'del' })).s, 200);
});

test('ศูนย์หน่วยงาน: ไม่มีคนเฝ้า = ถึงทั้งสองศูนย์ทันที · รอเกิน 10 นาที = ส่งถึง สบอ.1 เอง · หน่วยงานที่ยังไม่มีเจ้าหน้าที่ = สบอ.1 ตามเดิม', async () => {
  wipe(); await units(); let f = await say('fa1', 'ไม่มีใครเฝ้า'); assert.equal(f.c.up, 1); assert.deepEqual(f.m.map(m => m[4]), ['ไม่มีใครเฝ้า', 'up:auto']); { const o = (await api('/desk/me?w=2', { tok: T.fa1 })).j; assert.equal(o.m.length, 1, 'หน้าเว็บเก่าไม่ได้ข้อความระบบที่ไม่รู้จัก'); assert.equal(o.s, f.s) } { const id = f.c.id, d = async k => (await C(k)).L.find(x => x.id === id).ud; assert.equal(await d('ca'), 0); await C('ua1', { c: id, q: [q('หน่วยรับเอง')] }); assert.equal(await d('ca'), 2, 'หน่วยงานรับแล้ว = สบอ.1 ไม่ต้องรับ'); const c = await C('ua1', { c: id, act: 'up' }); assert.equal(c.m.at(-1)[4], 'up'); assert.equal(await d('ca'), 0, 'ขอให้ สบอ.1 ช่วยได้อีก'); await C('ca', { c: id, act: 'take' }); assert.equal(await d('ca'), 1) } assert.equal((await ids('ca')).length, 1); assert.equal((await ids('ua1')).length, 1);
  f = await say('fc1', 'หน่วยงานไม่มีศูนย์'); assert.equal(f.c.o, ''); assert.equal(f.o, ''); assert.equal(f.m.length, 1); assert.equal((await ids('ca')).length, 2); assert.equal((await ids('ua1')).length, 1);
  wipe(); await duty('ub1'); const id = (await say('fb1', 'ค้าง')).c.id; assert.deepEqual(await ids('ca'), []); env.DB.db.prepare('UPDATE qct SET t0 = t0 - 660000').run(); await api('/flags'); await new Promise(z => setTimeout(z, 30));
  assert.deepEqual(await ids('ca'), [id]); f = (await api('/desk/me?w=3', { tok: T.fb1 })).j; assert.equal(f.m.filter(m => m[4] === 'up:auto').length, 1); await C('ca'); assert.equal((await api('/desk/me?w=3', { tok: T.fb1 })).j.m.length, 2, 'ไม่ส่งซ้ำ');
});

test('ศูนย์หน่วยงาน: ผู้ดูแลเอาเจ้าหน้าที่ศูนย์ของหน่วยงานออกหมด = เรื่องที่ค้างไปถึง สบอ.1 · ลบเรื่องที่มองไม่เห็นไม่ได้', async () => {
  wipe(); await units(); await duty('ub1'); const id = (await say('fb1', 'ค้างกลางทาง')).c.id; await C('ub1', { c: id, act: 'take' }); assert.deepEqual(await ids('ca'), []); await post('/desk/c', T.ca, { c: id, act: 'del' }); assert.equal(cnt('qct'), 1);
  await api('/users/ub1', { m: 'PUT', tok: T.admin, body: { dh: false } }); try { assert.deepEqual(await ids('ca'), [id]); assert.equal((await say('fb1', 'ต่อ')).c.up, 1); assert.equal((await C('ca', { c: id, q: [q('สบอ.1 ดูต่อ')] })).L[0].ud, 1) } finally { await api('/users/ub1', { m: 'PUT', tok: T.admin, body: { dh: true } }) }
});

test('ศูนย์หน่วยงาน: ห้อง — ของหน่วยงานเดียวไม่ถึง สบอ.1 · ส่งต่อห้อง = สมาชิกทุกคน · ห้องร่วมหลายหน่วยงานเห็นกันเฉพาะหลังเข้าห้อง', async () => {
  wipe(); await units(); for (const k of ['ua1', 'ub1']) await duty(k); const a1 = (await say('fa1', 'ก่อนห้อง ก1')).c.id, a2 = (await say('fa2', 'ก่อนห้อง ก2')).c.id, b1 = (await say('fb1', 'ก่อนห้อง ข1')).c.id;
  assert.equal((await post('/desk/c', T.ua1, { act: 'room', n: 'แอบรวม', m: [a1, b1] })).s, 400, 'รวมเรื่องของหน่วยงานอื่นไม่ได้');
  let c = await C('ua1', { act: 'room', n: 'ห้อง ก', m: [a1, a2] }); const g = c.nr; assert.deepEqual(await ids('ca'), []); assert.equal((await post('/desk/c', T.ua1, { c: a1, act: 'up' })).s, 409); await C('ua1', { c: g, act: 'add', m: [b1] }); assert.equal((await C('ua1')).L.length, 3, 'เพิ่มของหน่วยงานอื่นไม่ได้');
  await C('ua1', { c: g, act: 'up' }); assert.deepEqual(await ids('ca'), [g, a1, a2].sort()); c = await C('ca', { c: g, act: 'take' }); assert.equal(c.L.find(x => x.id === g).ud, 1); assert.ok(c.m.some(m => m[4] === 'ua'));
  /* สบอ.1 รวมคนของหน่วยงาน ข เข้าห้องเดียวกัน */ await C('ub1', { c: b1, act: 'up' }); await C('ca', { c: g, act: 'add', m: [b1] }); assert.deepEqual(await ids('ub1'), [g, a1, a2, b1].sort()); c = await C('ub1', { c: g }); assert.ok(!/ก่อนห้อง ก/.test(JSON.stringify(c)), 'ไม่เห็นแชทก่อนเข้าห้องของหน่วยงานอื่น');
  assert.deepEqual((await C('ub1', { c: a1 })).m, []); const z = (await api('/desk/s/' + g, { tok: T.ub1 })).j; assert.ok(z.m.length); assert.ok(!/ก่อนห้อง ก/.test(JSON.stringify(z))); assert.ok(/ก่อนห้อง ข1/.test(JSON.stringify(z))); assert.ok(/ก่อนห้อง ก1/.test(JSON.stringify((await api('/desk/s/' + g, { tok: T.ca })).j))); assert.ok(!/ก่อนห้อง ก/.test(JSON.stringify((await api('/desk/x', { tok: T.ub1 })).j)));
  c = await C('ub1', { c: g, q: [q('ถึงทุกคน')] }); for (const k of ['fa1', 'fb1']) assert.ok((await api('/desk/me?w=3', { tok: T[k] })).j.m.some(m => m[4] === 'ถึงทุกคน'), k);
  for (const x of [{ act: 'done' }, { act: 'out', m: [a1] }]) assert.equal((await post('/desk/c', T.ub1, { c: g, ...x })).s, 403, 'ห้องร่วมหลายหน่วยงาน สบอ.1 เป็นผู้ปิด/แยกคน'); await C('ca', { c: g, act: 'done' }); assert.equal((await post('/desk/c', T.ub1, { c: g, act: 'del' })).s, 403); assert.equal((await post('/desk/c', T.ca, { c: g, act: 'del' })).s, 200);
});

test('ศูนย์หน่วยงาน: ฐานเดิม (ก่อน 30 ธ.ค. 69) เพิ่มคอลัมน์ให้เอง เรื่องเก่าอยู่กับ สบอ.1 · รวมห้อง 8 คนไม่เกิน 50 คำสั่งต่อคำขอ', async () => {
  wipe(); await units(); const old = env.DB; env.DB = new D1(); await say('fa', 'เก่า'); for (const c of ['o', 'up', 'ua']) env.DB.db.exec('ALTER TABLE qct DROP COLUMN ' + c); const d = new D1(); d.db = env.DB.db; env.DB = d; assert.equal((await C('ca')).L.length, 1); assert.equal((await C('ua1')).L.length, 0); env.DB = old;
  wipe(); await duty('ua1'); const I = []; for (let i = 0; i < 8; i++) { env.DB.db.prepare("INSERT INTO qct (id, u, d, t0, tu, o) VALUES (?, ?, 'ก', ?, ?, ?)").run('r' + i, 'zz' + i, Date.now(), Date.now(), A); I.push('r' + i) }
  let n = 0; const ex = env.DB.ex; env.DB.ex = function (...a) { n++; return ex.apply(this, a) }; try { const r = await C('ua1', { act: 'room', n: 'แปดคน', m: I }); assert.ok(r.nr) } finally { delete env.DB.ex } assert.ok(n <= 50, 'ใช้ ' + n + ' คำสั่ง');
});

test('ศูนย์หน่วยงาน แจ้งเตือนเข้าแอป: ถึงเจ้าหน้าที่ของหน่วยงาน · ส่งต่อ = สบอ.1 ทุกคน · หน่วยงานรับเองแล้ว = ไม่กวน สบอ.1 · รอเกิน 10 นาที = สบอ.1', async () => {
  await alive(); wipe(); await units(); for (const k of ['fa1', 'ua1', 'ua2', 'ub1', 'ca']) assert.equal((await pp('/desk/push', T[k], { t: 'FAKETK' + k + ':' + 'x'.repeat(120), on: 1 })).s, 200, k);
  const go = async (n, f) => { const L = await gg(f); assert.equal(who(L), n, f.toString().slice(0, 120)); return L }, S = (x, o) => pp('/desk/me', T.fa1, { w: 3, q: [q(x, o)] }); let id;
  await duty('ua1'); await go('ua1,ua2', async () => { id = (await S('เรื่องใหม่')).j.c.id }); await go('fa1', () => pp('/desk/c', T.ua1, { w: 3, c: id, q: [q('รับแล้ว')] })); await go('ua1', () => S('ต่อ'));
  const L = await go('ca', () => pp('/desk/c', T.ua1, { w: 3, c: id, act: 'up' })); assert.match(L[0].d.t, /ส่งต่อ/); assert.equal(L[0].d.b, A); await go('ca,ua1', () => S('หลังส่งต่อ'));
  await duty('ua1', 0); wipe(); for (const k of ['ua1', 'ca']) await pp('/desk/push', T[k], { t: 'FAKETK' + k + ':' + 'x'.repeat(120), on: 1 }); await go('ca,ua1', async () => { id = (await S('ไม่มีคนเฝ้า')).j.c.id }); await pp('/desk/c', T.ua1, { w: 3, c: id, act: 'take' }); await go('ua1', () => S('หน่วยรับแล้ว'));
  wipe(); await pp('/desk/push', T.ca, { t: 'FAKETKca:' + 'x'.repeat(120), on: 1 }); await duty('ua1'); await S('ค้าง'); env.DB.db.prepare('UPDATE qct SET t0 = t0 - 660000').run(); await go('ca', async () => { await api('/flags', { e: eP() }); await new Promise(z => setTimeout(z, 60)) });
});
test('หน้าเว็บ qcU/qcHd/qcOwn/qcFw/qcQt: ชื่อย่อหน่วยงาน · เรื่องของใคร · รอ สบอ.1 รับ · Worker เดิมไม่ส่ง ou = เรื่องของ สบอ.1', () => {
  assert.equal(Q.qcHd(''), 'ศูนย์สั่งการฯ สบอ.1 (ปราจีนบุรี)'); assert.equal(Q.qcHd(A), 'ศูนย์ สถานีฯ ทับลาน (ด้านทิศใต้)'); assert.equal(Q.qcU('เขตห้ามล่าสัตว์ป่าโคกสูง (เตรียมประกาศ)'), 'ขหล.โคกสูง'); assert.equal(Q.qcU(B), 'อช.เขาใหญ่');
  const dk = { dk: true }, dh = { dh: true, ou: A }, c = { ou: A, up: 1, ud: 0, st: 1 }; assert.equal(Q.qcOwn({}, dk), true); assert.equal(Q.qcOwn(c, dk), false); assert.equal(Q.qcOwn(c, dh), true); assert.equal(Q.qcOwn({ ou: B }, dh), false);
  assert.equal(Q.qcFw(c, dk), true); for (const z of [{ ...c, ud: 1 }, { ...c, ud: 2 }, { ...c, up: 0 }, { ...c, st: 2 }, {}]) assert.equal(Q.qcFw(z, dk), false); assert.equal(Q.qcFw(c, dh), false); assert.equal(Q.qcFw(c, { ...dh, dk: true }), false); assert.equal(Q.qcQt({ ...c, ud: 2 }, dk), true); assert.equal(Q.qcQt({ ...c, ud: 2 }, dh), false) });

test('ประเภทเรื่อง: ติดมากับข้อความแรก · หน้างาน/ศูนย์แก้ได้ · รหัสแปลก = ไม่ระบุ · ปิดแล้วศูนย์ยังแก้ได้แต่ไม่ต่ออายุ · ถามค้างเห็นการแก้ · CSV/สรุป', async () => {
  wipe(); let f = (await post('/desk/me', T.fa, { ty: 'wild' })).j; assert.equal(f.ty, 1); assert.equal(f.c, null, 'เลือกประเภทอย่างเดียวไม่สร้างเรื่อง'); assert.equal(cnt('qct'), 0);
  f = (await post('/desk/me', T.fa, { ty: 'wild', q: [q('พบช้าง')] })).j; assert.equal(f.c.ty, 'wild'); const id = f.c.id, L = async () => (await api('/desk/c?w=3', { tok: T.ca })).j.L.find(x => x.id === id); assert.equal((await L()).ty, 'wild');
  f = (await post('/desk/me', T.fa, { ty: 'help' })).j; assert.equal(f.c.ty, 'help'); f = (await post('/desk/me', T.fa, { ty: 'constructor' })).j; assert.equal(f.c.ty, 'help', 'รหัสแปลกไม่ลบของเดิม');
  const k0 = (await api('/desk/w?f=1', { tok: T.fa })).j.k, r = await post('/desk/c', T.ca, { c: id, act: 'ty', ty: 'law' }); assert.equal(r.s, 200); assert.equal(r.j.ty, 1); assert.equal(r.j.L[0].ty, 'law'); assert.equal(r.j.L[0].st, 0, 'แก้ประเภท = ยังไม่ถือว่ารับเรื่อง'); assert.notEqual((await api('/desk/w?f=1&k=' + k0, { tok: T.fa })).j.k, k0);
  assert.equal((await post('/desk/c', T.fa, { c: id, act: 'ty', ty: 'fire' })).s, 403); assert.equal((await L()).ty, 'law');
  await post('/desk/c', T.ca, { c: id, act: 'done' }); const tu = (await L()).tu; await post('/desk/c', T.ca, { c: id, act: 'ty', ty: 'pat' }); assert.deepEqual([(await L()).ty, (await L()).tu], ['pat', tu]); await post('/desk/me', T.fa, { ty: 'fire' }); assert.equal((await L()).ty, 'pat', 'ปิดแล้วหน้างานแก้ไม่ได้');
  await post('/desk/c', T.ca, { c: id, act: 'ty', ty: '<b>' }); assert.equal((await L()).ty, ''); await post('/desk/c', T.ca, { c: id, act: 'ty', ty: 'pat' });
  assert.equal((await api('/desk/x?w=3', { tok: T.ca })).j.m[0].ty, 'pat'); assert.equal((await api('/desk/s/' + id + '?w=3', { tok: T.ca })).j.c.ty, 'pat');
});
test('ประเภทเรื่อง: ห้องเหตุการณ์ได้ประเภทเมื่อเรื่องที่ระบุไว้ตรงกันหมด · หลายประเภท = ไม่ระบุ · ฐานเดิมเพิ่มคอลัมน์ให้เอง', async () => {
  for (const [a, b, w] of [['wild', '', 'wild'], ['wild', 'wild', 'wild'], ['wild', 'fire', ''], ['', '', '']]) { wipe(); const x = (await post('/desk/me', T.fa, { ty: a, q: [q('ก')] })).j.c.id, y = (await post('/desk/me', T.fb, { ty: b, q: [q('ข')] })).j.c.id, r = (await post('/desk/c', T.ca, { act: 'room', n: 'ห้อง', m: [x, y] })).j;
    assert.equal(r.L.find(z => z.id === r.nr).ty, w, a + '+' + b); assert.equal((await api('/desk/me?w=3', { tok: T.fa })).j.c.g.ty, w) }
  const E = { ...env, DB: new D1() }; await api('/desk/c', { tok: T.ca, e: E }); E.DB.db.exec('ALTER TABLE qct DROP COLUMN ty'); E.DB.db.exec("INSERT INTO qct (id, u, d, t0, tu) VALUES ('เก่า', 'x', 'เดิม', " + Date.now() + ', ' + Date.now() + ')');
  E.DB = Object.assign(new D1(), { db: E.DB.db }); const r = await api('/desk/c?w=3', { tok: T.ca, e: E }); assert.equal(r.s, 200, JSON.stringify(r.j)); assert.equal(r.j.L[0].ty, '');
});
test('หน้าเว็บ ประเภทเรื่อง: รหัสตรงกับ Worker · ปุ่มชุดเดิมเมื่อไม่ระบุ · เสนอรวมเฉพาะประเภทเข้ากัน · ชื่อห้อง · ตัวกรอง', () => {
  const P = Q, wk = require('fs').readFileSync(path.join(__dirname, '..', 'worker', 'layers.mjs'), 'utf8'), m = /const QC_TY = (\{[^}]+\})/.exec(wk), WT = new Function('return ' + m[1])();
  assert.deepEqual(Object.keys(P.QCTY).sort(), Object.keys(WT).sort()); for (const k in WT) assert.equal(P.QCTY[k][0], WT[k]);
  assert.deepEqual([...P.qcFq('')], ['ถึงจุดแล้ว', 'ขอกำลังเพิ่ม', 'ดับแล้ว', 'ไม่พบไฟ']); assert.deepEqual([...P.qcFq('toString')], [...P.qcFq('')]); assert.ok(P.qcFq('wild').includes('พบช้าง')); assert.ok(P.qcCq('').includes('ขอภาพเพิ่ม')); assert.equal(P.qcT('toString'), null);
  assert.equal(P.qcTm('wild', 'fire'), false); assert.equal(P.qcTm('wild', ''), true); assert.equal(P.qcTw('', ''), 'ไฟเดียวกันหรือไม่'); assert.equal(P.qcTw('', 'help'), 'เหตุการณ์เดียวกันหรือไม่');
  assert.equal(P.qcRn([]), 'เหตุการณ์ไฟ'); assert.equal(P.qcRn(['', 'wild']), 'เหตุการณ์สัตว์ป่า'); assert.equal(P.qcRn(['fire', 'wild']), 'เหตุการณ์'); assert.equal(P.qcTf({ ty: 'x' }, '-'), true); assert.equal(P.qcTf({ ty: 'fire' }, 'wild'), false); assert.equal(P.qcTf({}, ''), true);
});

/* ---- ภารกิจ · เรื่องปกปิด · สรุปรายเดือน (30 ธ.ค. 69) ---- */
const H36 = 36e5, J = async (k, b, p = '') => { const r = b ? await post('/desk/j' + p, T[k], b) : await api('/desk/j' + p, { tok: T[k] }); return { ...r.j, _s: r.s } }, ppl = async (k, ...N) => { const P = (await J(k, null, '?p=1')).p; return N.map(n => (P.find(x => x[1].startsWith('ชื่อ ' + n + ' ') || x[1] === 'ชื่อ ' + n) || [])[0]) };
const job = async (k, N, o = {}) => J(k, { act: 'new', ty: 'pat', n: 'ลาดตระเวน <b>บ่าย', t1: Date.now() + H36, t2: Date.now() + 4 * H36, x: 'เดินตามเส้นทาง', m: await ppl(k, ...N), ...o });
const me = async k => (await api('/desk/me?w=4', { tok: T[k] })).j, nJ = r => r.L.find(x => x.id === r.nj);

test('ภารกิจ: เปิด → รับทราบ/ไปไม่ได้ → เริ่ม = ห้องเหตุการณ์พร้อมคำสั่งแรก → ปิดห้อง = จบภารกิจ', async () => {
  wipe(); await units(); await duty('ua1'); const g = { k: 'rt', n: 'เส้นบ่าย', p: [[101.9, 14.2], [101.92, 14.22]] }; let r = await job('ua1', ['fa1', 'fa2'], { g }); assert.equal(r._s, 200, r.error); const j = nJ(r); assert.equal(j.st, 0); assert.equal(j.o, A); assert.equal(j.P.length, 2); assert.equal(j.la, 14.21); assert.ok(!JSON.stringify(r).includes('"u"'), 'ไม่ส่งชื่อผู้ใช้ออก');
  let f = await me('fa1'); assert.equal(f.J.length, 1); assert.deepEqual([f.J[0].n, f.J[0].ak, f.J[0].np, f.J[0].j.k], ['ลาดตระเวน <b>บ่าย', 0, 2, 'rt']); assert.equal(f.c, null, 'ยังไม่เริ่ม = ยังไม่มีแชท'); assert.equal((await me('fb1')).J.length, 0);
  assert.equal((await J('fb1', { act: 'ak', j: j.id, v: 1 }))._s, 404); assert.equal((await J('fa1', { act: 'go', j: j.id }))._s, 409, 'ยังไม่รับทราบ เริ่มไม่ได้'); assert.equal((await J('fa1', { act: 'cancel', j: j.id }))._s, 403); assert.equal((await J('fa2', { act: 'ak', j: j.id, v: -1 }))._s, 400, 'ต้องบอกเหตุผล');
  await J('fa2', { act: 'ak', j: j.id, v: -1, no: 'รถเสีย' }); await J('fa1', { act: 'ak', j: j.id, v: 1 }); r = await J('ua1'); assert.deepEqual(r.L[0].P.map(p => [p[2], p[3]]), [[1, ''], [-1, 'รถเสีย']]);
  const go = await J('fa1', { act: 'go', j: j.id }); assert.equal(go._s, 200, go.error); f = await me('fa1'); assert.equal(f.c.g.id, go.g); assert.equal(f.c.g.ty, 'pat'); assert.equal(f.c.g.m.length, 1, 'คนที่ไปไม่ได้ไม่เข้าห้อง'); const od = f.m.find(m => m[1] === 3); assert.equal(od[4], 'เดินตามเส้นทาง'); assert.equal(od[11].k, 'rt'); assert.equal((await me('fa2')).c, null);
  assert.equal((await J('fa1', { act: 'go', j: j.id })).g, go.g, 'กดเริ่มซ้ำ = ห้องเดิม'); assert.equal(cnt('qct'), 2); const old = (await api('/desk/me?w=3', { tok: T.fa1 })).j; assert.equal(old.m.find(m => m[1] === 3)[11], undefined, 'หน้าเว็บรุ่นก่อนไม่ได้เส้นชนิดที่วาดไม่เป็น');
  const c = await C('ua1', { c: go.g, act: 'done' }); assert.equal(c.L.find(x => x.id === go.g).st, 2); assert.equal(c.L.find(x => x.id === go.g).jt, 'pat'); assert.equal((await J('ua1')).L[0].st, 2); assert.equal((await me('fa1')).J.length, 0); assert.equal((await J('ua1', { act: 'cancel', j: j.id }))._s, 409);
});
test('ภารกิจ: กดส่งซ้ำไม่เกิดซ้ำ · เริ่มทันที · คนติดเรื่องอื่นเข้าทีหลังเอง · ถูกแยกออกไม่ดึงกลับ · เพิ่ม/เอาคนออก · ยกเลิก', async () => {
  wipe(); await units(); await duty('ua1'); const id0 = (await say('fa2', 'เรื่องเดิม <ลับ>')).c.id; await C('ua1', { c: id0, act: 'take' }); const k = 'ab'.repeat(8); let r = await job('ua1', ['fa1', 'fa2'], { k, go: 1 }); assert.equal(r.nj, k); assert.equal(nJ(r).st, 1); await job('ua1', ['fa1'], { k }); assert.equal(cnt('qcj'), 1);
  const g = nJ(r).g; let f = await me('fa2'); assert.equal(f.c.id, id0, 'ใช้เรื่องเดิม'); assert.equal(f.c.g.id, g); const pe = await me('fa1'); assert.ok(!JSON.stringify(pe.m).includes('เรื่องเดิม'), 'ข้อความก่อนเข้าห้องไม่ถึงคนอื่น'); assert.equal(pe.c.g.m.length, 2);
  await C('ua1', { c: g, act: 'out', m: [id0] }); assert.equal((await me('fa2')).c.g, null, 'ถูกแยกออก = ไม่ดึงกลับเอง'); await C('ua1', { c: id0, act: 'done' }); assert.equal((await me('fa2')).c.g, null);
  const r2 = await job('ua1', ['fa1'], { n: 'สอง', go: 1 }), g2 = nJ(r2).g; assert.equal((await me('fa1')).c.g.id, g, 'ยังอยู่ห้องแรก'); assert.equal(nJ(r2).P[0][4], 0); await C('ua1', { c: g, act: 'done' }); assert.equal((await me('fa1')).c.g.id, g2, 'ห้องแรกปิดแล้วเข้าห้องที่สองเอง');
  await J('ua1', { act: 'ppl', j: r2.nj, m: await ppl('ua1', 'fa1', 'fa2') }); assert.equal((await me('fa2')).c.g.id, g2, 'เพิ่มคนตอนเริ่มแล้ว = เข้าห้องทันที'); assert.equal((await J('ua1', null, '?p=1')).p.find(p => p[1].includes('fa2'))[3], 'สอง');
  const r3 = await job('ua1', ['fa1', 'fa2'], { n: 'สาม' }); await J('ua1', { act: 'ppl', j: r3.nj, m: await ppl('ua1', 'fa1') }); assert.equal((await me('fa2')).J.some(x => x.n === 'สาม'), false); assert.equal((await J('ua1', { act: 'cancel', j: r3.nj }))._s, 200); assert.equal((await me('fa1')).J.some(x => x.n === 'สาม'), false);
  assert.equal((await J('fa1', { act: 'ak', j: r3.nj, v: 1 }))._s, 409); for (const b of [{ ty: 'x' }, { n: ' ' }, { t2: Date.now() }, { m: [] }, { m: ['zzz'] }]) assert.equal((await job('ua1', ['fa1'], b))._s, 400, JSON.stringify(b)); assert.equal((await job('ua1', ['fb1']))._s, 400, 'มอบหมายคนหน่วยงานอื่นไม่ได้');
});
test('ภารกิจ: สบอ.1 เห็นแค่จำนวนของหน่วยงาน · หน่วยงานอื่นไม่เห็น · สบอ.1 มอบหมายข้ามหน่วยงานได้ · 40 คน ≤50 คำสั่ง · ลบบัญชี', async () => {
  wipe(); await units(); await duty('ua1'); const r = await job('ua1', ['fa1']); let d = await J('ca'); assert.equal(d.L.length, 0); assert.deepEqual(d.ov, [[A, 1, 0]]); assert.equal((await J('ub1')).L.length, 0); assert.equal((await J('ub1')).ov, undefined); for (const k of ['ca', 'ub1']) { assert.equal((await J(k, { act: 'cancel', j: r.nj }))._s, 404); assert.equal((await J(k, { act: 'go', j: r.nj }))._s, 404) }
  const w0 = (await api('/desk/w?f=1', { tok: T.fa1 })).j.k; await J('ua1', { act: 'cancel', j: r.nj }); assert.notEqual((await api('/desk/w?f=1&k=' + w0, { tok: T.fa1 })).j.k, w0, 'ถามค้างรู้ว่าภารกิจเปลี่ยน');
  d = await job('ca', ['fa1', 'fb1'], { go: 1, ty: 'fire' }); assert.equal(nJ(d).o, ''); assert.equal(nJ(d).P.every(p => p[4] === 1), true); assert.equal((await C('ca', { c: nJ(d).g })).m.some(m => m[1] === 3), true); assert.ok(!(await ids('ua1')).includes(nJ(d).g), 'ภารกิจของ สบอ.1 ไม่โผล่ในศูนย์หน่วยงาน');
  wipe(); const db = env.DB, M = await env.LAYERS.get('meta', { type: 'json' }), U0 = JSON.stringify(M); for (let i = 0; i < 45; i++) M.users['zz' + i] = { ...M.users.fa1, d: 'คน ' + i }; await env.LAYERS.put('meta', JSON.stringify(M)); try { const p = (await J('ua1', null, '?p=1')).p.filter(x => x[1].startsWith('คน ')).map(x => x[0]); assert.equal((await job('ua1', [], { m: p }))._s, 400, 'เกิน 40 คน'); let n = 0; const ex = db.ex; db.ex = function (...a) { n++; return ex.apply(this, a) }; let z; try { z = await job('ua1', [], { m: p.slice(0, 40), go: 1, x: 'ก' }) } finally { db.ex = ex } assert.equal(z._s, 200, z.error); assert.equal(nJ(z).P.filter(q => q[4]).length, 40); assert.ok(n <= 50, 'คำสั่งฐานข้อมูล ' + n) } finally { await env.LAYERS.put('meta', U0) }
});
test('เรื่องปกปิด: เห็นเฉพาะคนในรายชื่อ ทุกทางเข้า — รายการ เปิด ภาพ สรุป CSV หมุด จำนวน ส่งต่อ ส่งเอง', async () => {
  wipe(); await units(); await duty('ua1'); const P = '/9j/' + 'A'.repeat(40), f0 = await say('fa1', 'พบรถต้องสงสัย', { p: P, la: 14.2, lo: 101.9 }), id = f0.c.id, n = f0.m[0][0]; assert.ok((await ids('ua2')).includes(id)); assert.equal((await post('/desk/c', T.ub1, { c: id, act: 'sc' })).j.L.length, 0); assert.equal((await me('fa1')).c.sc, 0); await post('/desk/c', T.fa1, { c: id, act: 'sc' }); assert.equal((await me('fa1')).c.sc, 0, 'หน้างาน/หน่วยงานอื่นปกปิดไม่ได้');
  const v0 = (await api('/desk/v/' + id, { tok: T.ua1 })).j; assert.equal(v0.sc, 0); assert.equal(v0.p.find(x => x[1].includes('ua1'))[2], 1); assert.ok(!v0.p.some(x => x[1].includes('ub1')), 'หน่วยงานอื่นไม่อยู่ในตัวเลือก'); let r = await C('ua1', { c: id, act: 'sc', v: [], w: 4 }); assert.deepEqual(r.vs.map(x => x.split(' · ')[0]), ['ชื่อ ua1']); assert.equal(r.L.find(x => x.id === id).sc, 1);
  const hid = async (k, why) => { const z = await C(k, { c: id, w: 4 }); assert.ok(!z.L.some(x => x.id === id), why + ' รายการ'); assert.equal(z.m.length, 0, why + ' ข้อความ'); assert.ok(!JSON.stringify(z).includes('ต้องสงสัย'), why + ' หมุด'); assert.equal(z.vs, undefined); for (const p of ['/desk/s/' + id + '?w=4', '/desk/p/' + n, '/desk/v/' + id]) assert.equal((await api(p, { tok: T[k] })).s, 404, why + ' ' + p); await post('/desk/c', T[k], { c: id, q: [q('แทรก')] }); await post('/desk/c', T[k], { c: id, act: 'done' }) };
  for (const k of ['ua2', 'ub1', 'ca', 'admin']) await hid(k, k); assert.equal((await me('fa1')).c.st, 0); assert.equal((await me('fa1')).m.some(m => m[4] === 'แทรก'), false);
  for (const k of ['ua1', 'ua2', 'ca']) assert.ok(!JSON.stringify((await api('/desk/x?w=4', { tok: T[k] })).j).includes('ต้องสงสัย'), 'CSV ' + k); assert.equal((await C('ca')).ov.find(x => x[0] === A)[2], 0, 'ภาพรวม สบอ.1 ไม่นับ'); assert.equal((await api('/desk/p/' + n, { tok: T.ua1 })).s, 200); assert.equal((await api('/desk/p/' + n, { tok: T.fa1 })).s, 200);
  assert.equal((await post('/desk/c', T.ua1, { c: id, act: 'up' })).s, 409); env.DB.db.exec('UPDATE qct SET st = 0, t0 = t0 - 3600000'); await api('/flags'); await C('ca'); await new Promise(z => setTimeout(z, 30)); assert.equal(env.DB.db.prepare('SELECT up FROM qct WHERE id = ?').get(id).up, 0, 'ไม่ส่งต่อเอง'); await hid('ca', 'หลังรอเกิน 10 นาที');
  r = await C('ua1', { c: id, act: 'sc', v: (await api('/desk/v/' + id, { tok: T.ua1 })).j.p.filter(x => /ua1|ca/.test(x[1])).map(x => x[0]) }); assert.ok((await ids('ca')).includes(id), 'เพิ่มเจ้าหน้าที่ สบอ.1 ได้'); assert.ok(!(await ids('cb')).includes(id)); assert.equal((await post('/desk/c', T.ua1, { c: id, act: 'sc', v: [] })).s, 400, 'เอาทุกคนออกไม่ได้');
  const f = await me('fa1'); assert.equal(f.c.sc, 1); assert.deepEqual(f.c.vs.map(x => x.split(' · ')[0]).sort(), ['ชื่อ ca', 'ชื่อ ua1']); assert.ok(f.m.some(m => /^sc:/.test(m[4]))); assert.ok(!(await api('/desk/me?w=3', { tok: T.fa1 })).j.m.some(m => /^sc:/.test(m[4]))); const L = JSON.stringify(await env.LAYERS.get('log', { type: 'json' })); assert.ok(L.includes('desk-sc')); assert.ok(!L.includes('ต้องสงสัย'));
});
test('เรื่องปกปิด: ห้อง = สมาชิกทุกคนปกปิดด้วย · เรื่องปกปิดรวมห้องธรรมดาไม่ได้ · ไม่เหลือคนเห็น = ปิดให้ แจ้งเรื่องใหม่ได้ · ภารกิจปกปิด', async () => {
  wipe(); await units(); await duty('ua1'); const a = (await say('fa1', 'หนึ่ง')).c.id, b = (await say('fa2', 'สอง')).c.id, g = (await C('ua1', { act: 'room', n: 'ห้องลับ', m: [a, b] })).nr; assert.equal((await post('/desk/c', T.ua1, { c: a, act: 'sc' })).s, 409, 'ต้องปกปิดทั้งห้อง'); await C('ua1', { c: g, act: 'sc' }); assert.deepEqual(await ids('ua2'), []); assert.deepEqual(await ids('ua1'), [a, b, g].sort());
  await say('fa1', 'ในห้อง', { g }); assert.deepEqual(await ids('ua2'), []); assert.ok(!JSON.stringify(await C('ua2')).includes('ห้องลับ')); await C('ua1', { c: g, act: 'out', m: [b] }); assert.deepEqual(await ids('ua2'), [], 'แยกออกแล้วยังปกปิด'); await C('ua1', { c: g, act: 'add', m: [b] }); assert.equal((await me('fa2')).c.g.id, g); await C('ua1', { c: g, act: 'done' });
  const x = (await say('fa1', 'ใหม่')).c.id; await C('ua1', { c: x, act: 'sc' }); const y = (await say('fa2', 'ธรรมดา')).c.id; assert.equal((await post('/desk/c', T.ua1, { act: 'room', n: 'รวม', m: [x, y] })).s, 400); await api('/users/ua1', { m: 'PUT', tok: T.admin, body: { dh: false } }); try { const f = await me('fa1'); assert.equal(f.c.st, 2, 'ไม่เหลือคนเห็น = ปิด'); const z = await say('fa1', 'ต่อ'); assert.notEqual(z.c.id, x); assert.equal(z.c.sc, 0) } finally { await api('/users/ua1', { m: 'PUT', tok: T.admin, body: { dh: true } }) }
  wipe(); await duty('ua1'); await say('fa2', 'เรื่องเปิดอยู่'); const r = await job('ua1', ['fa1', 'fa2'], { ty: 'law', n: 'ซุ่มดู', sc: 1, go: 1 }), G = nJ(r).g; assert.equal((await J('ua2')).L.length, 0); assert.deepEqual((await J('ca')).ov, []); assert.equal((await ids('ua2')).length, 1, 'เห็นเฉพาะเรื่องธรรมดา'); assert.equal((await me('fa1')).c.g.id, G); assert.equal((await me('fa1')).c.sc, 1); assert.equal((await me('fa2')).c.g, null, 'ไม่เอาแชทเดิมไปปกปิด'); assert.ok(!JSON.stringify((await J('ua2', null, '?p=1'))).includes('ซุ่มดู')); assert.ok(!JSON.stringify(await env.LAYERS.get('log', { type: 'json' })).includes('ซุ่มดู'));
});
test('เรื่องปกปิด/ภารกิจ แจ้งเตือน: ไม่มีเนื้อหาผ่าน Google · ศูนย์ได้เฉพาะคนในรายชื่อ · ภารกิจถึงผู้ได้รับมอบหมายเท่านั้น', async () => {
  wipe(); await units(); await duty('ua1'); for (const k of ['ua1', 'ua2', 'fa1', 'fa2', 'ca']) assert.equal((await pp('/desk/push', T[k], { t: TK(k), on: 1 })).s, 200, k); const id = (await say('fa1', 'ก')).c.id; await C('ua1', { c: id, act: 'sc' });
  let L = await gg(async () => { await pp('/desk/me', T.fa1, { w: 4, q: [q('รหัสลับ')] }) }); assert.equal(who(L), 'ua1'); assert.ok(!JSON.stringify(L.map(x => x.d)).includes('รหัสลับ')); L = await gg(async () => { await pp('/desk/c', T.ua1, { c: id, q: [q('ตอบลับ')] }) }); assert.equal(who(L), 'fa1'); assert.ok(!JSON.stringify(L.map(x => x.d)).includes('ตอบลับ'));
  const m = await ppl('ua1', 'fa2'); L = await gg(async () => { await pp('/desk/j', T.ua1, { act: 'new', ty: 'pat', n: 'ชื่อภารกิจ', t1: Date.now(), t2: Date.now() + H36, m }) }); assert.equal(who(L), 'fa2'); assert.match(L[0].d.t, /ภารกิจใหม่ · ลาดตระเวน/); assert.equal(L[0].d.b, 'ชื่อภารกิจ'); L = await gg(async () => { await pp('/desk/j', T.ua1, { act: 'new', ty: 'law', n: 'ชื่อปกปิด', t1: Date.now(), t2: Date.now() + H36, m, sc: 1 }) }); assert.equal(who(L), 'fa2'); assert.ok(!JSON.stringify(L.map(x => x.d)).match(/ชื่อปกปิด|ปราบปราม/));
});
/* รหัสสุ่ม (rid) เป็นเลขฐานสิบหก บังเอิญมี fa1/fa2 ได้ ~3% ต่อรอบ → ตรวจชื่อผู้ใช้ด้วย \b เท่านั้น (31 ธ.ค. 69: ล้มบน Actions หน้าเว็บฉบับใหม่ขึ้นช้า) */
test('สรุปรายเดือน: นับเรื่อง/ห้อง/ภารกิจ · หน่วยงานเห็นของตัวเอง สบอ.1 เห็นจำนวน · ไม่มีชื่อ/ข้อความ · อยู่ต่อหลังลบแชท 90 วัน · ไม่นับเรื่องปกปิด', async () => {
  wipe(); await units(); await duty('ua1'); const mon = new Date(Date.now() + 252e5).toISOString().slice(0, 7), R = async k => (await api('/desk/r?m=' + mon, { tok: T[k] })).j; const s = async (k, x, ty, o) => (await post('/desk/me', T[k], { w: 4, ty, q: [q(x, o)] })).j.c.id;
  const a = await s('fa1', 'พบช้าง', 'wild', { la: 14.21234, lo: 101.98765, ac: 5 }); await C('ua1', { c: a, act: 'done' }); const b = await s('fa1', 'ซ้ำ', 'wild', { la: 14.213, lo: 101.988 }), c = await s('fa2', 'ช่วยด้วย', 'wild'); const g = (await C('ua1', { act: 'room', n: 'ห้องช้าง', m: [b, c] })).nr; await C('ua1', { c: g, act: 'done' }); const z = await s('fa1', 'ลับสุด', 'law'); await C('ua1', { c: z, act: 'sc' }); await s('fb1', 'อื่น', 'fire'); const jb = await job('ua1', ['fa2'], { go: 1 }); await C('ua1', { c: nJ(jb).g, act: 'done' });
  let r = await R('ua1'); assert.deepEqual(r.E.map(e => [e[0], e[2], e[7]]).sort(), [['j', 'pat', 1], ['t', 'wild', 1], ['t', 'wild', 2]]); assert.equal(r.E.find(e => e[0] === 't' && e[7] === 2)[4], 14.213, 'ห้องใช้ตำแหน่งของสมาชิก'); assert.equal(r.sc, 1); assert.ok(!/ชื่อ|พบช้าง|ห้องช้าง|ลับ/.test(JSON.stringify(r))); assert.equal((await R('ua2')).sc, 0);
  const d = await R('ca'); assert.ok(d.E.every(e => e[1] === '' || e[1] === B), 'เรื่องที่ส่งถึง สบอ.1 เท่านั้น'); assert.deepEqual(d.O.filter(o => o[0] === A).map(o => o.slice(1)).sort(), [['j', 'pat', 1], ['t', 'wild', 2]]); assert.equal((await api('/desk/r?m=' + mon, { tok: T.fa1 })).s, 403); assert.equal((await api('/desk/r?m=2026-13', { tok: T.ua1 })).s, 400);
  const w = 91 * 864e5; env.DB.db.exec(`UPDATE qct SET tu = tu - ${w}; UPDATE qcj SET tu = tu - ${w}, t1 = t1 - ${w}`); await api('/flags'); await new Promise(x => setTimeout(x, 60)); assert.equal(cnt('qct'), 0); assert.equal(cnt('qcv'), 0); assert.equal(cnt('qcja'), 0); r = await R('ua1'); assert.equal(r.E.length, 3, 'สถิติยังอยู่'); assert.equal(cnt('qcz'), 4, 'ไม่เก็บเรื่องปกปิด'); assert.ok(!/ชื่อ|\bfa[12]\b/.test(JSON.stringify(env.DB.db.prepare('SELECT * FROM qcz').all())));
});
test('ลบบัญชี: หายจากภารกิจและรายชื่อผู้เห็นเรื่องปกปิด · ภารกิจที่เปิดไว้ตัดชื่อ', async () => {
  wipe(); await units(); await duty('ua1'); for (const [u, o] of [['del1', { o: A }], ['del2', { dh: true, o: A }]]) { await api('/users', { m: 'POST', tok: T.admin, body: { u, d: 'ชื่อ ' + u, p: 'password-' + u, ...o } }); T[u] = (await post('/login', null, { u, p: 'password-' + u })).j.token }
  await job('del2', ['del1', 'fa1']); const id = (await say('fa1', 'ก')).c.id; await C('del2', { c: id, act: 'sc' }); for (const u of ['del1', 'del2']) { const r = await post('/account/delete', T[u], { p: 'password-' + u }); assert.equal(r.s, 200, JSON.stringify(r.j)) } const s = JSON.stringify(['qcj', 'qcja', 'qcv'].map(t => env.DB.db.prepare('SELECT * FROM ' + t).all())); assert.ok(!/del1|del2/.test(s), s); assert.equal((await me('fa1')).J.length, 1); assert.equal((await me('fa1')).c.st, 2);
});

test('หน้าเว็บ (QJ-PURE): เวลาไทย · จุดเกิดซ้ำต้อง ≥2 วัน ประเภทเดียวกัน ≤1 กม. · ตัวเลขรายเดือน · รหัสประเภทตรงกับ Worker', () => {
  const h = HTML, a = h.indexOf('/*QJ-PURE-BEGIN*/'), b = h.indexOf('/*QJ-PURE-END*/'); assert.ok(a > 0 && b > a); const Q = new Function(h.slice(a, b) + ';return{QJTY,qjT,qjTm,qjMs,qjMn,qjRep,qjMon}')();
  const W = require('fs').readFileSync(path.join(__dirname, '..', 'worker', 'layers.mjs'), 'utf8'), m = /const QC_JT = (\{.*?\});/.exec(W); assert.deepEqual(Q.QJTY, new Function('return ' + m[1])()); assert.equal(Q.qjT('ของใหม่'), Q.QJTY.etc); assert.equal(Q.qjT('constructor'), Q.QJTY.etc);
  const n = Date.UTC(2026, 11, 30, 8), H = 36e5; assert.equal(Q.qjTm(n, n + 3 * H, n), 'วันนี้ 15:00–18:00 น.'); assert.equal(Q.qjTm(n + 10 * H, n + 40 * H, n), 'พรุ่งนี้ 01:00 น. ถึง 1 ม.ค. 07:00 น.'); assert.deepEqual(Q.qjMs(Date.UTC(2026, 11, 31, 17), 3), ['2027-01', '2026-12', '2026-11']); assert.equal(Q.qjMn('2027-01'), 'ม.ค. 2570');
  const D = 24 * H, e = (ty, d, la, lo, k = 't', du = H, np = 1) => [k, '', ty, n - d * D, la, lo, du, np], R = Q.qjRep([e('wild', 0, 14.2, 101.9), e('wild', 0, 14.2005, 101.9), e('wild', 3, 14.205, 101.901), e('fire', 5, 14.2, 101.9), e('fire', 5.1, 14.2, 101.9), e('law', 1, 14.2, 101.9), e('law', 2, 14.22, 101.9), e('help', 1, null, null), e('help', 2, null, null), e('pat', 1, 14.2, 101.9, 'j'), e('pat', 2, 14.2, 101.9, 'j')]);
  assert.equal(R.length, 1, 'ไฟวันเดียวกัน 2 คนแจ้ง · ลักลอบห่าง 2.2 กม. · ไม่มีพิกัด · ภารกิจ = ไม่นับ'); assert.deepEqual([R[0].ty, R[0].n, R[0].dy], ['wild', 3, 2]);
  const t1 = Date.UTC(2026, 11, 31, 17), t0 = Date.UTC(2026, 10, 30, 17), tp = Date.UTC(2026, 9, 31, 17), M = Q.qjMon([e('wild', 0, 14, 101, 't', 2 * H), e('fire', 1, null, null, 't', 0), e('fire', 40, 14, 101), e('fire', 70, 14, 101), e('pat', 1, 14, 101, 'j', H, 4), e('pat', 2, 14, 101, 'j', H, 3)], t0, t1, tp);
  assert.deepEqual([M.n, M.p, M.g, M.xy, M.du], [2, 1, 2, 1, 2 * H]); assert.deepEqual(M.T.map(x => x.join()).sort(), ['fire,1,1', 'wild,1,0']); assert.deepEqual(M.H, [0, 0, 2, 0]); assert.deepEqual(M.J, [['pat', 2, 7]]);
});

/* ---- นัดเวลากลับ (30 ธ.ค. 69) ---- */
const MN = 6e4, B1 = async (k, b, id = '') => { const r = b ? await post('/desk/b', T[k], b) : await api('/desk/b' + (id && '/' + id), { tok: T[k] }); return { ...r.j, _s: r.s } }, bq = (act, o = {}) => ({ k: 'b' + String(++kn).padStart(9, '0'), t: Date.now(), act, ...o }), Go = (k, o = {}) => B1(k, { nw: Date.now(), q: [bq('go', { n: 'น้ำตกห้วยใหญ่ <b>', np: 3, p: 'ก, ข', ph: '081-234 5678x', t1: Date.now() + 4 * H36, la: 14.2, lo: 101.9, ...o })] });
const due = (min, set = '') => env.DB.db.exec('UPDATE qcb SET t1 = ' + (Date.now() - min * MN) + ', te = te - ' + 9 * H36 + ', t0 = t0 - ' + 9 * H36 + set + ' WHERE st = 0'), row = () => env.DB.db.prepare('SELECT * FROM qcb ORDER BY rowid DESC LIMIT 1').get(), poll = (k, o = {}) => gg(async () => { await api('/desk/c?w=4', { tok: T[k], e: eP() }) }, o);

test('นัดเวลากลับ: ออก → ศูนย์เห็น → รายงานตัว → เลื่อน → กลับ · ส่งซ้ำไม่ซ้ำ · ไม่ส่งชื่อผู้ใช้ออก · เบอร์โทรหายเมื่อกลับ', async () => {
  wipe(); await units(); const g = { k: 'rt', n: '', p: [[101.9, 14.2], [101.92, 14.22]] }; let r = await Go('fa1', { j: g }); assert.equal(r._s, 200, r.error); assert.equal(r.B.n, 'น้ำตกห้วยใหญ่ <b>'); assert.deepEqual([r.B.np, r.B.ph, r.B.o, r.B.st, r.B.la0], [3, '081-234 5678', A, 0, 14.2]); assert.deepEqual(r.B.j.p, g.p);
  assert.equal((await me('fa1')).B.id, r.B.id); assert.equal((await me('fa1')).bk, 1); assert.equal((await me('fa2')).B, null); const c0 = await C('ua1'); assert.equal(c0.bk, 1);
  let L = await B1('ua1'); assert.equal(L.L.length, 1); assert.ok(!/"u"|"fa1"/.test(JSON.stringify(L))); const id = r.B.id, k = r.B.k; assert.ok(!('j' in L.L[0])); const d = await B1('ua1', null, id); assert.deepEqual(d.r.j.p, g.p); assert.deepEqual(d.l.map(x => x[1]), ['go']);
  const w0 = (await api('/desk/w?d=1', { tok: T.ua1 })).j.k, f0 = (await api('/desk/w?f=1', { tok: T.fa1 })).j.k, ok = bq('ok', { b: k, la: 14.21, lo: 101.91 }); await B1('fa1', { q: [ok] }); await B1('fa1', { q: [ok] }); assert.equal(cnt('qcbl'), 2, 'ส่งซ้ำ = ครั้งเดียว'); assert.notEqual((await api('/desk/w?d=1&k=' + w0, { tok: T.ua1 })).j.k, w0); assert.notEqual((await api('/desk/w?f=1&k=' + f0, { tok: T.fa1 })).j.k, f0); assert.notEqual((await C('ua1')).bl, c0.bl);
  const t1 = Date.now() + 7 * H36; r = await B1('fa1', { q: [bq('ext', { b: k, t1 })] }); assert.equal(r.B.t1, t1); assert.equal(r.B.la, 14.21); assert.equal((await Go('fa1')).dup, 1, 'ยังไม่กลับ = เปิดซ้อนไม่ได้'); assert.equal(cnt('qcb'), 1);
  r = await B1('fa1', { q: [bq('back', { b: k })] }); assert.equal(r.B.st, 1); assert.equal(r.B.ph, ''); L = await B1('ua1'); assert.equal(L.L[0].st, 1, 'กลับแล้ววันนี้ยังอยู่ในรายการ'); assert.equal((await B1('fa1', { q: [bq('ok', { b: k })] })).B.st, 1); assert.equal((await Go('fa1')).B.st, 0, 'ออกรอบใหม่ได้');
});

test('นัดเวลากลับ สิทธิ์: หน่วยงานอื่นไม่เห็น · สบอ.1 เห็นจำนวน จนส่งต่อ · หน่วยงานไม่มีศูนย์ = ถึง สบอ.1 · หน้างานเรียกฝั่งศูนย์ไม่ได้', async () => {
  wipe(); await units(); const id = (await Go('fa1')).B.id; for (const k of ['ca', 'ub1']) { const l = await B1(k); assert.equal(l.L.length, 0); assert.equal((await B1(k, null, id))._s, 404); assert.equal((await B1(k, { b: id, act: 'back' }))._s, 404); assert.deepEqual(l.ov, k === 'ca' ? [[A, 1, 0]] : undefined) }
  assert.equal((await B1('fa2'))._s, 403); assert.equal((await B1('fa1', { b: id, act: 'back' }))._s, 403); assert.equal((await api('/desk/b')).s, 401); await B1('ua1', { b: id, act: 'up' }); assert.equal((await B1('ca')).L.length, 1); assert.deepEqual((await B1('ca')).ov, []); assert.equal((await B1('ca', { b: id, act: 'up' }))._s, 403);
  const z = await Go('fc1'); assert.equal(z.B.o, ''); assert.equal((await B1('ca')).L.length, 2); assert.equal((await B1('ub1')).L.length, 0);
});

test('นัดเวลากลับ เตือน: ก่อน 15 นาที → เจ้าตัว · ถึงเวลา → ศูนย์+เจ้าตัว · ซ้ำทุกขั้นครั้งเดียว · ไม่มีคนเฝ้า/30 นาทีไม่มีใครตาม → สบอ.1 · กำลังตาม = เงียบ · รายงานตัวแล้วบอกศูนย์ · ข้อความไม่มีชื่อ/เบอร์', async () => {
  await alive(); wipe(); await units(); await reg('ca', 'cb'); for (const k of ['ua1', 'fa1']) assert.equal((await pp('/desk/push', T[k], { t: TK(k), on: 1 })).s, 200); await duty('ua1'); const b = (await Go('fa1')).B; assert.equal((await poll('ua1')).length, 0);
  due(-10); let L = await poll('ua1'); assert.equal(who(L), 'fa1'); assert.match(L[0].d.t, /^อีก 10 นาที/); assert.match(L[0].d.u, /[?]qc=back$/); assert.equal((await poll('ua1')).length, 0, 'เตือนก่อนครั้งเดียว');
  due(1); L = await poll('ua1'); assert.equal(who(L), 'fa1,ua1'); const s = L.find(x => x.tok.includes('ua1')).d; assert.equal(s.u.split('?')[1], 'qc=bk' + b.id); assert.match(s.u, /[?]qc=[A-Za-z0-9]{1,40}$/, 'แอปรับเฉพาะตัวอักษรกับตัวเลข'); assert.ok(!/ชื่อ|081|14\.2/.test(JSON.stringify(L))); assert.match(s.b, /น้ำตกห้วยใหญ่/); assert.equal((await poll('ua1')).length, 0);
  due(16); assert.equal(who(await poll('ua1')), 'ua1'); assert.equal((await B1('ca')).L.length, 0); due(31); assert.equal(who(await poll('ua1')), 'ca,cb,ua1', '30 นาทีไม่มีใครตาม = สบอ.1 ด้วย'); assert.equal((await B1('ca')).L[0].up, 1); assert.deepEqual((await B1('ua1', null, b.id)).l.map(x => x[1] + x[3]).filter(x => x[0] !== 'g'), ['a1', 'a2', 'a3', 'upa']);
  await B1('ua1', { b: b.id, act: 'ak' }); due(65); assert.equal((await poll('ua1')).length, 0, 'กำลังตาม = เงียบ'); assert.equal(row().na, 4); env.DB.db.exec('UPDATE qcb SET akt = akt - ' + 61 * MN); due(95); assert.equal(who(await poll('ua1')), 'ca,cb,ua1', 'ครบ 60 นาทียังไม่จบ = เตือนต่อ');
  L = await gg(async () => { const r = await api('/desk/b', { m: 'POST', tok: T.fa1, body: { q: [bq('ok', { b: b.k })] }, e: eP() }); assert.ok(r.j.B.t1 > Date.now() + 50 * MN, 'รายงานตัวหลังเลยเวลา = ให้อีก 1 ชม.'); assert.equal(r.j.B.na, 0) }); assert.equal(who(L), 'ca,cb,ua1'); assert.match(L[0].d.t, /ปลอดภัยดี/); assert.equal((await poll('ua1')).length, 0);
  await duty('ua1', 0); due(0.1); assert.equal(who(await poll('ca')), 'ca,cb,fa1,ua1'); L = await gg(async () => { await api('/desk/b', { m: 'POST', tok: T.ca, body: { b: b.id, act: 'back', x: 'radio' }, e: eP() }) }); assert.equal(who(L), 'fa1'); assert.equal((await me('fa1')).B.bb, 'ชื่อ ca'); assert.equal((await poll('ua1')).length, 0, 'ปิดแล้วไม่เตือน');
  wipe(); await Go('fb1'); due(1); await poll('ca'); assert.equal(row().up > 0, true, 'หน่วยงานไม่มีคนเฝ้าตอนถึงเวลา = สบอ.1 เห็นทันที');
});

test('นัดเวลากลับ คิวค้างจากป่า: ออก–กลับหลายรอบในชุดเดียว ไม่เตือนย้อนหลัง · เวลาที่ศูนย์ตั้งใหม่กว่าไม่ถูกทับ · นาฬิกาเครื่องเพี้ยน · ค่าเพี้ยนไม่ทำคิวค้าง', async () => {
  wipe(); await units(); const n = Date.now(), g1 = bq('go', { n: 'หนึ่ง', t: n - 6 * H36, t1: n - 3 * H36 }), g2 = bq('go', { n: 'สอง', t: n - H36, t1: n + H36 }); let r = await B1('fa1', { nw: n, q: [g1, bq('ok', { b: g1.k, t: n - 4 * H36 }), bq('back', { b: g1.k, t: n - 3.5 * H36 }), g2] }); assert.equal(r.B.n, 'สอง'); assert.equal(cnt('qcb'), 2); await C('ua1'); assert.equal(env.DB.db.prepare('SELECT SUM(na) AS s FROM qcb').get().s, 0);
  const t2 = n + 2 * H36; assert.equal((await B1('ua1', { b: r.B.id, act: 'ext', t1: t2, x: 'radio' }))._s, 200); r = await B1('fa1', { nw: n, q: [bq('ext', { b: g2.k, t: n - 30 * MN, t1: n + 9 * H36 })] }); assert.equal(r.B.t1, t2); for (const t1 of [n - H36, n + 20 * 864e5, 'x']) assert.equal((await B1('ua1', { b: r.B.id, act: 'ext', t1 }))._s, 400);
  wipe(); const dv = Date.now() + 3 * H36; r = await B1('fa1', { nw: dv, q: [bq('go', { n: 'เร็ว 3 ชม.', t: dv, t1: dv + 2 * H36 })] }); assert.ok(Math.abs(r.B.t1 - (Date.now() + 2 * H36)) < 5e3); assert.ok(Math.abs(r.B.t0 - Date.now()) < 5e3);
  wipe(); r = await B1('fa1', { q: [null, { k: 'x' }, bq('ok'), bq('zz'), bq('go', { n: ' ', t: 'x', t1: 'y', la: 99, lo: 1, np: -4, j: { k: 'rt', p: 'x' } })] }); assert.equal(r._s, 200); assert.deepEqual([r.B.n, r.B.np, r.B.la, r.B.j], ['ไม่ได้ระบุสถานที่', 1, null, null]);
});

test('นัดเวลากลับ: ≤50 คำสั่งต่อคำขอ (เลยเวลาพร้อมกัน 30 คน) · ล้างหลัง 90 วัน · ลบบัญชี = ลบของตัวเอง ตัดชื่อเจ้าหน้าที่', async () => {
  await alive(); wipe(); await units(); const n = Date.now(), P = env.DB.db.prepare("INSERT INTO qcb (id, k, u, d, o, n, t0, t1, te, tl, tu) VALUES (?, ?, ?, 'ก', ?, 'x', ?, ?, ?, ?, ?)"); for (let i = 0; i < 30; i++) P.run('b' + i, 'k' + i, 'zz' + i, A, n - 9e7, n - 4 * MN, n - 9e7, n - 9e7, n);
  let c = 0; const ex = env.DB.ex; env.DB.ex = function (...a) { c++; return ex.apply(this, a) }; try { for (const p of ['/desk/c?w=4', '/flags']) { c = 0; await api(p, { tok: T.ca }); assert.ok(c <= 50, p + ' ใช้ ' + c + ' คำสั่ง') } } finally { delete env.DB.ex } assert.ok(env.DB.db.prepare('SELECT COUNT(*) AS n FROM qcb WHERE na > 0').get().n >= 10);
  wipe(); const b = (await Go('fa2')).B; env.DB.db.exec("UPDATE qcb SET st = 1, t1 = 1, tc = " + (n - 89 * 864e5)); await api('/flags'); assert.equal(cnt('qcb'), 1); env.DB.db.exec("UPDATE qcb SET tl = 1, tc = " + (n - 91 * 864e5)); await api('/flags'); assert.equal(cnt('qcb'), 0); assert.equal(cnt('qcbl'), 0); assert.ok(b);
  wipe(); await units(); for (const [u, o] of [['del1', { o: A }], ['del2', { dh: true, o: A }]]) { await api('/users', { m: 'POST', tok: T.admin, body: { u, d: 'ชื่อ ' + u, p: 'password-' + u, ...o } }); T[u] = (await post('/login', null, { u, p: 'password-' + u })).j.token } const m = (await Go('fa1')).B; assert.equal((await Go('del1'))._s, 200); assert.equal((await B1('del2', { b: m.id, act: 'ak' }))._s, 200); assert.equal(cnt('qcb'), 2); for (const u of ['del1', 'del2']) { const r = await post('/account/delete', T[u], { p: 'password-' + u }); assert.equal(r.s, 200, JSON.stringify(r.j)) } assert.equal(cnt('qcb'), 1); const s = JSON.stringify(['qcb', 'qcbl'].map(t => env.DB.db.prepare('SELECT * FROM ' + t).all())); assert.ok(!/del1|del2/.test(s), s); assert.equal((await me('fa1')).B.id, m.id, 'รอบของคนอื่นยังอยู่');
});

test('หน้าเว็บ (QB-PURE): ขั้นเตือนตรงกับ Worker · เวลาไทย · คิวที่ยังไม่ส่งทับของเซิร์ฟเวอร์ · เส้นไม่เกิน 100 จุด', () => {
  const h = HTML, a = h.indexOf('/*QB-PURE-BEGIN*/'), b = h.indexOf('/*QB-PURE-END*/'); assert.ok(a > 0 && b > a); const Q = new Function(h.slice(a, b) + ';return{qbStage,qbW,qbH,qbApply,qbTrk}')(), W = require('fs').readFileSync(path.join(__dirname, '..', 'worker', 'layers.mjs'), 'utf8'), m = /const QB_PRE = .*qbStage = .*;/.exec(W); assert.ok(m, 'ไม่พบ qbStage ใน Worker'); const w = new Function(m[0] + ';return qbStage')();
  for (let l = -20; l < 600; l++) assert.equal(Q.qbStage(l * MN), w(l * MN), 'นาทีที่ ' + l);
  const n = Date.UTC(2026, 11, 31, 8); assert.equal(Q.qbW(n, n), 'วันนี้ 15:00 น.'); assert.equal(Q.qbW(n + 9 * H36, n, 1), 'พรุ่งนี้ 00:00 น.'); assert.equal(Q.qbW(n - 24 * H36, n), 'เมื่อวาน 15:00 น.'); assert.equal(Q.qbW(n + 72 * H36, n), '3 ม.ค. 15:00 น.'); assert.equal(Q.qbH(n + 1, 2), n + 2 * H36 + 5 * MN);
  const B = { k: 'a', n: 'ก', t1: 9, tl: 1, st: 0 }; assert.equal(Q.qbApply(null, []), null); assert.equal(Q.qbApply({ ...B, st: 1 }, []), null); assert.deepEqual(Q.qbApply(B, [{ act: 'ext', b: 'a', t: 5, t1: 20 }]), { ...B, t1: 20, tl: 5 }); assert.equal(B.t1, 9, 'ไม่แก้ของเดิม'); assert.equal(Q.qbApply(B, [{ act: 'back', b: 'a', t: 5 }]), null); assert.equal(Q.qbApply(B, [{ act: 'back', b: 'อื่น', t: 5 }]).k, 'a'); const r = Q.qbApply(B, [{ act: 'back', b: 'a', t: 5 }, { act: 'go', k: 'c', n: 'ข', np: 2, t: 6, t1: 30 }]); assert.deepEqual([r.k, r.t0, r.t1, r.np], ['c', 6, 30, 2]);
  assert.deepEqual(Q.qbTrk([[101.1234567, 14.2, 300], [102, 14]], (c, x) => { assert.equal(x, 100); return c }), { k: 'rt', n: '', p: [[101.12346, 14.2], [102, 14]] }); assert.equal(Q.qbTrk([[1, 1]], c => c), null);
});
