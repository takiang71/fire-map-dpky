// B1 เฟส 1: build_site.splitEmb แยกข้อมูลฝังออกจาก _site/index.html (อ่าน index.html จริงแบบอ่านอย่างเดียว เขียนผลลงโฟลเดอร์ชั่วคราว)
// + D2/B3: meta แชร์ลิงก์ ไอคอน และฟอนต์ในเว็บเอง (ไม่มี googleapis)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { HTML, ROOT } = require('./helpers.cjs');
const { splitEmb, EMB_IDS, splitLz, EMB_SPLIT, splitRows, embJoin, fyStartDay } = require('../scripts/build_site');
const { block } = require('../scripts/lib/area');
const tagsOf = h => { const T = []; let i = 0; for (; ;) { const a = h.indexOf('<script', i); if (a < 0) break; const gt = h.indexOf('>', a), e = h.indexOf('</script>', gt); T.push({ attr: h.slice(a + 7, gt).trim(), body: h.slice(gt + 1, e) }); i = e + 9 } return T };

test('splitEmb: ข้อมูลฝัง 6 ชุดแยกเป็นไฟล์ชื่อมี hash เนื้อหาตรงต้นฉบับทุกไบต์ · ข้อมูลออกครบ · index.html (หลัง splitLz) < 1.60 MB', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'emb-'));
  try {
    const r = splitEmb(HTML, d);
    assert.deepEqual(Object.keys(r.ix).filter(k => !Object.values(EMB_SPLIT).includes(k)), EMB_IDS);
    assert.ok(r.ix.adata0, 'adata ปีงบเก่าแยกไฟล์ (21 ธ.ค. 69)');
    const rd = id => fs.readFileSync(path.join(d, r.ix[id]), 'utf8');
    for (const [id, u] of Object.entries(r.ix)) assert.match(u, new RegExp(`^data/emb/${id}\\.[0-9a-f]{8}\\.json$`));
    for (const id of EMB_IDS) assert.equal(EMB_SPLIT[id] ? embJoin(rd(id), rd(EMB_SPLIT[id])) : rd(id), block(id)[1], id + ' ต่อกลับได้ข้อความเดิมทุกไบต์');
    assert.ok(Buffer.byteLength(rd('adata')) < 50e3, 'adata ส่วนที่เปลี่ยนทุก sync ต้องเล็ก: ' + Buffer.byteLength(rd('adata')));
    // ข้อมูลฝังถูกแยกออกจริง: ไฟล์เล็กลง ≥ ข้อมูลฝังรวม − 8 KB (ดัชนี #emb + ตัวโหลด ~1.8 KB) — ไม่ขึ้นกับขนาดโค้ดแอป
    const data = EMB_IDS.reduce((s, id) => s + Buffer.byteLength(block(id)[1]), 0);
    assert.ok(Buffer.byteLength(HTML) - Buffer.byteLength(r.html) >= data - 8192, 'ข้อมูลฝังไม่ถูกแยกออกครบ');
    // งบขนาดหน้าแรก: เกณฑ์ตรวจรับ B1 เฟส 1 คือ < 1.5 MB (ผ่านตอนนั้น 1.3 MB) · 18 พ.ย. 69 โค้ดแอปโตถึง 1.49 MB แล้ว F7 (บันทึกเส้นทาง) +40 KB → ขยับงบเป็น 1.6 MB
    //   ถ้าเกินอีก ให้พิจารณาแยกโค้ดโมดูลที่ไม่ได้ใช้ตอนเปิดหน้าออกเป็นไฟล์ (B1 เฟส 2) แทนการขยับเพดาน
    //   19 พ.ย. 69 เมนูไฟป่าที่ตรวจพบ + ฟอร์มบันทึกการดับไฟ (FD) ~40 KB ทำให้ถึง 1.60 MB → ขยายเป็น 1.65 MB (แจ้งผู้ใช้แล้ว; ถัดไปควรทำ B1 เฟส 2)
    //   20 พ.ย. 69 หลังบ้าน SYS (แท็บภาพรวมระบบ/ตั้งค่าระบบ ~40 KB) ทำให้ถึง 1.67 MB → ขยายเป็น 1.70 MB ชั่วคราว
    //   20 พ.ย. 69 B1 เฟส 2: โค้ดเฉพาะผู้ดูแล (หลังบ้าน UL + แดชบอร์ด SYS ~54 KB) แยกเป็น js/adm.<sha8>.js (build_site.splitLz — test/lazy.test.js) → 1.62 MB · งบกลับเป็น 1.65 MB
    //   20 พ.ย. 69 (ต่อ) ย้ายพิมพ์แผนที่ทั้งโมดูล (lz-pm) + ฟอร์ม VF (lz-vf) + ฟอร์ม FD (lz-fd) → 1.53 MB · งบลดเป็น 1.60 MB (เหลือที่โต ~75 KB)
    //   ถ้าเกินอีก: แยกโมดูลที่ใช้ตอนกดเท่านั้นเพิ่มเป็นบล็อก <script type="text/x-lazy" id="lz-<n>"> (docs/arch/data-blocks.md หัวข้อ B1 เฟส 2) แทนการขยับเพดาน
    const z = splitLz(r.html, d);
    assert.ok(Buffer.byteLength(z.html) < 1.60 * 1048576, (Buffer.byteLength(z.html) / 1048576).toFixed(3) + ' MB');
    // ข้อมูลเดิม = ชื่อไฟล์เดิม (แคชได้) · splitEmb ซ้ำได้ผลเดียวกัน
    assert.deepEqual(splitEmb(HTML, d).ix, r.ix);
    assert.deepEqual(fs.readdirSync(path.join(d, 'data', 'emb')).sort(), Object.values(r.ix).map(u => u.split('/').pop()).sort(), 'ไม่มีไฟล์ค้างจากรอบก่อน');
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});

