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
// 4 ธ.ค. 69: ชื่อผู้ใช้ = "ชื่อ นามสกุล" จริง (ไม่ตั้งเอง) · ตำแหน่งจากรายการ · หน่วยงานจากรายการหรือพิมพ์เอง
const REQ = (fn, ln, o = {}) => ({ fn, ln, pos: 'ข้าราชการ', o: 'สถานีควบคุมไฟป่าทับลาน', p: 'pass-' + ln + '-x', ct: '08x-xxx-xxxx', nt: 'ขอใช้บันทึกผลตรวจสอบ', ...o });
test.before(async () => {
  W = (await import(pathToFileURL(path.join(__dirname, '..', 'worker', 'layers.mjs')).href)).default;
  kv = new KV(); env = { LAYERS: kv, ADMIN_PASS: 'admin-secret-pass' };
  ADM = (await api('/login', { m: 'POST', body: { u: 'admin', p: 'admin-secret-pass' } })).j.token;
});

test('ส่งคำขอไม่ต้องล็อกอิน · ตรวจค่า · ชื่อผู้ใช้ = ชื่อ นามสกุล · ไม่มีรหัสผ่านใน KV แบบข้อความ', async () => {
  const bad = [[{ fn: '' }, 'ชื่อและนามสกุล'], [{ ln: ' ' }, 'ชื่อและนามสกุล'], [{ fn: 'นาย สมชาย' }, 'ตัวอักษร'], [{ fn: 'abc1' }, 'ตัวอักษร'], [{ ln: '<b>' }, 'ตัวอักษร'],
    [{ pos: 'ผู้อำนวยการ' }, 'ตำแหน่ง'], [{ pos: undefined }, 'ตำแหน่ง'], [{ o: ' ' }, 'หน่วยงาน'], [{ p: 'short' }, '8 ตัว']];
  for (const [o, msg] of bad) { const r = await api('/signup', { m: 'POST', body: REQ('สมชาย', 'ใจดี', o) }); assert.ok(r.s >= 400, JSON.stringify(o)); assert.match(r.j.error, new RegExp(msg)) }
  assert.equal((await api('/signup', { m: 'POST', body: '{' })).s, 400);
  assert.equal((await api('/signup', { m: 'POST', body: 'x'.repeat(3000) })).s, 413);
  const r = await api('/signup', { m: 'POST', body: REQ(' Somchai ', 'Jaidee', { p: 'pass-somchai-x', o: '  อบต.  หนองสาหร่าย ', pos: 'บุคคลภายนอกช่วยปฏิบัติงานฯ' }) }); assert.equal(r.s, 200, r.t); assert.deepEqual(r.j, { ok: true });
  const raw = kv.m.get('sgn'), q = JSON.parse(raw)[0]; assert.ok(!raw.includes('pass-somchai-x'), 'ไม่เก็บรหัสผ่านแบบข้อความ');
  assert.equal(q.u, 'somchai jaidee', 'ชื่อผู้ใช้ = ชื่อ นามสกุล ตัวเล็ก'); assert.equal(q.d, 'Somchai Jaidee'); assert.equal(q.o, 'อบต. หนองสาหร่าย'); assert.equal(q.pos, 'บุคคลภายนอกช่วยปฏิบัติงานฯ');
  const dup = await api('/signup', { m: 'POST', body: REQ('SOMCHAI', 'jaidee') }); assert.equal(dup.s, 409); assert.match(dup.j.error, /รออนุมัติ/);
  const lg = (await api('/log', { tok: ADM })).j.log.find(e => e.a === 'sgn'); assert.equal(lg.id, 'somchai jaidee'); assert.match(lg.x, /บุคคลภายนอก/); assert.ok(!JSON.stringify(lg).includes('pass-'));
});

test('ผู้ดูแลเท่านั้นที่ดูคำขอได้ · คำตอบไม่มีแฮช/เกลือ', async () => {
  assert.equal((await api('/signup')).s, 401);
  const g = await api('/signup', { tok: ADM }); assert.equal(g.s, 200); assert.equal(g.j.req.length, 1);
  const q = g.j.req[0]; assert.deepEqual(Object.keys(q).sort(), ['c', 'ct', 'd', 'id', 'nt', 'o', 'pos', 'u']);
  assert.equal((await api('/layers', { tok: ADM })).j.sgn, 1, 'GET /layers ของผู้ดูแลบอกจำนวนคำขอ');
  assert.equal((await api('/layers')).j.sgn, undefined, 'คนทั่วไปไม่เห็นจำนวน');
  assert.equal((await api('/sys', { tok: ADM })).j.sgn, 1);
});

