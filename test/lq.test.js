// LQ รายงานดับไฟจากกลุ่ม LINE → รอตรวจ → บันทึก (22 ธ.ค. 69) — docs/arch/line-report.md
//  · lqParse/lqWarn (โค้ดจริงจากบล็อก lz-fd) กับรายงานจริง 6 ฉบับ (fixtures/line_reports.json ตัดชื่อคนและรายละเอียดด้านความมั่นคงออกแล้ว)
//  · บอต: ตัดชื่อ/เบอร์, คัดเฉพาะรายงาน, เงียบในกลุ่มรายงาน, ยกเลิกข้อความ = ลบ · Worker: สิทธิ์, กันบันทึกซ้ำ, ครบทุกจุด = หายจากรายการ
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const { grab, load, ROOT } = require('./helpers.cjs'), { utmToLL } = require('../scripts/lib/tiff'), { admIndex } = require('../scripts/lib/burnsum');
const src = grab(/(const LQMO=[\s\S]*?)\/\* จุดความร้อนวันเดียวกัน/), F = load(src, ['lqParse', 'lqWarn', 'LQCS', 'lqForm']), MSG = require('./fixtures/line_reports.json');
const conv = (z, e, n) => utmToLL(e, n, z), T = Date.parse('2026-12-22T12:00:00Z'), P = MSG.map(x => F.lqParse(x, T, conv)), imp = f => import(pathToFileURL(path.join(ROOT, 'worker', f)).href);
class KV { constructor() { this.m = new Map(); this.o = new Map() } async get(k, o) { const v = this.m.get(k); return v == null ? null : o && (o.type || o) === 'json' ? JSON.parse(v) : v } async put(k, v, o = {}) { this.m.set(k, v); this.o.set(k, o) } async delete(k) { this.m.delete(k) } async list({ prefix = '' } = {}) { return { keys: [...this.m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name, metadata: (this.o.get(name) || {}).metadata })), list_complete: true } } }