test('splitEmb: สคริปต์ก่อนข้อมูลฝังรันตามปกติ · สคริปต์แอปหลังจากนั้นถูกพักไว้ครบและเนื้อหาไม่เปลี่ยน · ตัวโหลดอยู่ถัดจากดัชนี', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'emb-'));
  try {
    const r = splitEmb(HTML, d), A = tagsOf(HTML), B = tagsOf(r.html);
    const first = A.findIndex(t => /application\/json/.test(t.attr));
    const app = A.slice(first).filter(t => t.attr === ''), parked = B.filter(t => t.attr === 'type="text/x-emb-app"');
    assert.equal(parked.length, app.length);
    assert.deepEqual(parked.map(t => t.body), app.map(t => t.body), 'โค้ดแอปเหมือนเดิมทุกไบต์ ลำดับเดิม');
    assert.deepEqual(B.slice(0, first).map(t => t.body), A.slice(0, first).map(t => t.body), 'สคริปต์ส่วนหัว (D8, fail/fetchT/embGet, MapLibre) ไม่ถูกแตะ');
    assert.equal(B[first].attr, 'type="application/json" id="emb"');
    assert.match(B[first + 1].body, /Promise\.all\(\[\.\.\.Object\.keys\(ix\)\.filter\(k=>!embPart\(ix,k\)\)\.map\(embGet\),dom\(\)\]\)/, 'ตัวโหลดรอข้อมูลครบ + DOMContentLoaded (ส่วนที่แยก adata0 ไม่เรียกแยก)');
    assert.equal(B.filter(t => /application\/json/.test(t.attr)).length, 1, 'เหลือแค่ดัชนี');
    assert.match(A[0].body, /เบราว์เซอร์รุ่นเก่า/); assert.equal(B[0].body, A[0].body, 'สคริปต์ตรวจเบราว์เซอร์เก่ายังเป็นตัวแรก');
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});

