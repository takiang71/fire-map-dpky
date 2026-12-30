// BUP สำรองข้อมูลของฉัน (30 ธ.ค. 69) — docs/arch/ui/45-bup.md · ส่วนบริสุทธิ์ใน lz-bup (BUP-PURE) + ส่วนต่อ Google Drive กับ Google จำลอง
//  - สำรองแล้วกู้คืนได้ครบทุกค่า · ไม่ทับของเดิม · กู้ซ้ำไม่เกิดสำเนาซ้ำ · ไฟล์เสีย/ไฟล์แปลกปลอมไม่ผ่าน
const test = require('node:test'), assert = require('node:assert/strict');
const { HTML, grab, load } = require('./helpers.cjs');
const PURE = grab(/\/\*BUP-PURE-BEGIN\*\/([\s\S]*?)\/\*BUP-PURE-END\*\//), BLK = grab(/<script type="text\/x-lazy" id="lz-bup">([\s\S]*?)<\/script>/);
let n = 0; const W = load(PURE, ['bupGeo', 'bupCl', 'bupRead', 'bupPlan', 'bupPm', 'bupFn', 'bupGErr', 'bupSz', 'BUPK'], { ulId: () => 'new' + (++n) });
const pt = (id, p = {}) => ({ type: 'Feature', properties: { _id: id, name: 'จุด ' + id, _c: '#ff0000', ...p }, geometry: { type: 'Point', coordinates: [101.5, 14.3] } });
const layer = (id, o = {}) => ({ id, name: 'ชั้น ' + id, color: '#1565c0', vis: true, lab: false, g: null, src: 'draw', srv: null, t: 5, fc: { type: 'FeatureCollection', features: [pt('a')] }, ...o });
const file = o => JSON.stringify({ app: 'FireMapDPKY', type: 'backup', v: 1, at: 1, dev: 'Windows', L: [], F: {}, P: [], C: {}, ...o });

test('ไป-กลับ: ฟิลด์พิเศษของชั้น (สีตามค่า ตัวกรอง ป้าย ชนิดฟิลด์ เงื่อนไข ประวัติ) และเส้นทาง GPS ครบ', () => {
  const w = { c: [{ f: 'name', o: 'eq', v: 'x' }], a: 1, s0: '', s1: '', r: 1000 };
  const fc = { type: 'FeatureCollection', _sy: { I: [['1', '#ff0000']], lb: ['หนึ่ง', null], o: '#999999', f: 'x' }, _sx: ['get', 'x'], _fl: { h: ['a'], n: 1, w }, _lf: 'x', _ft: [['x', 'n']], _fo: 40, _wq: [{ n: 'ก', w }], _hx: [{ t: 1, id: 'a', a: 'e' }], _future: 7,
    features: [pt('a', { x: 1 }), { type: 'Feature', properties: { _id: 'b', _t: [1, 2], _e: [300, 310] }, geometry: { type: 'LineString', coordinates: [[101, 14], [101.1, 14.1]] } }] };
  const l = layer('L1', { fc, g: 'f1', lab: true, vis: false, srv: 's9' }), B = W.bupRead(file({ L: [l], F: { f1: { n: 'โฟลเดอร์ ก' } } }));
  assert.deepEqual(B.L[0], l); assert.deepEqual(B.F, { f1: { n: 'โฟลเดอร์ ก' } }); assert.equal(B.drop, 0);
});

test('bupPlan: ไม่มี = new · เหมือน = same · รหัสเดียวกันแต่ต่าง = diff · สำเนาที่กู้แล้วไม่เพิ่มซ้ำ', () => {
  const B = W.bupRead(file({ L: [layer('A'), layer('B'), layer('C')] })), chg = layer('B', { fc: { type: 'FeatureCollection', features: [pt('z')] } });
  const st = L => W.bupPlan(B, L).map(x => x.st);
  assert.deepEqual(W.bupPlan(W.bupRead(file({ L: [layer('A')] })), []).map(x => x.st), ['new']);
  assert.deepEqual(st([layer('A'), layer('B'), layer('C')]), ['same', 'same', 'same']);
  const D = W.bupRead(file({ L: [layer('B', { fc: { type: 'FeatureCollection', features: [pt('q')] } })] }));
  assert.deepEqual(W.bupPlan(D, [chg]).map(x => x.st), ['diff']);
  assert.deepEqual(W.bupPlan(D, [chg, layer('copy1', { name: 'ชั้น B (กู้คืน)', fc: D.L[0].fc })]).map(x => x.st), ['same']);
  assert.deepEqual(W.bupPlan(W.bupRead(file({ L: [layer('E', { fc: { type: 'FeatureCollection', features: [] } })] })), [layer('F', { fc: { type: 'FeatureCollection', features: [] } })]).map(x => x.st), ['new'], 'ชั้นว่างไม่ถือว่าซ้ำกัน');
});

test('ไฟล์จากภายนอก: รหัส/สี/ค่ากรองที่ใส่ HTML ได้ถูกล้าง · รูปทรงเสียถูกข้ามและนับ · รหัสซ้ำแยกกัน', () => {
  const X = '"><img src=x onerror=alert(1)>', bad = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[101, 14]] } };
  const B = W.bupRead(file({ L: [layer(X, { color: X, g: X, srv: X, src: X, fc: { type: 'x', _fl: { h: ['a'], n: X, w: { c: 5 } }, _wq: 'x', features: [pt(X), bad, null, { geometry: { type: 'Point', coordinates: ['1', null] } }] } }), layer('A'), layer('A'), { id: 'q' }], F: { [X]: { n: 'x' } }, C: { 'fm-ultk': { s1: 'โทเคน' }, 'fm-ulfl': { s1: { h: [], n: X }, [X]: 0, s2: 0 } } }));
  const l = B.L[0]; assert.match(l.id, /^new/); assert.equal(l.color, '#e8741c'); assert.equal(l.g, null); assert.equal(l.srv, null); assert.equal(l.src, 'import');
  assert.deepEqual(l.fc._fl, { h: ['a'], n: 0, w: null }); assert.deepEqual(l.fc._wq, []); assert.equal(l.fc.features.length, 1); assert.match(l.fc.features[0].properties._id, /^new/);
  assert.equal(B.drop, 4); assert.equal(new Set(B.L.map(x => x.id)).size, 3); assert.deepEqual(B.F, {});
  assert.deepEqual(B.C, { 'fm-ulfl': { s1: { h: [], n: 0, w: null }, s2: 0 } }, 'รับเฉพาะคีย์การแสดงผล ไม่รับโทเคน');
});