test('อนุมัติ: เข้าสู่ระบบด้วย "ชื่อ นามสกุล" + รหัสที่ผู้ขอตั้ง · ตำแหน่ง/หน่วยงานติดบัญชี · ผู้ใช้ทั่วไปอนุมัติไม่ได้', async () => {
  const gid = (await api('/groups', { m: 'POST', tok: ADM, body: { n: 'สถานีฯ ทับลาน' } })).j.group.id;
  const id = (await api('/signup', { tok: ADM })).j.req[0].id;
  assert.equal((await api('/signup/' + id, { m: 'POST', body: {} })).s, 401);
  const r = await api('/signup/' + id, { m: 'POST', tok: ADM, body: { g: [gid, 'nope'], d: 'สมชาย (ทับลาน)' } }); assert.equal(r.s, 200, r.t);
  assert.deepEqual(r.j.user.g, [gid]); assert.equal(r.j.user.d, 'สมชาย (ทับลาน)'); assert.equal(r.j.user.a, false); assert.equal(r.j.user.pos, 'บุคคลภายนอกช่วยปฏิบัติงานฯ'); assert.equal(r.j.user.o, 'อบต. หนองสาหร่าย');
  const L = await api('/login', { m: 'POST', body: { u: '  SOMCHAI   Jaidee ', p: 'pass-somchai-x' } }); assert.equal(L.s, 200, L.t); assert.deepEqual(L.j.user.g, [gid]); assert.equal(L.j.user.u, 'somchai jaidee');
  assert.equal((await api('/signup/' + id, { tok: L.j.token, m: 'DELETE' })).s, 403);
  assert.equal((await api('/signup', { tok: ADM })).j.req.length, 0, 'อนุมัติแล้วหายจากรายการ');
  assert.equal((await api('/signup/' + id, { m: 'POST', tok: ADM, body: {} })).s, 404);
  const again = await api('/signup', { m: 'POST', body: REQ('Somchai', 'Jaidee') }); assert.equal(again.s, 409, 'ชื่อที่เป็นผู้ใช้แล้วขอซ้ำไม่ได้'); assert.match(again.j.error, /มีบัญชีชื่อนี้แล้ว/);
  assert.equal((await api('/log', { tok: ADM })).j.log.find(e => e.a === 'user-add').x, 'อนุมัติคำขอ');
});

test('ชื่อภาษาไทย: อนุมัติ · เข้าสู่ระบบ · ผู้ดูแลแก้/ลบผ่าน /users/<ชื่อเข้ารหัส URL>', async () => {
  assert.equal((await api('/signup', { m: 'POST', body: REQ('สมหญิง', 'ใจงาม', { o: 'อุทยานแห่งชาติเขาใหญ่', pos: 'พนักงานจ้างเหมา' }) })).s, 200);
  const q = (await api('/signup', { tok: ADM })).j.req.find(x => x.u === 'สมหญิง ใจงาม'); assert.ok(q);
  assert.equal((await api('/signup/' + q.id, { m: 'POST', tok: ADM, body: {} })).s, 200);
  const L = await api('/login', { m: 'POST', body: { u: 'สมหญิง  ใจงาม', p: 'pass-ใจงาม-x' } }); assert.equal(L.s, 200, L.t);
  const e = encodeURIComponent('สมหญิง ใจงาม');
  const u = await api('/users/' + e, { m: 'PUT', tok: ADM, body: { d: 'สมหญิง (เขาใหญ่)' } }); assert.equal(u.s, 200, u.t); assert.equal(u.j.user.d, 'สมหญิง (เขาใหญ่)');
  assert.equal((await api('/users/' + e, { m: 'DELETE', tok: ADM })).s, 200);
  assert.equal((await api('/login', { m: 'POST', body: { u: 'สมหญิง ใจงาม', p: 'pass-ใจงาม-x' } })).s, 401);
});

