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
  const calls = [], say = [], files = o.files || [], ls = { 'fm-gcid': 'cid' }; let tok = 0;
  const R = (st, j, h = {}) => ({ ok: st < 400, status: st, json: async () => j, text: async () => JSON.stringify(j), headers: { get: k => h[k] || null } });
  const E = {
    ulId: () => 'id' + (++n), ulLS: (k, v) => v === undefined ? ls[k] ?? null : void (ls[k] = v), ulList() { }, UL: { rd: null, F: {}, L: [layer('A', o.big ? { name: 'x'.repeat(6e6) } : {})] }, dbg() { }, esc: String, toast() { },
    FTO: { main: 1 }, $: s => s === '#bup-s' ? { set textContent(v) { say.push(v) } } : null, $$: () => [], navigator: { userAgent: 'Windows' }, location: { protocol: 'https:' }, document: {},
    google: { accounts: { oauth2: { hasGrantedAllScopes: () => !o.noScope, initTokenClient: c => ({ requestAccessToken: () => { tok++; if (o.popup) return c.error_callback({ type: o.popup }); c.callback(o.deny ? { error: 'access_denied' } : { access_token: 'T' + tok, expires_in: 3600 }) } }) } } },
    fetchT: async (u, q) => {
      calls.push({ u, m: q.method, q }); assert.match(q.headers.authorization, /^Bearer T\d$/); if (o.st) return R(o.st, o.err || {});
      if (u.includes('/upload/') && u.includes('multipart')) { const t = await q.body.text(), b = /boundary=(\w+)/.exec(q.headers['content-type'])[1], P = t.split('--' + b); calls.meta = JSON.parse(P[1].split('\r\n\r\n')[1]); calls.data = P[2].split('\r\n\r\n')[1].slice(0, -2); assert.equal(P[3], '--'); return R(200, { id: 'n', size: String(Buffer.byteLength(calls.data) - (o.short || 0)) }) }
      if (u.includes('resumable')) return R(200, {}, { location: o.loc || 'https://www.googleapis.com/upload/x' }); if (u.endsWith('/upload/x')) return R(200, { id: 'n', size: String(q.body.size) });
      if (q.method === 'POST') return R(200, { id: 'dir1' }); return R(200, { files: files.filter(f => decodeURIComponent(u).includes(f.mimeType)) });
    },
  };
  E.window = { google: E.google };
  return Object.assign({ calls, say, ls, tok: () => tok }, load(BLK, ['bupGUp', 'bupGLs', 'bupG', 'BUPG', 'bupRead', 'bupEnv'], E));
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