test('bupRead: ไม่ใช่ JSON / GeoJSON ธรรมดา / รุ่นใหม่กว่า = บอกเหตุผล · BOM อ่านได้', () => {
  assert.match(W.bupRead('{"a":').e, /ไม่ใช่ JSON/); assert.match(W.bupRead('{"type":"FeatureCollection","features":[]}').e, /ไม่ใช่ไฟล์สำรอง/);
  assert.match(W.bupRead(file({ v: 2 })).e, /รุ่นใหม่กว่า/); assert.equal(W.bupRead('\uFEFF' + file({})).e, undefined);
});

test('bupPm: เหมือนเดิมข้าม · ชื่อซ้ำแต่ต่าง = ต่อท้าย · ไม่แตะของเดิม · bupFn เวลาไทย พ.ศ.', () => {
  const cur = [{ n: 'A4', t: 1, d: { sz: 'A4' } }], r = W.bupPm([{ n: 'A4', t: 2, d: { sz: 'A4' } }, { n: 'A4', t: 2, d: { sz: 'A3' } }, { n: 'ใหม่', t: 3, d: { sz: 'A1' } }], cur);
  assert.equal(r.n, 2); assert.deepEqual(r.A.map(x => x.n), ['A4', 'A4 (กู้คืน)', 'ใหม่']); assert.equal(cur.length, 1);
  assert.equal(W.bupFn(Date.UTC(2026, 11, 31, 18, 5)), 'FireMapDPKY_สำรอง_2570-01-01_0105.json');
});