test('ปฏิเสธ · ชื่อถูกใช้ระหว่างรอ = อนุมัติไม่ได้ (409)', async () => {
  await api('/signup', { m: 'POST', body: REQ('มานี', 'มีนา') });
  await api('/signup', { m: 'POST', body: REQ('ปิติ', 'ชูใจ') });
  const L = (await api('/signup', { tok: ADM })).j.req, a = L.find(x => x.u === 'มานี มีนา'), b = L.find(x => x.u === 'ปิติ ชูใจ');
  assert.equal((await api('/signup/' + a.id, { m: 'DELETE', tok: ADM })).s, 200);
  assert.equal((await api('/login', { m: 'POST', body: { u: 'มานี มีนา', p: 'pass-มีนา-x' } })).s, 401, 'ปฏิเสธแล้วเข้าไม่ได้');
  assert.equal((await api('/log', { tok: ADM })).j.log[0].a, 'sgn-no');
  const M = JSON.parse(kv.m.get('meta')); M.users['ปิติ ชูใจ'] = { d: 'x', s: 'AA', h: 'x', g: [], v: 'v1' }; kv.m.set('meta', JSON.stringify(M));
  assert.equal((await api('/signup/' + b.id, { m: 'POST', tok: ADM, body: {} })).s, 409);
  await api('/signup/' + b.id, { m: 'DELETE', tok: ADM });
});

test('จำกัด 3 คำขอ/ชม./IP · คำขอผิดไม่นับ', async () => {
  const ip = '192.0.2.7';
  await api('/signup', { m: 'POST', ip, body: REQ('ผิด', 'ผิด', { pos: 'x' }) });
  for (const n of ['หนึ่ง', 'สอง', 'สาม']) assert.equal((await api('/signup', { m: 'POST', ip, body: REQ('ไอพี', n) })).s, 200);
  const r = await api('/signup', { m: 'POST', ip, body: REQ('ไอพี', 'สี่') }); assert.equal(r.s, 429); assert.match(r.j.error, /1 ชั่วโมง/);
  assert.equal([...kv.ttl.entries()].find(([k]) => k.startsWith('sq:'))[1], 3600);
  assert.equal((await api('/signup', { m: 'POST', body: REQ('ไอพี', 'สี่') })).s, 200, 'IP อื่นส่งได้');
});

test('เต็ม 30 รายการ = 429 · เก่ากว่า 30 วันหาย · สวิตช์ sgn', async () => {
  const L = JSON.parse(kv.m.get('sgn')); while (L.length < 30) L.push({ ...L[0], id: 'f' + L.length, u: 'fill' + L.length });
  kv.m.set('sgn', JSON.stringify(L));
  assert.equal((await api('/signup', { m: 'POST', body: REQ('ช้า', 'หนึ่ง') })).s, 429);
  L.forEach(r => { r.c -= 31 * 864e5 }); kv.m.set('sgn', JSON.stringify(L));
  assert.equal((await api('/signup', { tok: ADM })).j.req.length, 0);
  assert.equal((await api('/signup', { m: 'POST', body: REQ('ช้า', 'หนึ่ง') })).s, 200);
  const f = await api('/flags', { m: 'PUT', tok: ADM, body: { sgn: false } }); assert.equal(f.j.flags.sgn, false);
  const r = await api('/signup', { m: 'POST', body: REQ('ช้า', 'สอง') }); assert.equal(r.s, 403); assert.match(r.j.error, /ปิดรับคำขอบัญชี/);
  assert.equal((await api('/signup', { tok: ADM })).s, 200, 'ปิดรับแล้วผู้ดูแลยังดู/อนุมัติคำขอเดิมได้');
  await api('/flags', { m: 'PUT', tok: ADM, body: { sgn: true } });
});

