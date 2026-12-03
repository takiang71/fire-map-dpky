// SG (3 ธ.ค. 69) คำขอบัญชี: worker/layers.mjs POST/GET/DELETE /signup กับ KV จำลอง — ไม่ต่อเน็ต
//  · ส่งคำขอไม่ต้องล็อกอิน · ตรวจค่า · ชื่อซ้ำ (ผู้ใช้/คำขอ) · จำกัด 3 ครั้ง/ชม./IP · เต็ม 30 รายการ · สวิตช์ flags.sgn
//  · ผู้ดูแลเห็น/อนุมัติ (ล็อกอินด้วยรหัสที่ผู้ขอตั้ง + กลุ่ม) /ปฏิเสธ · ผู้ใช้ทั่วไป 403 · ไม่มีรหัสผ่าน/แฮชในคำตอบและบันทึก · คำขอเก่ากว่า 30 วันหาย
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), { pathToFileURL } = require('url');
class KV {
  constructor() { this.m = new Map(); this.ttl = new Map() }
  async get(k, o) { const v = this.m.get(k); if (v == null) return null; const t = o && (typeof o === 'string' ? o : o.type); return t === 'json' ? JSON.parse(v) : v }
  async put(k, v, o) { this.m.set(k, typeof v === 'string' ? v : String(v)); if (o && o.expirationTtl) this.ttl.set(k, o.expirationTtl) }
  async delete(k) { this.m.delete(k) }
  async list({ prefix = '' } = {}) { return { keys: [...this.m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true } }
}
let W, kv, env, ADM, IP = 1;
const api = async (p, { m = 'GET', tok, body, ip } = {}) => {
  const h = { 'cf-connecting-ip': ip || '10.0.0.' + (IP++) }; if (tok) h.authorization = 'Bearer ' + tok;
  const r = await W.fetch(new Request('https://x.test' + p, { method: m, headers: h, body: body == null ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env);
  const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch { }
  return { s: r.status, j, t };
};
const REQ = (u, o = {}) => ({ u, p: 'pass-' + u + '-x', d: 'ชื่อ ' + u, o: 'สถานีควบคุมไฟป่าทับลาน', ct: '08x-xxx-xxxx', nt: 'ขอใช้บันทึกผลตรวจสอบ', ...o });
test.before(async () => {
  W = (await import(pathToFileURL(path.join(__dirname, '..', 'worker', 'layers.mjs')).href)).default;
  kv = new KV(); env = { LAYERS: kv, ADMIN_PASS: 'admin-secret-pass' };
  ADM = (await api('/login', { m: 'POST', body: { u: 'admin', p: 'admin-secret-pass' } })).j.token;
});

test('ส่งคำขอไม่ต้องล็อกอิน · ตรวจค่า · ไม่มีรหัสผ่านใน KV แบบข้อความ', async () => {
  const bad = [[{ d: '' }, 'ชื่อ'], [{ o: ' ' }, 'หน่วยงาน'], [{ u: 'AB' }, 'ชื่อผู้ใช้'], [{ u: 'ไทย' }, 'ชื่อผู้ใช้'], [{ p: 'short' }, '8 ตัว'], [{ u: 'admin' }, 'มีชื่อผู้ใช้นี้แล้ว']];
  for (const [o, msg] of bad) { const r = await api('/signup', { m: 'POST', body: REQ('somchai', o) }); assert.ok(r.s >= 400, JSON.stringify(o)); assert.match(r.j.error, new RegExp(msg)) }
  assert.equal((await api('/signup', { m: 'POST', body: '{' })).s, 400);
  assert.equal((await api('/signup', { m: 'POST', body: 'x'.repeat(3000) })).s, 413);
  const r = await api('/signup', { m: 'POST', body: REQ('Somchai', { p: 'pass-somchai-x' }) }); assert.equal(r.s, 200, r.t); assert.deepEqual(r.j, { ok: true });
  const raw = kv.m.get('sgn'); assert.ok(!raw.includes('pass-somchai-x'), 'ไม่เก็บรหัสผ่านแบบข้อความ'); assert.equal(JSON.parse(raw)[0].u, 'somchai', 'ชื่อผู้ใช้เป็นตัวเล็ก');
  const dup = await api('/signup', { m: 'POST', body: REQ('somchai') }); assert.equal(dup.s, 409); assert.match(dup.j.error, /รออนุมัติ/);
  const lg = (await api('/log', { tok: ADM })).j.log.find(e => e.a === 'sgn'); assert.equal(lg.id, 'somchai'); assert.ok(!JSON.stringify(lg).includes('pass-'));
});

test('ผู้ดูแลเท่านั้นที่ดูคำขอได้ · คำตอบไม่มีแฮช/เกลือ', async () => {
  assert.equal((await api('/signup')).s, 401);
  const g = await api('/signup', { tok: ADM }); assert.equal(g.s, 200); assert.equal(g.j.req.length, 1);
  const q = g.j.req[0]; assert.deepEqual(Object.keys(q).sort(), ['c', 'ct', 'd', 'id', 'nt', 'o', 'u']);
  assert.equal(q.o, 'สถานีควบคุมไฟป่าทับลาน');
  assert.equal((await api('/layers', { tok: ADM })).j.sgn, 1, 'GET /layers ของผู้ดูแลบอกจำนวนคำขอ');
  assert.equal((await api('/layers')).j.sgn, undefined, 'คนทั่วไปไม่เห็นจำนวน');
  assert.equal((await api('/sys', { tok: ADM })).j.sgn, 1);
});

test('อนุมัติ: บัญชีใช้รหัสที่ผู้ขอตั้ง + กลุ่ม/ชื่อที่ผู้ดูแลเลือก · ผู้ใช้ทั่วไปอนุมัติไม่ได้', async () => {
  const gid = (await api('/groups', { m: 'POST', tok: ADM, body: { n: 'สถานีฯ ทับลาน' } })).j.group.id;
  const id = (await api('/signup', { tok: ADM })).j.req[0].id;
  assert.equal((await api('/signup/' + id, { m: 'POST', body: {} })).s, 401);
  const r = await api('/signup/' + id, { m: 'POST', tok: ADM, body: { g: [gid, 'nope'], d: 'สมชาย (ทับลาน)' } }); assert.equal(r.s, 200, r.t);
  assert.deepEqual(r.j.user.g, [gid]); assert.equal(r.j.user.d, 'สมชาย (ทับลาน)'); assert.equal(r.j.user.a, false);
  const L = await api('/login', { m: 'POST', body: { u: 'somchai', p: 'pass-somchai-x' } }); assert.equal(L.s, 200, L.t); assert.deepEqual(L.j.user.g, [gid]);
  assert.equal((await api('/signup/' + id, { tok: L.j.token, m: 'DELETE' })).s, 403);
  assert.equal((await api('/signup', { tok: ADM })).j.req.length, 0, 'อนุมัติแล้วหายจากรายการ');
  assert.equal((await api('/signup/' + id, { m: 'POST', tok: ADM, body: {} })).s, 404);
  assert.equal((await api('/signup', { m: 'POST', body: REQ('somchai') })).s, 409, 'ชื่อที่เป็นผู้ใช้แล้วขอซ้ำไม่ได้');
  assert.equal((await api('/log', { tok: ADM })).j.log.find(e => e.a === 'user-add').x, 'อนุมัติคำขอ');
});

test('ปฏิเสธ · ชื่อถูกใช้ระหว่างรอ = อนุมัติไม่ได้ (409)', async () => {
  await api('/signup', { m: 'POST', body: REQ('somying') });
  await api('/signup', { m: 'POST', body: REQ('dup.user') });
  const L = (await api('/signup', { tok: ADM })).j.req, a = L.find(x => x.u === 'somying'), b = L.find(x => x.u === 'dup.user');
  assert.equal((await api('/signup/' + a.id, { m: 'DELETE', tok: ADM })).s, 200);
  assert.equal((await api('/login', { m: 'POST', body: { u: 'somying', p: 'pass-somying-x' } })).s, 401, 'ปฏิเสธแล้วเข้าไม่ได้');
  assert.equal((await api('/log', { tok: ADM })).j.log[0].a, 'sgn-no');
  await api('/users', { m: 'POST', tok: ADM, body: { u: 'dup.user', p: 'another-pass' } });
  assert.equal((await api('/signup/' + b.id, { m: 'POST', tok: ADM, body: {} })).s, 409);
  await api('/signup/' + b.id, { m: 'DELETE', tok: ADM });
});

test('จำกัด 3 คำขอ/ชม./IP · คำขอผิดไม่นับ', async () => {
  const ip = '192.0.2.7';
  await api('/signup', { m: 'POST', ip, body: REQ('x', { u: 'zz' }) });
  for (const u of ['ip1', 'ip2', 'ip3']) assert.equal((await api('/signup', { m: 'POST', ip, body: REQ(u) })).s, 200);
  const r = await api('/signup', { m: 'POST', ip, body: REQ('ip4') }); assert.equal(r.s, 429); assert.match(r.j.error, /1 ชั่วโมง/);
  assert.equal([...kv.ttl.entries()].find(([k]) => k.startsWith('sq:'))[1], 3600);
  assert.equal((await api('/signup', { m: 'POST', body: REQ('ip4') })).s, 200, 'IP อื่นส่งได้');
});

test('เต็ม 30 รายการ = 429 · เก่ากว่า 30 วันหาย · สวิตช์ sgn', async () => {
  const L = JSON.parse(kv.m.get('sgn')); while (L.length < 30) L.push({ ...L[0], id: 'f' + L.length, u: 'fill' + L.length });
  kv.m.set('sgn', JSON.stringify(L));
  assert.equal((await api('/signup', { m: 'POST', body: REQ('late1') })).s, 429);
  L.forEach(r => { r.c -= 31 * 864e5 }); kv.m.set('sgn', JSON.stringify(L));
  assert.equal((await api('/signup', { tok: ADM })).j.req.length, 0);
  assert.equal((await api('/signup', { m: 'POST', body: REQ('late1') })).s, 200);
  const f = await api('/flags', { m: 'PUT', tok: ADM, body: { sgn: false } }); assert.equal(f.j.flags.sgn, false);
  const r = await api('/signup', { m: 'POST', body: REQ('late2') }); assert.equal(r.s, 403); assert.match(r.j.error, /ปิดรับคำขอบัญชี/);
  assert.equal((await api('/signup', { tok: ADM })).s, 200, 'ปิดรับแล้วผู้ดูแลยังดู/อนุมัติคำขอเดิมได้');
  await api('/flags', { m: 'PUT', tok: ADM, body: { sgn: true } });
});

// SG แจ้งผู้ดูแล (4 ธ.ค. 69): GET /flags สาธารณะมีแค่ {n, last} → lib/flags ส่งต่อใน flags.json → health.sgnMsg
test('GET /flags มี req {n, last} ไม่มีชื่อ/ติดต่อ · lib/flags ส่ง req ต่อ', async () => {
  const f = await api('/flags'); assert.equal(f.s, 200); assert.deepEqual(Object.keys(f.j.req).sort(), ['last', 'n']); assert.ok(f.j.req.n >= 1 && f.j.req.last > 0);
  assert.ok(!/pass-|สถานีควบคุม|08x/.test(f.t), 'ไม่มีข้อมูลผู้ขอใน /flags');
  const { fetchFlags } = require('../scripts/lib/flags'), g = global.fetch;
  global.fetch = async () => new Response(JSON.stringify(f.j), { status: 200 });
  try { const F = await fetchFlags({ api: 'https://x.test', site: 'https://y.test/' }); assert.deepEqual(F.req, f.j.req); assert.equal(F.src, 'worker') } finally { global.fetch = g }
});
test('health.sgnMsg: ใหม่ = แจ้งทันที · ค้าง = เตือนทุก 24 ชม. · ไม่มีคำขอ = ไม่แจ้ง', () => {
  const { sgnMsg } = require('../scripts/health.js'), H = 36e5, t = Date.UTC(2026, 11, 4, 3);
  assert.equal(sgnMsg(null, {}, t), null); assert.equal(sgnMsg({ n: 0, last: 0 }, {}, t), null);
  const m = sgnMsg({ n: 2, last: t - H }, undefined, t); assert.match(m, /คำขอบัญชีผู้ใช้ใหม่/); assert.match(m, /2 รายการ/); assert.match(m, /แท็บ ผู้ใช้/);
  assert.equal(sgnMsg({ n: 2, last: t - H }, { t: t - H, a: t - 2 * H }, t), null, 'แจ้งแล้ว ยังไม่ครบ 24 ชม.');
  assert.match(sgnMsg({ n: 2, last: t - H }, { t: t - H, a: t - 25 * H }, t), /ยังมีคำขอ/);
  assert.match(sgnMsg({ n: 3, last: t }, { t: t - H, a: t - 2 * H }, t), /ใหม่/, 'มีคำขอใหม่กว่าที่แจ้ง');
});
