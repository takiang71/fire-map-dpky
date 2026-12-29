// D1: PWA/ออฟไลน์ — manifest, sw.js (รุ่น/รายการ shell จาก build_site.pwaFiles, กติกาว่าคำขอไหนแคช/ไม่แตะ), pwaTiles (≤300 แผ่น ซูม 9–13)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { ROOT, HTML, grab, load } = require('./helpers.cjs');
const { pwaFiles } = require('../scripts/build_site');

test('manifest: ชื่อ/เริ่มที่หน้าแรก/standalone/ไอคอน 192+512+maskable มีไฟล์จริง · index.html ลิงก์ manifest', () => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.ok(m.name && m.short_name && m.short_name.length <= 15, m.short_name);
  assert.deepEqual([m.start_url, m.scope, m.display, m.lang], ['./', './', 'standalone', 'th']);
  for (const s of ['192x192', '512x512']) assert.ok(m.icons.some(i => i.sizes === s && i.type === 'image/png'), s);
  assert.ok(m.icons.some(i => i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(ROOT, i.src)), i.src);
  assert.match(HTML, /<link rel="manifest" href="manifest\.webmanifest">/);
});

test('pwaFiles: sw.js ฉบับเผยแพร่มีรุ่น (sha) + รายการ shell · HTML เปลี่ยน = รุ่นเปลี่ยน', () => {
  const ix = { geo: 'data/emb/geo.11111111.json' };
  const a = pwaFiles(HTML, ix), b = pwaFiles(HTML + ' ', ix);
  assert.match(a.ver, /^[0-9a-f]{12}$/); assert.notEqual(a.ver, b.ver);
  assert.deepEqual(pwaFiles(HTML, ix).ver, a.ver, 'เหมือนเดิม = รุ่นเดิม');
  assert.ok(a.shell.includes('index.html') && a.shell.includes('manifest.webmanifest') && a.shell.includes('data/emb/geo.11111111.json'));
  assert.equal(a.shell.filter(s => /^fonts\/.+\.woff2$/.test(s)).length, 6);
  assert.ok(a.shell.some(s => /maplibre-gl\.min\.js$/.test(s)) && a.shell.some(s => /maplibre-gl\.min\.css$/.test(s)));
  assert.doesNotMatch(a.sw, /'dev'\/\*__SW_VERSION__\*\/|\/\*__SW_SHELL__\*\//);
  assert.ok(a.sw.includes(`const SW_VERSION = '${a.ver}'`));
  new vm.Script(a.sw); // syntax
});

// โหลด sw.js ใน vm แล้วยิงเหตุการณ์ fetch จำลอง — ดูว่าคำขอไหนถูก respondWith (แคช) และไหนปล่อยผ่าน
function sw(src) {
  const H = {}, ctx = { self: { registration: { scope: 'https://takiang71.github.io/fire-map-dpky/' }, addEventListener: (t, f) => H[t] = f, skipWaiting: async () => { }, clients: { claim: async () => { } } },
    caches: { match: async () => undefined, open: async () => ({ match: async () => undefined, put: async () => { }, addAll: async () => { } }), keys: async () => [], delete: async () => true },
    fetch: async () => ({ ok: true, clone() { return this } }), URL, Request: class { constructor(u) { this.url = u } }, Promise, setTimeout };
  vm.runInNewContext(src, ctx);
  const route = (url, o = {}) => { let hit = false; H.fetch({ request: { method: 'GET', url, mode: o.mode || 'cors', cache: o.cache || 'default' }, respondWith(p) { hit = true; p.catch(() => { }) }, waitUntil() { } }); return hit };
  return { H, route };
}
test('sw.js: แคชเฉพาะของเว็บเอง/MapLibre/OpenFreeMap · ไม่แตะ API ตรง ไทล์ Esri/Google และหน้าคู่มือ', () => {
  const { route, H } = sw(pwaFiles(HTML, {}).sw), S = 'https://takiang71.github.io/fire-map-dpky/';
  assert.ok(H.install && H.activate && H.fetch);
  const yes = [[S, { mode: 'navigate' }], [S + 'index.html?hs=1', { mode: 'navigate' }], [S + 'fonts/noto-sans-thai-thai-400.woff2'], [S + 'data/emb/adata.502b847f.json'],
    [S + 'live.json?t=1', { cache: 'no-store' }], [S + 'summary.json'], [S + 'data/dfr/index.json'], [S + 'data/burn/b4/x.json?v=2'], [S + 'data/dem15/13/6400/3766.png'], [S + 'data/dem14/14/12800/7532.png'], [S + 'data/chm15/12/3200/1883.png?v=1'],
    ['https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.min.js'], ['https://tiles.openfreemap.org/planet/20251105/12/3245/1888.pbf'], ['https://tiles.openfreemap.org/styles/positron']];
  for (const [u, o] of yes) assert.equal(route(u, o), true, 'ต้องแคช: ' + u);
  const no = [[S + 'manual/index.html', { mode: 'navigate' }], [S + 'manual/img/a.jpg'], [S + 'data/fuel/202601/12/1/2.png'], [S + 'data/dem15/13/6400/3766.png', { cache: 'reload' }],
    ['https://wildlandfire.thairen.net.th/landfirealertsmap_thailand/api/alerts?x=1'], ['https://api.open-meteo.com/v1/forecast?latitude=14'],
    ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/9/1/2'], ['https://mt1.google.com/vt/lyrs=s&x=1&y=2&z=3'],
    ['https://takiang71.github.io/other/live.json']];
  for (const [u, o] of no) assert.equal(route(u, o), false, 'ห้ามแตะ: ' + u);
});

test('pwaTiles: ไม่เกิน 300 แผ่น ซูมเริ่ม 9 ต่อเนื่อง · กรอบเล็กได้ถึงซูม 13 · กรอบใหญ่มาก = ไม่เก็บ', () => {
  const src = grab(/const lx=\(lo,z\)=>[^\n]*/) + '\n' + grab(/function pwaTiles\(bb\)\{[\s\S]*?\n return\{tiles:out,zmax\}\}/);
  const { pwaTiles } = load('const ZS=[9,13],MAXT=300;\n' + src, ['pwaTiles']);
  const all = pwaTiles([101.1, 13.6, 103.3, 14.7]); // ทั้งกลุ่มป่า
  assert.ok(all.tiles.length <= 300 && all.tiles.length > 0, String(all.tiles.length));
  assert.deepEqual([...new Set(all.tiles.map(t => t[0]))], Array.from({ length: all.zmax - 8 }, (_, i) => 9 + i));
  const small = pwaTiles([101.40, 14.40, 101.50, 14.47]); // ~11×8 กม.
  assert.equal(small.zmax, 13); assert.ok(small.tiles.length <= 300);
  const n13 = small.tiles.filter(t => t[0] === 13);
  assert.equal(new Set(n13.map(t => t.join())).size, n13.length, 'ไม่ซ้ำ');
  assert.equal(pwaTiles([90, 5, 115, 25]).tiles.length, 0, 'ทั้งภูมิภาค');
});

test('demList (เก็บความสูงออฟไลน์): รายการไทล์ = ไฟล์จริงใน data/dem15 + data/dem14 + data/chm15 ทุกแผ่น ไม่ขาดไม่เกิน', () => {
  const fs = require('node:fs'), path = require('node:path'), R = path.join(__dirname, '..');
  const { demList } = load(grab(/function demList\(d,j\)\{[\s\S]*?\n return\[\.\.\.s\][^\n]*\}/), ['demList']);
  for (const d of ['dem15', 'dem14', 'chm15']) {
    const have = []; const D = path.join(R, 'data', d);
    for (const z of fs.readdirSync(D)) if (/^\d+$/.test(z)) for (const x of fs.readdirSync(path.join(D, z))) for (const f of fs.readdirSync(path.join(D, z, x))) have.push('data/' + d + '/' + z + '/' + x + '/' + f);
    assert.deepEqual(demList(d, JSON.parse(fs.readFileSync(path.join(D, 'index.json'), 'utf8'))).sort(), have.sort());
  }
});

test('hsVec: เงาภูเขาบนฐานเวกเตอร์ — แอป (off) เสมอ · เรียบ/ถนน เฉพาะเมื่อเก็บความสูงครบ · ดาวเทียมไม่มี', () => {
  const src = grab(/const hsDem=[^\n]*/), f = v => load(src, ['hsVec'], { localStorage: { getItem: () => v } }).hsVec;
  assert.deepEqual(['off', 'detail', 'flat', 'sat'].map(f(null)), [true, false, false, false]);
  assert.deepEqual(['off', 'detail', 'flat', 'sat'].map(f('{"ok":0,"n":9}')), [true, false, false, false]);
  assert.deepEqual(['off', 'detail', 'flat', 'sat'].map(f('{"ok":1,"n":9}')), [true, true, true, false]);
  assert.deepEqual(['off', 'detail', 'flat', 'sat'].map(f('{"ok":0,"o":1,"n":9}')), [true, true, true, false]); /* ชุดเดิมครบ กำลังเพิ่มชุดละเอียด = เงาไม่หาย */
});

test('sw.js install: ไฟล์ชื่อมี hash/MapLibre ที่มีในแคช shell รุ่นก่อน = คัดลอก ไม่โหลดซ้ำ · index.html/ฟอนต์/ไฟล์ใหม่ = โหลด · โหลดล้ม = ติดตั้งไม่สำเร็จ', async () => {
  const S = 'https://takiang71.github.io/fire-map-dpky/', ML = 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.min.js';
  const P = pwaFiles(HTML, { adata: 'data/emb/adata.aaaaaaaa.json', geo: 'data/emb/geo.bbbbbbbb.json' }, { ix: { ul: 'js/ul.cccccccc.js' }, code: {} });
  const run = async (fail) => {
    const store = { 'shell-old': new Map([[S + 'data/emb/geo.bbbbbbbb.json', 'G'], [S + 'js/ul.cccccccc.js', 'U'], [ML, 'M'], [S + 'index.html', 'OLD'], [S + 'fonts/noto-sans-thai-thai-400.woff2', 'F']]) };
    const got = [], how = {}, H = {};
    const ctx = { self: { registration: { scope: S }, addEventListener: (t, f) => H[t] = f, skipWaiting: async () => { }, clients: { claim: async () => { } } },
      caches: { keys: async () => Object.keys(store), open: async k => { const m = store[k] || (store[k] = new Map()); return { match: async u => m.get(typeof u === 'string' ? u : u.url), put: async (q, r) => m.set(typeof q === 'string' ? q : q.url, r) } }, delete: async () => true },
      fetch: async q => { got.push(q.url); how[q.url] = q.cache; return fail && q.url.endsWith('index.html') ? { ok: false, status: 500 } : { ok: true, body: 'NET' } },
      URL, Request: class { constructor(u, o) { this.url = new URL(u, S + 'sw.js').href; this.cache = o && o.cache } }, Promise, setTimeout };
    vm.runInNewContext(P.sw, ctx);
    let p; H.install({ waitUntil: x => p = x }); await p.then(() => { }, e => { throw e });
    return { got, how, neu: store['shell-' + P.ver] };
  };
  const { got, how, neu } = await run(false);
  for (const u of [S + 'data/emb/geo.bbbbbbbb.json', S + 'js/ul.cccccccc.js', ML]) { assert.ok(!got.includes(u), 'ไม่โหลดซ้ำ: ' + u); assert.notEqual(neu.get(u), undefined, 'คัดลอกแล้ว: ' + u) }
  for (const u of [S + 'index.html', S + 'data/emb/adata.aaaaaaaa.json', S + 'fonts/noto-sans-thai-thai-400.woff2']) assert.ok(got.includes(u), 'ต้องโหลด: ' + u);
  assert.equal(neu.get(S + 'index.html').body, 'NET', 'index.html ใช้ของใหม่');
  // 24 ธ.ค. 69: ชื่อมี hash = ใช้แคช HTTP ที่หน้าเว็บเพิ่งโหลด (ไม่ดาวน์โหลดซ้ำ) · ชื่อไม่มี hash = ถามเซิร์ฟเวอร์เสมอ
  assert.equal(how[S + 'data/emb/adata.aaaaaaaa.json'], 'default');
  for (const u of ['index.html', 'manifest.webmanifest', 'fonts/noto-sans-thai-thai-400.woff2', 'img/icon.svg']) assert.equal(how[S + u], 'no-cache', u);
  assert.equal(neu.size, P.shell.length, 'ครบทุกไฟล์');
  await assert.rejects(run(true), /precache/);
});

test("sw.js cacheFirst: ปกติตอบจากแคชไม่ต่อเน็ต · cache:'reload' (หน้าเว็บกู้ไฟล์เสีย 25 ธ.ค. 69) = ขอใหม่ทับของเดิม · ขอไม่ได้ = สำเนาเดิม · 404 = ส่งต่อ ไม่ทับ", async () => {
  const S = 'https://takiang71.github.io/fire-map-dpky/', U = S + 'js/app.aaaaaaaa.js', P = pwaFiles(HTML, {}), H = {}, put = [], got = []; let net = () => ({ ok: true, status: 200, body: 'NEW', clone() { return this } });
  const ctx = { self: { registration: { scope: S }, addEventListener: (t, f) => H[t] = f, clients: {} }, caches: { open: async () => ({ match: async () => ({ body: 'OLD' }), put: async (k, r) => { put.push([k, r.body]) } }) },
    fetch: async q => { got.push(q.url); return net() }, URL, Request: class { constructor(u) { this.url = u } }, Promise, setTimeout };
  vm.runInNewContext(P.sw, ctx);
  const go = async cache => { put.length = got.length = 0; let p; H.fetch({ request: { method: 'GET', url: U, mode: 'no-cors', cache }, respondWith: x => { p = x } }); const r = await p; return [r.body, got.length, put.length] };
  assert.deepEqual(await go('default'), ['OLD', 0, 0]);
  assert.deepEqual(await go('reload'), ['NEW', 1, 1]); assert.deepEqual(put[0], [U, 'NEW']);
  net = () => { throw new Error('offline') }; assert.deepEqual(await go('reload'), ['OLD', 1, 0]);
  net = () => ({ ok: false, status: 404, body: 'NF', clone() { return this } }); assert.deepEqual(await go('reload'), ['NF', 1, 0]);
});

test('ป้ายออฟไลน์: pwaFit เลือกที่ว่างแรกที่ไม่ทับกล่องอื่น · ไม่มีที่ว่าง = null · ป้ายมีแค่ "ออฟไลน์" เวลาอยู่ในรายละเอียด', () => {
  const { pwaFit } = load(grab(/const pwaFit=[^\n]*/), ['pwaFit']);
  const O = [[12, 12, 373, 83], [12, 89, 235, 116], [12, 126, 54, 168]]; // พิกัด / ดาวเทียม / แชท (ภาคสนาม 385 px)
  assert.deepEqual(pwaFit([[62, 133], [12, 124]], O, 82, 28), [62, 133]);
  assert.deepEqual(pwaFit([[96, 8], [12, 124], [12, 172]], O, 82, 28), [12, 172], 'ตำแหน่งเดิมกลางบนจอทับพิกัด = ข้าม');
  assert.equal(pwaFit([[96, 8]], O, 82, 28), null);
  const b = grab(/function pwaBar\(\)\{[\s\S]*?\nfunction pwaOp/);
  assert.match(b, /<span role="status">ออฟไลน์<\/span><\/button>/); assert.match(b, /'pwa-d'\)\.innerHTML=[^\n]*hm\(t\)/);
});