// SG แจ้งผู้ดูแล (4 ธ.ค. 69): GET /flags สาธารณะมีแค่ {n, last} → lib/flags ส่งต่อใน flags.json → health.sgnMsg
test('GET /flags มี req {n, last} ไม่มีชื่อ/ติดต่อ · lib/flags ส่ง req ต่อ', async () => {
  const f = await api('/flags'); assert.equal(f.s, 200); assert.deepEqual(Object.keys(f.j.req).sort(), ['last', 'n']); assert.ok(f.j.req.n >= 1 && f.j.req.last > 0);
  assert.ok(!/pass-|สถานีควบคุม|08x|jaidee|ใจงาม/i.test(f.t), 'ไม่มีข้อมูลผู้ขอใน /flags');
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
test('รายการตำแหน่ง/กติกาชื่อในฟอร์ม (index.html lz-ul) ตรงกับ Worker', () => {
  const fs = require('fs'), h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), w = fs.readFileSync(path.join(__dirname, '..', 'worker', 'layers.mjs'), 'utf8');
  const arr = (s, re) => JSON.parse(s.match(re)[1].replace(/'/g, '"'));
  assert.deepEqual(arr(h, /RQPOS=(\[[^\]]*\])/), arr(w, /SG_POS = (\[[^\]]*\])/));
  const rx = s => new Function('return ' + s)(), a = rx(h.match(/RQNM=(\/\^.*?\$\/),/)[1]), b = rx(w.match(/SG_NM = (\/\^.*?\$\/),/)[1]);
  for (const s of ['สมชาย', 'ใจดี', 'Somchai', "O'Neil", 'ณัฐ-พล', 'นาย สมชาย', 'abc1', '๑๒', '', '<b>', 'ก'.repeat(40), 'ก'.repeat(41), '.ก']) assert.equal(a.test(s), b.test(s), 'กติกาชื่อไม่ตรงกัน: ' + s);
  assert.ok(/value="_">อื่นๆ \(พิมพ์เอง\)/.test(h), 'หน่วยงานมีตัวเลือกอื่นๆ');
});

test('5 ธ.ค. 69: ผู้ขอตั้งชื่อผู้ใช้เอง (ใช้เข้าสู่ระบบ) · ชื่อในรายงาน = ชื่อ นามสกุลจริง · ชื่อผู้ใช้ซ้ำ/ผิดรูปแบบ = ปฏิเสธ · RQU หน้าเว็บ = USER_RE', async () => {
  const bad = await api('/signup', { m: 'POST', body: REQ('วิชัย', 'ทดลอง', { u: 'วิชัย' }) }); assert.equal(bad.s, 400); assert.match(bad.j.error, /a-z 0-9/);
  assert.equal((await api('/signup', { m: 'POST', body: REQ('วิชัย', 'ทดลอง', { u: 'ab' }) })).s, 400, 'สั้นกว่า 3 ตัว');
  const r = await api('/signup', { m: 'POST', body: REQ('วิชัย', 'ทดลอง', { u: ' Wichai.T ', p: 'pass-wichai-x' }) }); assert.equal(r.s, 200, r.t);
  const dup = await api('/signup', { m: 'POST', body: REQ('มานี', 'มีนา', { u: 'wichai.t' }) }); assert.equal(dup.s, 409); assert.match(dup.j.error, /ชื่อผู้ใช้นี้มีคำขอรออนุมัติ/);
  const admTaken = await api('/signup', { m: 'POST', body: REQ('มานี', 'มีนา', { u: 'admin' }) }); assert.equal(admTaken.s, 409); assert.match(admTaken.j.error, /ชื่อผู้ใช้นี้มีคนใช้แล้ว/);
  const q = (await api('/signup', { tok: ADM })).j.req.find(x => x.u === 'wichai.t'); assert.ok(q, 'ชื่อผู้ใช้ตัวเล็ก ตัดช่องว่าง'); assert.equal(q.d, 'วิชัย ทดลอง');
  assert.equal((await api('/signup/' + q.id, { m: 'POST', tok: ADM, body: { g: [] } })).s, 200);
  const lg = await api('/login', { m: 'POST', body: { u: 'Wichai.T', p: 'pass-wichai-x' } }); assert.equal(lg.s, 200, lg.t); assert.equal(lg.j.user.u, 'wichai.t'); assert.equal(lg.j.user.d, 'วิชัย ทดลอง', 'ชื่อที่แสดง (by.d ในรายงาน) = ชื่อจริง');
  assert.equal((await api('/login', { m: 'POST', body: { u: 'วิชัย ทดลอง', p: 'pass-wichai-x' } })).s, 401, 'เข้าด้วยชื่อจริงไม่ได้ ใช้ชื่อผู้ใช้เท่านั้น');
  const fs = require('fs'), h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), w = fs.readFileSync(path.join(__dirname, '..', 'worker', 'layers.mjs'), 'utf8');
  assert.equal(h.match(/RQU=(\/\^.*?\$\/),/)[1], w.match(/const USER_RE = (\/\^[^;]*\$\/);/)[1], 'RQU = USER_RE');
});