test('lqParse: รายงานจริง 6 ฉบับ (พิกัดซ้ำในข้อความเดียว = จุดเดียว)', () => {
  assert.deepEqual(P.map(p => p.length), [1, 1, 1, 1, 1, 1]);
  const g = P.map(([p]) => [p.dt, p.tn, p.ta, p.te, p.res, p.rai, p.cs, p.crew, p.moo, p.e, p.n]);
  assert.deepEqual(g, [
    ['2026-11-27', '13:41', '', '', 'none', '', '', '', '10', 191311, 1610548],
    ['2026-12-13', '', '', '', 'out', '5', 'เผาไร่', '', '', 222619, 1585983],
    ['2026-12-21', '', '', '', 'fire', '', 'ไฟข้ามเขตจากประเทศเพื่อนบ้าน', '', '', 276756, 1567321],
    ['2026-12-21', '14:51', '15:31', '17:40', 'out', '15', 'ไม่ทราบสาเหตุ', '3', '10', 291744, 1588116],
    ['2026-12-22', '14:51', '15:31', '', 'fire', '', 'ไฟข้ามเขตจากประเทศเพื่อนบ้าน', '7', '9', 267795, 1581550],
    ['2026-12-22', '14:40', '15:20', '16:25', 'out', '50', 'เก็บหาของป่า', '6', '10', 277079, 1567135]]);
  assert.deepEqual(P.map(([p]) => p.ag), ['อุทยานแห่งชาติทับลาน', 'สถานีควบคุมไฟป่าทับลาน', ...Array(4).fill('อุทยานแห่งชาติตาพระยา')]);
  assert.deepEqual(P.map(([p]) => p.pl), ['บ้านป่ามะพร้าว', '', 'เส้นทางลงจากหลักเขต 28', 'ป่าด้านทิศใต้บ้านสายตรี 6ใต้', 'เส้นทางลงจากหลักเขต 28', 'ป่าด้านทิศใต้บ้านสันติสุข']);
  assert.deepEqual(P.map(([p]) => p.un), [[], [], [['หน่วยพิทักษ์ฯ ตย.1 (ทัพไทย)', ''], ['สถานีฯไฟป่าตาพระยา-ปางสีดา', ''], ['ตชด.', '']], [['หน่วยพิทักษ์ฯ ตย.3 (อ่างเมฆา)', '3']],
    [['หน่วยพิทักษ์ฯ ตย.1 (ทัพไทย)', '2'], ['สถานีฯไฟป่าตาพระยา-ปางสีดา', '3'], ['ตชด.', '2']], [['หน่วยพิทักษ์ฯ ตย.2 (โนนดินแดง)', '4'], ['ชุดผลักดันช้างป่า', '2']]]);
  assert.deepEqual(F.lqParse('อุทยานแห่งชาติตาพระยา จนท.ตชด จุด 02  2นาย เข้าตรวจสอบไฟ', T, conv)[0].un, [['ตชด.', '2']]); assert.equal(P[2][0].rp, '');
});
test('lqWarn: จับพิกัดสลับกัน 2 ฉบับ + เวลาคัดลอกจากคนละวัน · ฉบับที่ถูกต้องไม่เตือน', () => {
  const a = admIndex(), all = P.flat(), W = all.map(p => F.lqWarn(p, all, a, T));
  assert.deepEqual(W.slice(0, 3), [[], [], []]); assert.match(W[3].join(), /^เวลารับแจ้งและเวลาเข้าถึงซ้ำ/);
  assert.match(W[4][0], /พิกัดอยู่ใน ต\.สำโรงใหม่.*เขียน ต\.ทัพไทย.*สลับพิกัด/); assert.match(W[5][0], /พิกัดอยู่ใน ต\.ทัพไทย.*สลับพิกัด/);
});
test('lqParse: เลขไทย · ปีสองหลัก · องศาทศนิยม · หลายจุดแยกผล/ไร่ · ไม่มีโซน/วันที่/พิกัด', () => {
  const [a] = F.lqParse('วันที่ ๕ ม.ค. ๗๐ ไฟไหม้ป่า พิกัด ๔๘P ๒๒๒๖๑๙ ๑๕๘๕๙๘๓ ดับไฟได้เรียบร้อย เสียหาย ๒ ไร่ ๒ งาน', T, conv);
  assert.deepEqual([a.dt, a.e, a.res, a.rai], ['2027-01-05', 222619, 'out', '2.5']);
  const m = F.lqParse('วันที่ 5/1/2570 จุดที่ 1 พิกัด 48P 222619E 1585983N สถานะดับแล้ว พื้นที่ไหม้ 5 ไร่\nจุดที่ 2 พิกัด 48P 230000E 1590000N ยังไม่ดับ พื้นที่ไหม้ 1,200 ไร่', T, conv);
  assert.deepEqual(m.map(p => [p.dt, p.res, p.rai]), [['2027-01-05', 'out', '5'], ['2027-01-05', 'fire', '1200']]);
  const [d] = F.lqParse('พบไฟไหม้ 14.33197, 102.42847', T, conv); assert.deepEqual([d.la, d.lo, d.dg, d.dt], [14.33197, 102.42847, true, '2026-12-22']);
  assert.equal(F.lqParse('พิกัด E 755000 N 1590000 ไฟ', T, conv)[0].z, 47); assert.equal(F.lqParse('ไฟไหม้', T, conv)[0].la, null);
});
test('หน่วยร่วม: แถว ↔ ข้อความ un ไปกลับได้ · ข้อความเดิมที่ไม่มีจำนวน · จุลภาคในชื่อ · UTM ที่พิมพ์', () => {
  const G = load(grab(/(function fdUtm[\s\S]*?)\nfunction fdMiss/), ['fdUnS', 'fdUnP', 'fdUtm'], { GIO: { utmFwd: z => ({ inv: (e, n) => conv(z, e, n) }) } });
  const L = [['หน่วยพิทักษ์ฯ ตย.2 (โนนดินแดง)', '4'], ['ชุดผลักดันช้างป่า', '2']], s = G.fdUnS(L); assert.equal(s, 'หน่วยพิทักษ์ฯ ตย.2 (โนนดินแดง) 4 คน, ชุดผลักดันช้างป่า 2 คน'); assert.deepEqual(G.fdUnP(s), L);
  assert.deepEqual(G.fdUnP('อส.อส บ้านคลองตาหมื่น, อบต.บุพราหมณ์'), [['อส.อส บ้านคลองตาหมื่น', ''], ['อบต.บุพราหมณ์', '']]); assert.deepEqual(G.fdUnP('-'), [['-', '']]); assert.equal(G.fdUnS([['', '3'], ['ก,ข', '']]), 'ก ข');
  const p = G.fdUtm('48', '0277079', '1 567 135'); assert.ok(Math.abs(p[0] - 102.93464) < 1e-4 && Math.abs(p[1] - 14.1666) < 1e-4); assert.equal(G.fdUtm('48', '27707', '1567135'), null); assert.equal(G.fdUtm('48', '277079', '9567135'), null);
});
test('LQCS: ชื่อสาเหตุทุกตัวมีใน fxdata (ดัชนีเดียวกับฟอร์ม)', () => {
  const cs = JSON.parse(grab(/<script[^>]*id="fxdata"[^>]*>([\s\S]*?)<\/script>/)).cs; for (const [, n] of F.LQCS) assert.ok(cs.includes(n), n);
});
test('บอต: ตัดชื่อ/เบอร์ ไม่แตะพิกัด จำนวนนาย และชื่อสถานที่', async () => {
  const { repClean, isRep } = await imp('line-webhook.mjs'), c = s => repClean(s);
  assert.equal(c('นายสมชาย ใจดี\nหัวหน้าอุทยาน'), '[ชื่อ]\nหัวหน้าอุทยาน'); assert.equal(c('ร.ต.อ.สมชาย ใจดี โทร 081-234-5678'), '[ชื่อ] โทร [เบอร์โทร]'); assert.equal(c('นางสาวสมหญิง ดีงาม'), '[ชื่อ]');
  for (const s of ['รวมจำนวน 7 นาย เข้าตรวจสอบ', 'อ.นางรอง จ.บุรีรัมย์', 'ต.ลำนางรอง', '48P 0276756 E 1567321 N', '48P 0 267795 E 1581550 N']) assert.equal(c(s), s);
  for (const m of MSG) { assert.equal(c(m), m); assert.ok(isRep(m)) }
  assert.ok(!isRep('สรุป')); assert.ok(!isRep('วันนี้ฝากทุกหน่วยเฝ้าระวังไฟป่าด้วยนะครับ อากาศแห้งมาก ลมแรง ขอบคุณทุกท่านที่ช่วยกันดูแลพื้นที่'));
});
test('บอต: กลุ่มรายงาน = เก็บเงียบๆ ไม่เรียก LINE API · กลุ่มอื่น = ไม่เก็บ · ยกเลิกข้อความ = ลบ', async () => {
  const W = await imp('line-webhook.mjs'), q = new KV(), env = { LINEQ: q, LINE_REPORT_GROUPS: 'Cx, Crep', LINE_TOKEN: 't' }, FE = globalThis.fetch; let n = 0; globalThis.fetch = async u => { if (/line\.me/.test(u)) n++; return new Response('{}') }; /* flags.json (สวิตช์ x-lq) อ่านได้ */
  const ev = (g, id, text) => ({ type: 'message', timestamp: T, replyToken: 'r', source: { type: 'group', groupId: g }, message: { id, type: 'text', text } });
  try {
    await W.handle(env, ev('Crep', '11', MSG[3] + '\nนายทดสอบ ระบบ 0812345678')); await W.handle(env, ev('Crep', '12', 'สรุป')); await W.handle(env, { type: 'join', source: { groupId: 'Crep' } }); await W.handle(env, ev('Cother', '13', MSG[3]));
    assert.equal(n, 0); assert.deepEqual([...q.m.keys()], ['q:11']); assert.ok(!/ทดสอบ|0812345678/.test(q.m.get('q:11'))); assert.equal(q.o.get('q:11').expirationTtl, 2592000);
    await W.handle(env, { type: 'unsend', source: { groupId: 'Crep' }, unsend: { messageId: '11' } }); assert.equal(q.m.size, 0);
  } finally { globalThis.fetch = FE }
});
test('บอต: หลังบ้านสั่งหยุดอ่าน (x-lq ใน flags.json) = ไม่เก็บใหม่ แต่ยกเลิกข้อความยังลบ · เปิดคืน/อ่านไม่ได้ = เก็บ', async () => {
  const W = await imp('line-webhook.mjs'), q = new KV(), env = { LINEQ: q, LINE_REPORT_GROUPS: 'Crep', LINE_TOKEN: 't', SITE_URL: 'https://x.test/' }, FE = globalThis.fetch, U = []; let hl = ['x-lq', 'topo'];
  globalThis.fetch = async u => { U.push(String(u)); if (!hl) throw Error('net'); return new Response(JSON.stringify({ flags: { hl } })) };
  const ev = id => ({ type: 'message', timestamp: T, replyToken: 'r', source: { type: 'group', groupId: 'Crep' }, message: { id, type: 'text', text: MSG[3] } });
  try {
    q.m.set('q:9', '{}'); await W.handle(env, ev('21')); assert.deepEqual([...q.m.keys()], ['q:9']); assert.ok(U.length === 1 && U[0].startsWith('https://x.test/flags.json'));
    await W.handle(env, { type: 'unsend', unsend: { messageId: '9' }, source: { type: 'group', groupId: 'Crep' } }); assert.equal(q.m.size, 0);
    hl = ['x-fzrp']; await W.handle(env, ev('22')); hl = null; await W.handle(env, ev('23')); assert.deepEqual([...q.m.keys()], ['q:22', 'q:23']);
  } finally { globalThis.fetch = FE }
});
test('คีย์สวิตช์ x-* ผ่านตัวกรอง flags.hl ของ Worker เดิม (ไม่ต้องวาง layers.mjs ใหม่) และชื่อตรงกันทุกที่', () => {
  const L = fs.readFileSync(path.join(ROOT, 'worker/layers.mjs'), 'utf8'), re = eval(/HL_RE = (\/.*?\/)/.exec(L)[1]), H = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const k of ['x-fzrp', 'x-lq']) { assert.ok(re.test(k), k); assert.ok(H.includes(`name="sy-x" value="${k}"`), k); assert.ok(H.includes(`syX('${k.slice(2)}')`), k) }
});
test('Worker fire-layers: สิทธิ์ · ยืนยันทีละจุด · กันบันทึกซ้ำ · ครบแล้วหายจากรายการ', async () => {
  const W = (await imp('layers.mjs')).default, kv = new KV(), q = new KV(), env = { LAYERS: kv, LINEQ: q, ADMIN_PASS: 'admin-secret-pass' };
  const api = async (p, m = 'GET', tok, b) => { const r = await W.fetch(new Request('https://x.test' + p, { method: m, headers: tok ? { authorization: 'Bearer ' + tok } : {}, body: b && JSON.stringify(b) }), env); return { s: r.status, j: await r.json() } };
  const A = (await api('/login', 'POST', null, { u: 'admin', p: 'admin-secret-pass' })).j.token, G = (await api('/groups', 'POST', A, { n: 'ผู้ตรวจรายงาน LINE' })).j.group.id;
  for (const [u, g] of [['chk1', [G]], ['usr1', []]]) assert.equal((await api('/users', 'POST', A, { u, p: 'password-1', d: u, g })).s, 200);
  const C = (await api('/login', 'POST', null, { u: 'chk1', p: 'password-1' })).j.token, U = (await api('/login', 'POST', null, { u: 'usr1', p: 'password-1' })).j.token;
  await q.put('q:11', JSON.stringify({ id: '11', t: T, x: 'a' })); await q.put('q:12', JSON.stringify({ id: '12', t: T + 1, x: 'b' }));
  assert.deepEqual([(await api('/lineq')).s, (await api('/lineq', 'GET', U)).s], [401, 403]); assert.deepEqual((await api('/lineq', 'GET', C)).j.items.map(i => i.id), ['12', '11']);
  const rep = (tok, k) => api('/reports', 'POST', tok, { kd: 'fd', res: 'fire', pos: [102.9, 14.1, 0], tn: T, lq: { id: '11', k, n: 2 } });
  assert.equal((await rep(U, 0)).s, 403); const r0 = await rep(C, 0); assert.equal(r0.s, 200); assert.equal((await rep(A, 0)).s, 409);
  assert.equal((await api('/reports')).j.reports.length >= 0, true); assert.deepEqual((await api('/lineq', 'GET', C)).j.items.find(i => i.id === '11').d, [0]);
  const r1 = r0.j.report; assert.equal((await api(`/reports/${r1.id}?fy=${r1.fy}`, 'PUT', C, { res: 'out', rai: 5, lq: { id: '11', k: 1, n: 2 } })).j.report.res, 'out');
  assert.deepEqual((await api('/lineq', 'GET', C)).j.items.map(i => i.id), ['12']); assert.equal((await api('/reports?fy=' + r1.fy)).j.reports.length, 1, 'อัปเดต ≠ เพิ่มครั้งใหม่ · ที่ปฏิเสธไม่ถูกบันทึก');
  assert.equal((await api('/lineq/12', 'DELETE', C)).s, 200); assert.equal((await api('/lineq', 'GET', C)).j.items.length, 0);
  delete env.LINEQ; assert.equal((await api('/lineq', 'GET', A)).s, 503); assert.equal((await api('/reports', 'POST', A, { kd: 'fd', res: 'out', tn: T })).s, 200, 'ฟอร์มปกติไม่ต้องมี LINEQ');
});