test('D2: meta คำอธิบาย/Open Graph/Twitter และไอคอนมีไฟล์จริง', () => {
  for (const p of ['name="description"', 'property="og:title"', 'property="og:description"', 'property="og:image"', 'property="og:url"', 'name="twitter:card"', 'rel="icon"', 'rel="apple-touch-icon"'])
    assert.ok(HTML.includes(p), p);
  for (const f of ['img/og.jpg', 'img/icon.svg', 'img/icon-32.png', 'img/apple-touch-icon.png']) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  assert.match(HTML, /og:image" content="https:\/\/takiang71\.github\.io\/fire-map-dpky\/img\/og\.jpg"/, 'og:image ต้องเป็น URL เต็ม');
});

test('B3: ไม่โหลดฟอนต์จาก googleapis/gstatic · @font-face ชี้ไฟล์ที่มีอยู่จริง (หน้าเว็บและคู่มือ)', () => {
  const man = fs.readFileSync(path.join(ROOT, 'manual', 'index.html'), 'utf8');
  for (const [h, base] of [[HTML, ROOT], [man, path.join(ROOT, 'manual')]]) {
    assert.doesNotMatch(h.replace(/<!--[\s\S]*?-->/g, ''), /fonts\.googleapis|fonts\.gstatic/);
    const urls = [...h.matchAll(/url\(([^)]+\.woff2)\)/g)].map(m => m[1]);
    assert.equal(urls.length, 6, '400/600/800 × thai/latin');
    for (const u of urls) assert.ok(fs.existsSync(path.join(base, u)), u);
  }
});

// embGet ในหน้าเว็บ (ดึงโค้ดจริงจาก index.html): บล็อกฝังมีอยู่ = ใช้ทันที · ไม่มี = fetch ตามดัชนี #emb + ลองใหม่เมื่อ 5xx/เครือข่ายล้ม (ไม่ลองใหม่เมื่อ 4xx)
const { grab, load } = require('./helpers.cjs');
const EMB_SRC = grab(/const EMB_SITE=[^\n]*/) + '\n' + grab(/function embGet\(id\)\{[\s\S]*?return t\}\)\}/);
function page({ blocks = {}, ix = null, replies = [], protocol = 'https:' } = {}) {
  const els = {}, calls = [], logs = [];
  for (const [id, t] of Object.entries(blocks)) els[id] = { id, textContent: t };
  if (ix) els.emb = { id: 'emb', textContent: JSON.stringify(ix) };
  const document = { getElementById: id => els[id] || null, createElement: () => ({}), body: { appendChild: e => { els[e.id] = e } } };
  const fetchT = u => { calls.push(u); const r = replies.shift(); return r instanceof Error ? Promise.reject(r) : Promise.resolve({ ok: r < 400, status: r, text: () => Promise.resolve('{"ok":' + r + '}') }) };
  const W = load(EMB_SRC, ['embGet'], { document, location: { protocol }, fetchT, FTO: { big: 6e4 }, dbg: (t, e) => logs.push(t), setTimeout: f => f() });
  return { ...W, calls, logs, els };
}

test('embGet: มีบล็อกฝัง (repo/ดับเบิลคลิก) = ใช้ทันทีไม่ต่อเน็ต · ผลแคชต่อ id', async () => {
  const P = page({ blocks: { geo: '{"cons":1}' } });
  assert.equal(await P.embGet('geo'), '{"cons":1}');
  assert.equal(P.embGet('geo'), P.embGet('geo'), 'Promise เดียวกัน');
  assert.equal(P.calls.length, 0);
});

test('embGet: _site ไม่มีบล็อก → fetch ตามดัชนีแล้วสร้างบล็อก id เดิม · file:// ดึงจากเว็บจริง', async () => {
  const P = page({ ix: { adata: 'data/emb/adata.12345678.json' }, replies: [200] });
  assert.equal(await P.embGet('adata'), '{"ok":200}');
  assert.deepEqual(P.calls, ['data/emb/adata.12345678.json']);
  assert.equal(P.els.adata.textContent, '{"ok":200}', 'โค้ดเดิมอ่าน getElementById(id).textContent ได้');
  assert.equal(P.els.adata.type, 'application/json');
  const F = page({ ix: { geo: 'data/emb/geo.1.json' }, replies: [200], protocol: 'file:' });
  await F.embGet('geo');
  assert.deepEqual(F.calls, ['https://takiang71.github.io/fire-map-dpky/data/emb/geo.1.json']);
});