// DA (19 ธ.ค. 69) ลบบัญชีตัวเอง — เงื่อนไขลบบัญชีของ Google Play
const mk = async (u, p = 'pass-delete-1') => { const r = await api('/users', { m: 'POST', tok: ADM, body: { u, p, d: 'ชื่อจริง ' + u } }); assert.equal(r.s, 200, r.t); return (await api('/login', { m: 'POST', body: { u, p } })).j.token };
test('DA ลบบัญชี: รายงานคงอยู่แต่ไม่มีตัวตน · ของคนอื่นไม่ถูกแตะ · token/ล็อกอินเดิมใช้ไม่ได้ · ชื่อหายจาก KV', async () => {
  const a = await mk('da.one'), b = await mk('da.two');
  const post = (tok, o) => api('/reports', { m: 'POST', tok, body: { res: 'fire', kd: 'fd', rn: 'ผู้รายงานจริง', rt: '0812345678', tm: 'หมูสี|ปากช่อง', rai: 5, tn: Date.now(), ...o } });
  const r1 = (await post(a)).j.report, r2 = (await post(b, { rn: 'คนที่สอง', rt: '0899999999' })).j.report;
  assert.equal((await api('/reports/' + r1.id + '?fy=' + r1.fy, { m: 'PUT', tok: a, body: { rai: 7 } })).s, 200);
  assert.equal((await api('/account/delete', { m: 'POST', tok: a, body: {} })).s, 400, 'ไม่ใส่รหัสผ่าน');
  assert.equal((await api('/account/delete', { m: 'POST', tok: a, body: { p: 'ผิด' } })).s, 403);
  assert.equal((await api('/me', { tok: a })).j.user.u, 'da.one', 'รหัสผิด = บัญชียังอยู่');
  const d = await api('/account/delete', { m: 'POST', tok: a, body: { p: 'pass-delete-1', u: 'da.two' } }); assert.equal(d.s, 200, d.t); assert.equal(d.j.reports, 1);
  assert.equal((await api('/me', { tok: a })).j.user, null); assert.equal((await api('/login', { m: 'POST', body: { u: 'da.one', p: 'pass-delete-1' } })).s, 401);
  assert.equal((await api('/me', { tok: b })).j.user.u, 'da.two', 'มี token = ลบได้เฉพาะบัญชีตัวเอง ไม่ใช่ u ใน body');
  const L = (await api('/reports?fy=' + r1.fy, { tok: ADM })).j.reports, x = L.find(r => r.id === r1.id), y = L.find(r => r.id === r2.id);
  assert.equal(x.rai, 7); assert.equal(x.tm, 'หมูสี|ปากช่อง'); assert.equal(x.by.u, ''); assert.equal(x.ed.u, ''); assert.ok(!x.rn && !('rt' in x));
  assert.equal(y.by.u, 'da.two'); assert.equal(y.rn, 'คนที่สอง'); assert.equal(y.rt, '0899999999');
  for (const [k, v] of kv.m) if (!k.startsWith('f:')) assert.ok(!v.includes('da.one') && !v.includes('ผู้รายงานจริง'), 'ยังมีข้อมูลผู้ใช้ใน ' + k);
  assert.equal((await api('/log', { tok: ADM })).j.log[0].a, 'acct-del');
});

test('DA ลบจากหน้าเว็บ (ไม่มี token) · คำขอที่รออนุมัติ · ผู้ดูแลหลักลบไม่ได้ · ใส่ผิด 8 ครั้งล็อก', async () => {
  await mk('da.web'); assert.equal((await api('/account/delete', { m: 'POST', body: { u: ' DA.Web ', p: 'pass-delete-1' } })).s, 200);
  assert.ok(!(await api('/users', { tok: ADM })).j.users.some(u => u.u === 'da.web'));
  assert.equal((await api('/signup', { m: 'POST', body: REQ('รอ', 'อนุมัติ', { u: 'da.wait', p: 'pass-wait-1' }) })).s, 200);
  assert.equal((await api('/account/delete', { m: 'POST', body: { u: 'da.wait', p: 'pass-wait-1' } })).s, 200);
  assert.ok(!(await api('/signup', { tok: ADM })).j.req.some(r => r.u === 'da.wait'));
  assert.equal((await api('/account/delete', { m: 'POST', body: { u: 'admin', p: 'admin-secret-pass' } })).s, 403);
  await mk('da.lock'); for (let i = 0; i < 8; i++) assert.equal((await api('/account/delete', { m: 'POST', body: { u: 'da.lock', p: 'x' } })).s, 401);
  assert.equal((await api('/account/delete', { m: 'POST', body: { u: 'da.lock', p: 'pass-delete-1' } })).s, 429);
});