test('lqDn (1 ม.ค. 70): มีในตารางกรมฯ แล้ว = ไม่ต้องขึ้นเว็บ · ไฟนอกป่าอนุรักษ์/พิกัดน่าจะผิด/ไกลกว่า 1 กม. = ให้คนตัดสิน · ไม่มีในตาราง = รอตรวจตามปกติ', () => {
  const G = load(grab(/(function xtNear\([\s\S]*?)\n(?:\/\*|function)/) + '\n' + grab(/(function lqDn\([\s\S]*?)\nconst lqRows/), ['lqDn']), day = s => Date.parse(s + 'T00:00:00Z') / 864e5;
  const TL = 'อุทยานแห่งชาติทับลาน', A = { d: day('2026-12-29'), t: 149, la: 14.29739, lo: 102.51767, xy: 0, tm: 'สระตะเคียน', ar: TL, rai: 12 }, p = (dt, la, lo, o) => ({ dt, la, lo, tbs: [], res: 'out', ...o }), D = (q, o = {}, R = [A]) => G.lqDn(q, R, o);
  const s = D(p('2026-12-29', 14.299, 102.518)); assert.ok(s.y && s.near && s.km < .3 && s.r === A); assert.ok(D(p('2026-12-30', 14.299, 102.518)).y, 'รายงานข้ามวัน');
  assert.equal(D(p('2026-12-31', 14.299, 102.518)), null, '2 วัน'); assert.equal(D(p('2026-12-29', 14.5, 102.518)), null, 'ไกล 22 กม. = เหตุใหม่'); assert.equal(D(p('2026-12-29', 14.299, 102.518, { res: 'none' })), null, 'ไม่พบไฟ');
  const f = D(p('2026-12-29', 14.315, 102.518)); assert.ok(f && !f.y && !f.near && f.km > 1 && f.km < 3, '~2 กม. = อาจใช่');
  const o = D(p('2026-12-29', 14.299, 102.518), { out: true }); assert.ok(o.near && !o.y, 'LINE อยู่นอกเขต แต่แถวกรมฯ อยู่ในเขต = ไม่ซ่อนเอง'); assert.ok(D(p('2026-12-29', 14.299, 102.518), { out: true }, [{ ...A, ar: 'นอกพื้นที่อนุรักษ์' }]).y);
  const w = D(p('2026-12-29', 14.299, 102.518), { sw: true }); assert.ok(w.near && !w.y && w.sw, 'พิกัดไม่ตรงตำบลที่เขียน = ไม่ซ่อนเอง');
  const n = D(p('2026-12-29', null, null, { tbs: ['สระตะเคียน'] })); assert.ok(n && !n.y && n.km === null, 'ไม่มีพิกัด ตำบลเดียวกัน'); assert.equal(D(p('2026-12-29', null, null)), null);
  assert.ok(!D(p('2026-12-29', 14.299, 102.518, { tbs: ['สระตะเคียน'] }), {}, [{ ...A, xy: 2, la: 0, lo: 0 }]).y, 'แถวกรมฯ พิกัดใช้ไม่ได้');
  const B = { ...A, la: 14.305 }; assert.equal(D(p('2026-12-29', 14.3049, 102.51767), {}, [A, B]).r, B, 'เลือกแถวที่ใกล้สุด');
});
test('lqNum เรียก lqCnt ผ่านสตับ (lzCall ตรงใช้ไม่ได้เมื่อ lz-fd โหลดแล้ว — บั๊กที่ check_site จับได้ 1 ม.ค. 70)', () => {
  const H = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); assert.ok(H.includes("function lqCnt(...a){return lzCall('fd','lqCnt',a)}")); assert.equal(H.split("lzCall('fd','lqCnt'").length, 2);
});
test('ข้อความที่มาในหมายเหตุ (lqUse) ตรงกับที่ lnK อ่าน ทั้งหน้าเว็บและ fxrows.js', () => {
  const H = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), L = load(grab(/(function lnK\(r\)[^\n]*)/), ['lnK']).lnK, FX = require('../scripts/lib/fxrows').lnK;
  const m = /src='(จากรายงานกลุ่ม LINE) '\+vfTime\(r\.it\.t\)\+\(x\?'([^']+)':''\)/.exec(H); assert.ok(m);
  for (const f of [L, FX]) { assert.equal(f({ note: 'ก · ' + m[1] + ' 1 ม.ค.' }), 1); assert.equal(f({ note: m[1] + ' 1 ม.ค.' + m[2] }), 2); assert.equal(f({ note: 'บันทึกเอง' }), 0); assert.equal(f({}), 0) }
});
test('ช่องติ๊กผู้ช่วยตรวจ LINE ในหลังบ้านใช้ชื่อกลุ่มเดียวกับ Worker', () => {
  const w = require('fs').readFileSync(path.join(ROOT, 'worker', 'layers.mjs'), 'utf8');
  assert.equal(grab(/const UALQ='([^']+)'/), /LQ_GRP = '([^']+)'/.exec(w)[1]);
});

test('แบบฟอร์มข้อความ (docs/line-form*.txt): บอตรับ + แยกครบทุกช่อง · ช่องว่างไม่เดา · ค่าที่พิมพ์ต่างกัน', async () => {
  const fs = require('fs'), rd = f => fs.readFileSync(path.join(ROOT, 'docs', f), 'utf8').replace(/\r/g, ''), X = rd('line-form-example.txt'), B = rd('line-form.txt'), { repClean, isRep } = await imp('line-webhook.mjs'), NOW = Date.parse('2027-01-16T00:00:00Z');
  assert.ok(isRep(X)); const c = repClean(X); assert.ok(!/สมชาย/.test(c)); const L = F.lqParse(c, NOW, conv); assert.equal(L.length, 1); const p = L[0];
  assert.deepEqual([p.ag, p.dt, p.dg, p.rp, p.tn, p.ta, p.te, p.z, p.e, p.n, p.pl, p.moo, p.tbs.join(), p.res, p.rai, p.cs, p.crew, p.note], ['อุทยานแห่งชาติตาพระยา', '2027-01-15', false, 'ดาวเทียม', '14:40', '15:20', '16:25', 48, 267795, 1581550, 'ป่าทิศใต้บ้านตัวอย่าง', '10', 'สำโรงใหม่', 'out', '50', 'เก็บหาของป่า', '6', 'ไฟผิวดิน ทำแนวกันไฟแล้ว']);
  assert.deepEqual(p.un, [['หน่วยพิทักษ์ฯ ตย.2 (โนนดินแดง)', '4'], ['ชุดผลักดันช้างป่า', '2']]); assert.deepEqual(p.ms, []); assert.deepEqual(F.lqWarn(p, [p], () => ({ t: 'สำโรงใหม่', a: 'ละหานทราย', p: 'บุรีรัมย์' }), NOW), []);
  assert.deepEqual(X.split('\n').filter(l => /^\d+\./.test(l)).map(l => l.split(':')[0]), B.split('\n').filter(l => /^\d+\./.test(l)).map(l => l.split(':')[0]), 'ชื่อช่องในตัวอย่างตรงกับแบบฟอร์มเปล่า'); assert.equal(Object.keys(F.lqForm(B)).length, 20);
  const [b] = F.lqParse(B, NOW, conv); assert.deepEqual([b.ag, b.tn, b.pl, b.res, b.rai, b.crew, b.un.length, b.la], ['', '', '', '', '', '', 0, null]); assert.ok(b.ms.length >= 9);
  const set = (k, v) => { X2 = X2.replace(new RegExp('(' + k + '[^:]*:).*'), (m, a) => a + ' ' + v) }; let X2 = X;
  set('1. หน่วยงาน', 'สถานีฯไฟป่าตาพระยา - ปางสีดา'); set('วันที่เกิดเหตุ', '๑๕/๐๑/๒๕๗๐'); set('ได้รับแจ้งจาก', '8. อส.อส.'); set('เวลารับแจ้ง', '9:05'); set('พื้นที่เสียหาย', '1,200 ไร่ 2 งาน'); set('สถานะไฟ', 'ยังไม่ดับ'); set('เวลาดับไฟเสร็จ', '-'); set('รวมผู้ปฏิบัติงาน', ''); set('สาเหตุ', 'ลักลอบจุด');
  const [q] = F.lqParse(X2, NOW, conv); assert.deepEqual([q.ag, q.dt, q.rp, q.tn, q.te, q.rai, q.res, q.crew, q.cs || q.csx], ['สถานีควบคุมไฟป่าตาพระยา-ปางสีดา', '2027-01-15', '8. อส.อส.', '09:05', '', '1200.5', 'fire', '6', 'ลักลอบจุด']); assert.deepEqual(q.ms, []);
  X2 = X; set('พิกัด UTM', '267795 1581550'); const [z] = F.lqParse(X2, NOW, conv); assert.deepEqual([z.z, z.e, z.n], [48, 267795, 1581550]); assert.deepEqual(F.lqWarn(z, [z], () => ({ t: 'สำโรงใหม่', a: 'ละหานทราย', p: 'บุรีรัมย์' }), NOW), [], 'แบบฟอร์มไม่บังคับโซน — ไม่เตือนซ้ำทุกฉบับ');
  X2 = X; set('พิกัด UTM', '0745000 1590000'); assert.equal(F.lqParse(X2, NOW, conv)[0].z, 47);
  assert.ok(MSG.every(m => !F.lqForm(m)), 'รายงานข้อความอิสระเดิมไม่ถูกอ่านเป็นแบบฟอร์ม');
});