test('embGet: 503 / เครือข่ายล้ม → ลองใหม่ได้ 2 ครั้ง · 404 ไม่ลองใหม่ · ไม่มีในดัชนี = error', async () => {
  const A = page({ ix: { hdata: 'h.json' }, replies: [503, new TypeError('Failed to fetch'), 200] });
  assert.equal(await A.embGet('hdata'), '{"ok":200}');
  assert.equal(A.calls.length, 3); assert.equal(A.logs.length, 2);
  const B = page({ ix: { hdata: 'h.json' }, replies: [503, 503, 503, 200] });
  await assert.rejects(B.embGet('hdata'), /HTTP 503/); assert.equal(B.calls.length, 3, 'ลองรวม 3 ครั้งแล้วหยุด');
  const C = page({ ix: { hdata: 'h.json' }, replies: [404, 200] });
  await assert.rejects(C.embGet('hdata'), /HTTP 404/); assert.equal(C.calls.length, 1);
  await assert.rejects(page({ ix: {} }).embGet('wdata'), /ไม่มีข้อมูลฝัง wdata/);
});

test('splitRows/embJoin (adata ปีงบเก่าแยกไฟล์ 21 ธ.ค. 69): ต่อกลับเท่าเดิม · ไม่มีแถวปีนี้/ไม่มีแถวปีเก่า/รูปแปลก · สำเนาใน index.html ตรงกัน', () => {
  const d = s => Math.floor(Date.parse(s) / 864e5);
  assert.equal(fyStartDay('2026-12-20'), d('2026-10-01')); assert.equal(fyStartDay('2026-09-30'), d('2025-10-01')); assert.equal(fyStartDay('2026-10-01'), d('2026-10-01'));
  const mk = rows => JSON.stringify({ v: 1, to: '2026-12-20', pv: ['ก'], r: rows });
  const both = mk([[d('2025-01-01'), 1, 2], [d('2026-09-30'), 3, 4], [d('2026-10-01'), 5, 6]]);
  const p = splitRows(both); assert.ok(p);
  assert.deepEqual(JSON.parse(p.old), [[d('2025-01-01'), 1, 2], [d('2026-09-30'), 3, 4]]); assert.deepEqual(JSON.parse(p.cur).r, [[d('2026-10-01'), 5, 6]]);
  assert.equal(JSON.parse(p.cur).pv[0], 'ก'); assert.equal(embJoin(p.cur, p.old), both);
  const oldOnly = mk([[d('2025-01-01'), 1, 2]]), q = splitRows(oldOnly);
  assert.deepEqual(JSON.parse(q.cur).r, []); assert.equal(embJoin(q.cur, q.old), oldOnly, 'ต้นปีงบยังไม่มีจุด');
  assert.equal(splitRows(mk([[d('2026-11-01'), 1, 2]])), null, 'ไม่มีแถวปีเก่า = ไม่แยก');
  assert.equal(splitRows('{"r":[[1]],"to":"2026-12-20","x":1}'), null, 'r ไม่ใช่คีย์สุดท้าย = ไม่แยก');
  assert.equal(splitRows('ไม่ใช่ JSON'), null);
  assert.equal(embJoin(p.cur, '[]'), p.cur);
  const { embJoin: J2, embPart } = load(grab(/function embJoin\(t,t0\)\{[^\n]*/) + '\n' + grab(/function embPart\(ix,k\)\{[^\n]*/), ['embJoin', 'embPart']);
  assert.equal(J2(p.cur, p.old), both); assert.equal(J2(q.cur, q.old), oldOnly);
  assert.equal(embPart({ adata: 1, adata0: 1 }, 'adata0'), true); assert.equal(embPart({ adata: 1 }, 'adata'), false); assert.equal(embPart({ x0: 1 }, 'x0'), false);
});

test('embGet (_site): adata ดึงทั้ง adata + adata0 แล้วสร้างบล็อก #adata ข้อความเดิม · ชุดอื่นดึงไฟล์เดียว', async () => {
  const src = grab(/function embJoin\(t,t0\)\{[^\n]*/) + '\n' + grab(/function embGet\(id\)\{[\s\S]*?\n  \.then\(t=>\{[^\n]*/);
  const p = splitRows(block('adata')[1]), files = { 'data/emb/adata.1.json': p.cur, 'data/emb/adata0.1.json': p.old, 'data/emb/geo.1.json': '{"g":1}' }, got = [], made = {};
  const ixEl = { textContent: JSON.stringify({ adata0: 'data/emb/adata0.1.json', adata: 'data/emb/adata.1.json', geo: 'data/emb/geo.1.json' }) };
  const document = { getElementById: id => id === 'emb' ? ixEl : made[id] || null, createElement: () => ({}), body: { appendChild: e => made[e.id] = e } };
  const { embGet } = load(src, ['embGet'], { document, location: { protocol: 'https:' }, EMB_SITE: '', FTO: {}, dbg() { },
    fetchT: async u => { got.push(u); return { ok: true, text: async () => files[u] } } });
  assert.equal(await embGet('adata'), block('adata')[1]); assert.equal(made.adata.textContent, block('adata')[1]);
  assert.deepEqual(got.sort(), ['data/emb/adata.1.json', 'data/emb/adata0.1.json']);
  assert.equal(await embGet('geo'), '{"g":1}');
});

// B1 เฟส 3 (21 ธ.ค. 69): สคริปต์แอปที่รันตอนเปิดหน้าแยกเป็น js/app.<sha8>.js (build_site.splitApp) — index.html ใน repo ไม่เปลี่ยน
test('splitApp: สคริปต์แอปเป็นไฟล์ js/app.<sha8>.js เนื้อหาเดิมทุกไบต์ ลำดับเดิม · ดัชนี #embapp ก่อน #emb · preload ครบใน <head> · หน้าแรก < 0.5 MB · ข้อมูลเปลี่ยน = ชื่อไฟล์เดิม', () => {
  const { splitApp, pwaFiles } = require('../scripts/build_site'), { siteJs, siteCode } = require('../scripts/lib/sitejs');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'emb-'));
  try {
    const r = splitEmb(HTML, d), z = splitLz(r.html, d), parked = tagsOf(z.html).filter(t => t.attr === 'type="text/x-emb-app"').map(t => t.body);
    const ap = splitApp(z.html, d);
    assert.ok(parked.length > 10, 'บล็อกแอป ' + parked.length);
    assert.equal(ap.files.length, parked.length); assert.deepEqual(ap.code, parked);
    for (const [k, u] of ap.files.entries()) { assert.match(u, /^js\/app\.[0-9a-f]{8}\.js$/); assert.equal(fs.readFileSync(path.join(d, u), 'utf8'), parked[k], u) }
    assert.ok(!ap.html.includes('<script type="text/x-emb-app">'), 'ไม่เหลือบล็อกพักในหน้า');
    assert.deepEqual(siteJs(ap.html).app, ap.files, 'ดัชนี #embapp ลำดับเดิม');
    const i = ap.html.indexOf('id="embapp"'), j = ap.html.indexOf('<script type="application/json" id="emb">');
    assert.ok(i > 0 && i < j, '#embapp อยู่ก่อน #emb');
    // 24 ธ.ค. 69: โหลดล่วงหน้าทั้งหมดใน <head> ก่อน <style> แรก — โค้ดแอป ข้อมูลฝัง (as=fetch + crossorigin ให้ตรงกับ embGet) และ MapLibre (integrity เดียวกับ <script>)
    const hd = ap.html.slice(0, ap.html.indexOf('</head>')), pre = hd.slice(0, hd.indexOf('<style')), once = s => ap.html.split(s).length === 2 && pre.includes(s);
    for (const u of new Set(ap.files)) assert.ok(once(`<link rel="preload" as="script" href="${u}">`), 'preload ' + u);
    for (const u of Object.values(r.ix)) assert.ok(once(`<link rel="preload" as="fetch" href="${u}" crossorigin="anonymous">`), 'preload ' + u);
    const ml = ap.html.match(/<script src="([^"]+maplibre-gl\.min\.js)" (integrity="[^"]+" crossorigin="anonymous")>/);
    assert.ok(once(`<link rel="preload" as="script" href="${ml[1]}" ${ml[2]}>`), 'preload MapLibre');
    assert.ok(Buffer.byteLength(ap.html) < 0.5 * 1048576, 'หน้าแรก ' + (Buffer.byteLength(ap.html) / 1048576).toFixed(3) + ' MB');
    // ตัวอ่านฝั่งตรวจ: index.html + ไฟล์แอปตามลำดับ = มีโค้ดที่ verify_numbers ตัดไปรันครบ
    const sc = siteCode(ap.html, d, { lz: false });
    for (const k of ['function fyNow(F,T){', 'const geoAt=(lon,lat)=>', 'const HOTSPOT_TZ=']) assert.ok(sc.includes(k), k);
    // sw.js precache + CSP มีโดเมนในโค้ดแอป
    const P = pwaFiles(ap.html, r.ix, z, ap);
    for (const u of new Set(ap.files)) assert.ok(P.shell.includes(u), 'shell ' + u);
    assert.equal(new Set(P.shell).size, P.shell.length, 'shell ไม่ซ้ำ');
    assert.ok(P.csp.includes('https://wildlandfire.thairen.net.th'), 'CSP มีโดเมนจากโค้ดแอป');
    // sync เปลี่ยนแค่ข้อมูลฝัง (adata) → ไฟล์โค้ดชื่อเดิม
    const H2 = HTML.split('"r":[').join('"r":[[1,1,1,1,1,1,1,1],'), d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'emb-'));
    try { const r2 = splitEmb(H2, d2), ap2 = splitApp(splitLz(r2.html, d2).html, d2); assert.notDeepEqual(r2.ix, r.ix, 'ข้อมูลเปลี่ยนจริง'); assert.deepEqual(ap2.files, ap.files, 'ชื่อไฟล์โค้ดเดิม') }
    finally { fs.rmSync(d2, { recursive: true, force: true }) }
    assert.deepEqual(splitApp(z.html, d).files, ap.files, 'ซ้ำได้ผลเดิม');
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
});

// 25 ธ.ค. 69: CSS ของ MapLibre ฝังในหน้าเผยแพร่ — จอแรกไม่ต้องรอต่อสายไป cdnjs
test('inlCss: ฝัง CSS ของ MapLibre แทน <link> ตำแหน่งเดิม เมื่อ sha384 ตรงกับ integrity · ไม่ตรง/ไม่มีไฟล์ = คง <link> เดิม + คำเตือน', () => {
  const { inlCss } = require('../scripts/build_site'), F = ['app', 'vendor', 'maplibre-gl.min.css'], css = fs.readFileSync(path.join(ROOT, ...F), 'utf8').trim();
  const h = inlCss(HTML), o = `<style data-lib="maplibre-gl/4.7.1/maplibre-gl.min.css">${css}</style>`, L = HTML.match(/<link rel="stylesheet" href="https:\/\/cdnjs[^>]+>/)[0];
  assert.ok(css.length > 6e4 && css.includes('.maplibregl-map'));
  assert.equal(h.split(o).length, 2, 'ฝังหนึ่งจุด เนื้อหาครบ'); assert.equal(h.split(o).join(L), HTML, 'ตำแหน่งเดิม ส่วนอื่นไม่เปลี่ยน');
  assert.ok(!/<link[^>]+rel="?stylesheet/.test(h), 'ไม่มีไฟล์ CSS ภายนอกที่กันจอแรก');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'emb-')), log = console.log, out = []; console.log = s => out.push(s);
  try {
    assert.equal(inlCss(HTML, d), HTML, 'ไม่มีไฟล์'); assert.equal(inlCss('<p>x</p>'), '<p>x</p>', 'ไม่มี <link>');
    fs.mkdirSync(path.join(d, 'app', 'vendor'), { recursive: true }); fs.writeFileSync(path.join(d, ...F), css + '/*แก้*/'); assert.equal(inlCss(HTML, d), HTML, 'แฮชไม่ตรง');
  } finally { console.log = log; fs.rmSync(d, { recursive: true, force: true }) }
  assert.equal(out.length, 3); assert.ok(out.every(s => s.startsWith('::warning')), out.join(' | '));
});

test('EMB_LOADER (_site): รอข้อมูลครบ + DOMContentLoaded แล้วสร้าง <script src> async=false ตามลำดับ #embapp', async () => {
  const { EMB_LOADER } = require('../scripts/build_site');
  const run = async (app) => {
    const added = [], failed = [], ev = {};
    const els = { emb: { textContent: JSON.stringify({ geo: 'data/emb/geo.1.json', adata: 'a', adata0: 'b' }) } };
    if (app) els.embapp = { textContent: JSON.stringify(app) };
    const got = [];
    const ctx = { window: { maplibregl: {} }, sessionStorage: { removeItem() { } }, performance, Promise, JSON, Object,
      document: { readyState: 'loading', addEventListener: (t, f) => ev[t] = f, getElementById: id => els[id] || null, querySelectorAll: () => [],
        createElement: () => ({}), body: { appendChild: s => added.push(s) } },
      embPart: (ix, k) => k === 'adata0', embGet: id => { got.push(id); return Promise.resolve('') }, fail: m => failed.push(m), dbg() { } };
    require('vm').runInNewContext(EMB_LOADER, ctx);
    await new Promise(r => setTimeout(r, 5)); assert.equal(added.length, 0, 'ยังไม่ DOMContentLoaded = ยังไม่รัน');
    ev.DOMContentLoaded(); await new Promise(r => setTimeout(r, 5));
    assert.deepEqual(got.sort(), ['adata', 'geo']);
    return { added, failed, ctx };
  };
  const { added, failed, ctx } = await run(['js/app.aaaaaaaa.js', 'js/app.bbbbbbbb.js', 'js/app.aaaaaaaa.js']);
  assert.deepEqual(added.map(s => s.src), ['js/app.aaaaaaaa.js', 'js/app.bbbbbbbb.js', 'js/app.aaaaaaaa.js'], 'ลำดับเดิม (ซ้ำได้)');
  assert.ok(added.every(s => s.async === false));
  added.forEach(s => s.onload()); assert.equal(typeof ctx.window.__APP_MS, 'number');
  assert.deepEqual(failed, []);
  assert.equal((await run(null)).added.length, 0, 'ไม่มี #embapp = ใช้บล็อกพักแบบเดิม');
});

// 25 ธ.ค. 69: ไฟล์โค้ด/ข้อมูลฝัง/MapLibre โหลดไม่สำเร็จ = หน้าเว็บกู้เอง (เดิมไฟล์เดียวล้ม = หน้าที่กดอะไรไม่ได้และข้อความหายใน 8 วิ)
test('EMB_LOADER: โหลดไม่สำเร็จ → ขอไฟล์ใหม่ข้ามแคช + โหลดหน้าใหม่ ≤3 ครั้ง · 404 = ลบแคช shell-* ขอ index.html ใหม่ · ครบ/ออฟไลน์ = ข้อความค้างไว้', async () => {
  const { EMB_LOADER } = require('../scripts/build_site'), nap = ms => new Promise(r => setTimeout(r, ms));
  const run = async ({ prev, status = 200, net = true, on = true, ml = true, emb, two }) => {
    const added = [], failed = [], got = [], del = [], ld = { textContent: '' }, st = new Map(prev == null ? [] : [['fm-redo', prev]]); let reload = 0;
    const els = { emb: { textContent: '{"geo":"data/emb/geo.1.json"}' }, embapp: { textContent: '["js/app.aaaaaaaa.js","js/app.bbbbbbbb.js"]' }, ld };
    const ctx = { window: ml ? { maplibregl: {} } : {}, failed: 0, performance, Promise, JSON, Object, String, Date, FTO: { tile: 9 }, navigator: { onLine: on }, location: { reload: () => reload++ },
      sessionStorage: { getItem: k => st.has(k) ? st.get(k) : null, setItem: (k, v) => st.set(k, String(v)), removeItem: k => st.delete(k) },
      caches: { keys: async () => ['shell-1', 'data-v1', 'ofm-v1', 'dem-v1'], delete: async k => { del.push(k) } }, setTimeout: (f, ms) => setTimeout(f, ms / 1e3),
      fetchT: async (u, o, ms) => { got.push([u, o.cache, ms].join(' ')); if (!net) throw new Error('net'); return { status } },
      document: { readyState: 'complete', getElementById: id => els[id] || null, querySelector: () => ({ src: 'https://cdn/maplibre-gl/x.js' }), querySelectorAll: () => [], createElement: () => ({}), body: { appendChild: s => added.push(s) } },
      embPart: () => false, embGet: () => emb ? Promise.reject(emb) : Promise.resolve(''), dbg() { } };
    ctx.fail = m => { if (ctx.failed) return; ctx.failed = 1; failed.push(m) };
    require('vm').runInNewContext(EMB_LOADER, ctx); await nap(4);
    if (added.length) { added[0].onerror(); if (two) added[1].onerror(); ctx.fail('$ is not defined'); await nap(20) } else await nap(20);
    return { added, failed, got, del, ld: ld.textContent, st: st.get('fm-redo'), reload, dead: ctx.window.__DEAD };
  };
  const a = await run({ two: 1 });
  assert.deepEqual([a.got, a.reload, a.failed, a.del, a.st, a.dead], [['js/app.aaaaaaaa.js reload 9'], 1, [], [], '1', 1], 'ล้มหลายไฟล์ = กู้ครั้งเดียว ไม่ขึ้นข้อความ error ที่ตามมา'); assert.match(a.ld, /กำลังลองใหม่/);
  const b = await run({ status: 404, prev: '1' }); assert.deepEqual([b.got, b.del, b.reload], [['js/app.aaaaaaaa.js reload 9', 'index.html reload 9'], ['shell-1'], 1], 'ไม่แตะแคชข้อมูล/ไทล์ออฟไลน์');
  const c = await run({ status: 503 }); assert.deepEqual([c.del, c.reload], [[], 1], '503 = ไม่ลบแคช');
  const d = await run({ net: false, prev: '2' }); assert.deepEqual([d.del, d.reload, d.st], [[], 1, '3'], 'เน็ตหลุด = รอแล้วโหลดหน้าใหม่ ไม่ลบแคช');
  const e = await run({ prev: '3' }); assert.deepEqual([e.got, e.reload], [[], 0]); assert.match(e.failed[0], /js\/app\.aaaaaaaa\.js.*ลองรีโหลดหน้า/); assert.equal(e.dead, 1, 'ข้อความค้าง (ตัวจับเวลา 8 วิไม่ลบ)');
  const f = await run({ on: false }); assert.deepEqual([f.got, f.reload, f.failed.length], [[], 0, 1], 'ออฟไลน์ = ไม่วนโหลด');
  const g = await run({ ml: false }); assert.deepEqual([g.added.length, g.got, g.reload], [0, ['https://cdn/maplibre-gl/x.js reload 9'], 1], 'MapLibre ไม่มา = ไม่รันโค้ดแอป กู้ก่อน');
  const h = await run({ emb: Object.assign(new Error('HTTP 404 data/emb/geo.1.json'), { st: 404 }), status: 404 }); assert.deepEqual([h.got[0], h.del, h.reload], ['data/emb/geo.1.json reload 9', ['shell-1'], 1]);
  const i = await run({ emb: new Error('Failed to fetch'), prev: '3' }); assert.match(i.failed[0], /โหลดข้อมูลไม่สำเร็จ \(Failed to fetch\)/);
  assert.match(HTML, /setTimeout\(\(\)=>\{const l=document\.getElementById\('ld'\);if\(l&&window\.maplibregl&&!window\.__DEAD\)l\.remove\(\)\},8000\)/);
});