test('ไฟล์สำรองไม่มีโทเคน/บัญชี · ขอสิทธิ์ drive.file อย่างเดียว · โทเคน Google ไม่ลงที่เก็บในเครื่อง', () => {
  for (const k of ['fm-ultk', 'fm-ulme', 'fm-fdq', 'fm-qch']) assert.ok(!BLK.includes(k), k);
  assert.deepEqual([...BLK.matchAll(/googleapis\.com\/auth\/([\w.]+)/g)].map(m => m[1]), ['drive.file']);
  assert.doesNotMatch(BLK, /ulLS\([^)]*BUPG|localStorage/); assert.match(HTML, /exp:'#ul-exp,#ul-bk,/, 'สมาชิกเท่านั้นเหมือนส่งออก (LG)');
});

// ---------- Google จำลอง ----------
function drive(o = {}) {
  const calls = [], say = [], tst = [], T = [], files = o.files || [], ls = { 'fm-gcid': 'cid' }; let tok = 0;
  const R = (st, j, h = {}) => ({ ok: st < 400, status: st, json: async () => j, text: async () => JSON.stringify(j), headers: { get: k => h[k] || null } });
  const E = {
    ulId: () => 'id' + (++n), ulLS: (k, v) => v === undefined ? ls[k] ?? null : void (ls[k] = v), ulList() { }, UL: { rd: null, F: {}, L: [layer('A', o.big ? { name: 'x'.repeat(6e6) } : {})] }, dbg() { }, esc: String, toast(m) { tst.push(m) }, lgOk: () => !o.guest, slowMsg: (e, m) => m,
    setTimeout: (f, ms) => (T.push({ f, ms }), T.length), clearTimeout() { },
    FTO: { main: 1 }, $: s => s === '#bup-s' ? { set textContent(v) { say.push(v) } } : null, $$: () => [], navigator: { userAgent: 'Windows' }, location: { protocol: 'https:' }, document: { hidden: false, addEventListener: (k, f) => { E.vis = f } },
    google: { accounts: { oauth2: { hasGrantedAllScopes: () => !o.noScope, initTokenClient: c => ({ requestAccessToken: () => { tok++; if (o.popup) return c.error_callback({ type: o.popup }); c.callback(o.deny ? { error: 'access_denied' } : { access_token: 'T' + tok, expires_in: 3600 }) } }) } } },
    fetchT: async (u, q) => {
      calls.push({ u, m: q.method, q }); assert.match(q.headers.authorization, /^Bearer T\d$/); if (o.old && q.headers.authorization.endsWith(o.old)) return R(401, {}); if (o.st) return R(o.st, o.err || {});
      if (u.includes('/upload/') && u.includes('multipart')) { const t = await q.body.text(), b = /boundary=(\w+)/.exec(q.headers['content-type'])[1], P = t.split('--' + b); calls.meta = JSON.parse(P[1].split('\r\n\r\n')[1]); calls.data = P[2].split('\r\n\r\n')[1].slice(0, -2); assert.equal(P[3], '--'); return R(200, { id: 'n', size: String(Buffer.byteLength(calls.data) - (o.short || 0)) }) }
      if (u.includes('resumable')) return R(200, {}, { location: o.loc || 'https://www.googleapis.com/upload/x' }); if (u.endsWith('/upload/x')) return R(200, { id: 'n', size: String(q.body.size) });
      if (q.method === 'POST') return R(200, { id: 'dir1' }); return R(200, { files: files.filter(f => f.appProperties.a ? decodeURIComponent(u).includes("value='" + f.appProperties.a + "'") : decodeURIComponent(u).includes(f.mimeType)) });
    },
  };
  E.window = { google: E.google, ...(o.ap || o.oldApp ? { AP: E.AP = o.ap ? { gd: o.ap } : {} } : {}) };
  return Object.assign({ calls, say, ls, tst, T, E, tok: () => tok }, load(BLK, ['bupGUp', 'bupGLs', 'bupG', 'BUPG', 'bupRead', 'bupEnv', 'bupTok', 'bupAuto', 'bupARun', 'bupAKeep', 'BUPA', 'bupAct', 'bupNErr'], E));
}

test('Drive: ครั้งแรกสร้างโฟลเดอร์ อัปโหลดแบบ multipart อ่านกลับได้ · บันทึกเวลาสำรอง · ขออนุญาตครั้งเดียว', async () => {
  const d = drive(); await d.bupGUp();
  assert.equal(d.tok(), 1); assert.ok(d.calls.some(c => c.m === 'POST' && !c.u.includes('/upload/')), 'สร้างโฟลเดอร์');
  assert.deepEqual(d.calls.meta.parents, ['dir1']); assert.deepEqual(d.calls.meta.appProperties, { fm: 'bup', l: '1', f: '1', d: 'Windows' });
  assert.equal(d.bupRead(d.calls.data).L[0].name, 'ชั้น A'); assert.ok(d.ls['fm-bkt'] > 0); assert.ok(d.say.some(s => /สำรองขึ้น Google Drive แล้ว/.test(s)));
});
test('Drive: มีโฟลเดอร์แล้วไม่สร้างซ้ำ · ไฟล์ > 5 MB ใช้ resumable · ที่อยู่อัปโหลดนอก Google ไม่ส่งข้อมูล', async () => {
  const files = [{ id: 'd0', mimeType: 'application/vnd.google-apps.folder', appProperties: { fm: 'dir' } }], d = drive({ files, big: 1 }); await d.bupGUp();
  assert.ok(!d.calls.some(c => c.m === 'POST' && !c.u.includes('/upload/'))); assert.ok(d.calls.some(c => c.m === 'PUT'));
  const e = drive({ files, big: 1, loc: 'https://evil.example/x' }); await assert.rejects(e.bupGUp(), /ไม่ตอบที่อยู่อัปโหลด/); assert.ok(!e.calls.some(c => /evil/.test(c.u)));
});
test('Drive: อัปโหลดไม่ครบ/ปฏิเสธ/ป๊อปอัปถูกบล็อก/พื้นที่เต็ม/หมดเวลา = บอกเหตุผล และไม่นับว่าสำรองแล้ว', async () => {
  const no = async (o, re) => { const d = drive(o); await assert.rejects(d.bupGUp(), re); assert.equal(d.ls['fm-bkt'], undefined); return d };
  await no({ short: 1 }, /อัปโหลดไม่ครบ/); await no({ deny: 1 }, /ยังไม่ได้อนุญาต/); await no({ noScope: 1 }, /ติ๊กอนุญาต/); await no({ popup: 'popup_failed_to_open' }, /บล็อกหน้าต่าง/); await no({ popup: 'popup_closed' }, /ปิดหน้าต่าง/);
  await no({ st: 403, err: { error: { errors: [{ reason: 'storageQuotaExceeded' }] } } }, /เต็ม/); const d = await no({ st: 401 }, /หมดเวลา/); assert.equal(d.BUPG.t, null, 'ล้างโทเคนที่หมดอายุ');
});

// ---------- สำรองเอง (30 ธ.ค. 69) ----------
const day = () => new Date(Date.now() + 252e5).toISOString().slice(0, 10);
const auto = async (o = {}) => { const d = drive(o); d.ls['fm-bka'] = 1; d.ls['fm-bki'] = 'dev1'; if (!o.noTok) await d.bupTok(); d.E.UL.L[0].u = Date.now(); return d };
test('สำรองเอง: ปิดอยู่/แอป = ไม่ตั้งเวลา · แก้หลายครั้งตั้งเวลาครั้งเดียว ≥1 นาที · ขึ้น Drive แล้วไม่ส่งซ้ำ · รอบถัดไปห่าง ≥5 นาที', async () => {
  const off = drive(); off.bupAuto(); assert.equal(off.T.length, 0);
  const d = await auto(); d.bupAuto(); d.bupAuto(); const t = d.T.filter(x => x.ms >= 6e4); assert.equal(t.length, 1); assert.equal(t[0].ms, 6e4);
  await t[0].f(); assert.equal(d.calls.meta.appProperties.a, 'dev1-' + day()); assert.match(d.calls.meta.name, /_อัตโนมัติ_/); assert.ok(d.ls['fm-bkd'] > 0 && d.ls['fm-bkt'] === d.ls['fm-bkd']); assert.equal(d.BUPG.busy, 0);
  const c = d.calls.length; d.E.UL.L[0].u = 1; await d.bupARun(); assert.equal(d.calls.length, c, 'ไม่มีการแก้ใหม่ = ไม่ส่ง');
  d.E.UL.L[0].u = Date.now() + 9; d.bupAuto(); assert.ok(d.T.at(-1).ms > 29e4);
});
test('สำรองเอง: เขียนทับไฟล์ของวันนี้ (PATCH ไม่มี parents) · ชั้นหาย/วัตถุเหลือไม่ถึงครึ่ง = ไฟล์ใหม่ ไม่ทับฉบับเดิม', async () => {
  const f = (l, n) => [{ id: 'd0', mimeType: 'application/vnd.google-apps.folder', appProperties: { fm: 'dir' } }, { id: 'old', mimeType: 'application/json', appProperties: { fm: 'bup', a: 'dev1-' + day(), l, f: n } }], up = d => d.calls.find(c => c.u.includes('/upload/'));
  const a = await auto({ files: f('1', '1') }); await a.bupARun(); assert.equal(up(a).m, 'PATCH'); assert.match(up(a).u, /files\/old\?/); assert.equal(a.calls.meta.parents, undefined);
  for (const [l, n] of [['2', '1'], ['1', '3']]) { const b = await auto({ files: f(l, n) }); await b.bupARun(); assert.equal(up(b).m, 'POST'); assert.deepEqual(b.calls.meta.parents, ['d0']) }
  const g = await auto({ files: f('1', '1'), big: 1 }); await g.bupARun(); assert.equal(up(g).m, 'PATCH'); assert.match(up(g).u, /old.*resumable/);
  assert.equal(a.bupAKeep({}, 0, 0), true);
});
test('สำรองเอง: ไม่มีสิทธิ์/สิทธิ์หมด = ไม่เปิดหน้าต่าง Google เอง เตือนครั้งเดียว · ผู้ที่ไม่ใช่สมาชิกไม่ส่ง · ล้มเหลว = ไม่นับว่าสำรอง และลองใหม่', async () => {
  const d = await auto({ noTok: 1 }); await d.bupARun(); await d.bupARun(); assert.equal(d.tok(), 0); assert.equal(d.calls.length, 0); assert.equal(d.tst.length, 1); assert.match(d.tst[0], /เชื่อม Google อีกครั้ง/);
  const x = await auto(); x.BUPG.x = 0; x.BUPG.q = 1; await assert.rejects(x.bupTok(), /หมดเวลา/); assert.equal(x.tok(), 1);
  const g = await auto({ guest: 1 }); await g.bupARun(); assert.equal(g.calls.length, 0);
  const e = await auto({ st: 500 }); await e.bupARun(); assert.equal(e.ls['fm-bkd'], undefined); assert.equal(e.tst.length, 1); assert.equal(e.BUPG.busy, 0); assert.ok(e.T.at(-1).ms > 29e4, 'ตั้งเวลาลองใหม่');
});
test('สำรองเอง: ซ่อนหน้าเว็บขณะมีการแก้ค้าง = ส่งทันที', async () => {
  const d = await auto(); d.E.document.hidden = true; d.E.vis(); for (let i = 0; i < 50 && !d.ls['fm-bkd']; i++) await new Promise(r => setImmediate(r)); assert.ok(d.ls['fm-bkd'] > 0);
});

// ---------- แอป Android (AP.gd ← GDrivePlugin) ----------
const gd = (o = {}) => { const g = { ask: [], L: [], O: [], tok: async a => { g.ask.push(a); if (o.err) throw Object.assign(new Error('x'), { code: o.err }); return o.need && !a ? '' : 'T1' }, clr: async t => { g.L.push(t) }, out: async t => { g.O.push(t) } }; return g };
test('แอป: มี AP.gd = ใช้ Drive ได้ ขอสิทธิ์จากเครื่อง ไม่แตะหน้าต่าง Google ของเว็บ · แอปรุ่นก่อน (ไม่มี gd) = เมนูแชร์', async () => {
  const g = gd(), d = drive({ ap: g }); assert.equal(d.bupEnv(), 'ok'); await d.bupGUp(); assert.equal(d.tok(), 0); assert.deepEqual(g.ask, [true]); assert.ok(d.ls['fm-bkd'] > 0);
  const old = drive({ oldApp: 1 }); assert.equal(old.bupEnv(), 'app');
});
test('แอป สำรองเอง: ขอสิทธิ์แบบไม่เปิดหน้าต่าง (ask=false) แม้เพิ่งเปิดแอป · ต้องอนุญาตใหม่ = ไม่ส่ง แจ้งครั้งเดียว แล้วลองใหม่ได้', async () => {
  const g = gd(), d = await auto({ ap: g, noTok: 1 }); await d.bupARun(); assert.deepEqual(g.ask, [false]); assert.ok(d.ls['fm-bkd'] > 0); assert.equal(d.tst.length, 0);
  const n = gd({ need: 1 }), e = await auto({ ap: n, noTok: 1 }); await e.bupARun(); await e.bupARun(); assert.ok(n.ask.every(a => a === false)); assert.equal(e.calls.length, 0); assert.equal(e.ls['fm-bkd'], undefined); assert.equal(e.tst.length, 1); assert.match(e.tst[0], /อนุญาตอีกครั้ง/);
});
test('แอป: โทเคนในเครื่องถูกปฏิเสธ (401) = ล้างแล้วขอใหม่ครั้งเดียว · เหตุผลที่ขอไม่ได้เป็นภาษาไทย · เลิกเชื่อม = ถอนสิทธิ์ + ปิดสำรองเอง', async () => {
  const g = gd(); let k = 1; g.tok = async a => { g.ask.push(a); return 'T' + k }; g.clr = async t => { g.L.push(t); k = 2 }; const d = drive({ ap: g, old: 'T1' }); await d.bupGUp(); assert.deepEqual(g.L, ['T1']); assert.ok(d.ls['fm-bkd'] > 0);
  const b = gd(), x = drive({ ap: b, st: 401 }); await assert.rejects(x.bupGUp(), /หมดเวลา/); assert.equal(b.L.length, 1, 'ไม่วนซ้ำ');
  for (const [c, re] of [['cancel', /ยังไม่ได้อนุญาต/], ['10', /ลงทะเบียนกับ Google/], ['7', /อินเทอร์เน็ต/], ['scope', /ติ๊กอนุญาต/], ['8', /\(8\)/]]) await assert.rejects(drive({ ap: gd({ err: c }) }).bupGUp(), re, c);
  const o = gd(), y = drive({ ap: o }); y.ls['fm-bka'] = 1; y.ls['fm-bkd'] = 5; await y.bupAct('gout'); assert.deepEqual(o.O, ['T1']); assert.equal(y.ls['fm-bka'], null); assert.equal(y.ls['fm-bkd'], null);
});
