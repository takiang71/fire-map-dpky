// แอป Android เฟส 1 (docs/android-app-plan.md): จุดเกาะใน index.html (fetchT → window.APF, ไม่ใช้ sw.js ใน Capacitor) · build_app.js (แทน CDN, ap.js, manifest) · ไลบรารีใน app/vendor ตรง SRI
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { ROOT, HTML, grab, load } = require('./helpers.cjs');
const { vendorize, appHtml, VENDOR, MANIFEST } = require('../scripts/build_app'), { inlCss } = require('../scripts/build_site');

const SRC = [grab(/const DBG=[^\n]*/), grab(/const dbg=[^\n]*/), grab(/const FTO=[^\n]*/), grab(/function fetchT\(u,opt,ms\)\{[\s\S]*?throw e\}\)\}/)].join('\n');
const env = window => {
  const calls = [];
  const fetch = (u, o) => { calls.push(['fetch', u]); return Promise.resolve({ ok: true, u }) };
  const W = load(SRC, ['fetchT'], { window, location: { search: '' }, fetch, AbortSignal, AbortController, DOMException, console });
  return Object.assign(W, { calls });
};

test('fetchT: ไม่มี window.APF (เว็บ) = fetch เดิม · มี APF (แอป) = ส่ง url/opt(มี signal)/เวลารอ ให้ APF', async () => {
  const A = env({ AbortSignal });
  assert.equal((await A.fetchT('live.json', {}, 1000)).u, 'live.json');
  assert.deepEqual(A.calls, [['fetch', 'live.json']]);
  const seen = [], B = env({ AbortSignal, APF: (u, o, ms) => { seen.push([u, !!o.signal, ms]); return Promise.resolve({ ok: true, apf: 1 }) } });
  assert.equal((await B.fetchT('live.json?t=1', { cache: 'no-store' }, 1234)).apf, 1);
  assert.deepEqual(seen, [['live.json?t=1', true, 1234]]);
  assert.deepEqual(B.calls, [], 'ไม่เรียก fetch ตรงเมื่อมี APF');
});

test('pwa: ไม่ลงทะเบียน sw.js เมื่อรันใน Capacitor (OK มีเงื่อนไข !window.Capacitor)', () => {
  assert.match(HTML, /const OK=\/\^https\?:\$\/\.test\(location\.protocol\)&&'serviceWorker' in navigator&&!window\.Capacitor/);
});

test('app/vendor: ทุกไฟล์ใน VENDOR มีอยู่ · ไฟล์ที่ index.html ใส่ integrity ไว้ ต้องตรง sha384', () => {
  for (const [k, f] of Object.entries(VENDOR)) {
    const p = path.join(ROOT, 'app', 'vendor', f);
    assert.ok(fs.existsSync(p), f);
    const i = HTML.indexOf('https://cdnjs.cloudflare.com/ajax/libs/' + k);
    if (i < 0) continue;
    const m = HTML.slice(i, i + 300).match(/integrity=["'](sha384-[^"']+)/);
    if (m) assert.equal('sha384-' + crypto.createHash('sha384').update(fs.readFileSync(p)).digest('base64'), m[1], f);
  }
});

test('build_app: แทน URL cdnjs ทุกตัวที่ index.html ใช้ · ลบ manifest · แทรก ap.js ก่อน </head> แรก', () => {
  const ap = '/*AP*/window.AP={}';
  const r = appHtml(HTML, ap);
  assert.ok(!r.html.includes('https://cdnjs.cloudflare.com/ajax/libs/'), 'ไม่เหลือ cdnjs');
  for (const k of ['maplibre-gl/4.7.1/maplibre-gl.min.css', 'maplibre-gl/4.7.1/maplibre-gl.min.js']) assert.ok(r.n[k] >= 1, k);
  assert.ok(r.html.includes('src="vendor/maplibre-gl.min.js"'));
  assert.ok(!r.html.includes(MANIFEST));
  const a = r.html.indexOf(ap);
  assert.ok(a > 0 && a < r.html.indexOf('</head>') && r.html.indexOf('</head>') < r.html.indexOf('<body'));
  assert.equal(vendorize('x https://cdnjs.cloudflare.com/ajax/libs/proj4js/2.11.0/proj4.js', '../').text, 'x ../vendor/proj4.js');
  /* หน้าเผยแพร่ฝัง CSS ของ MapLibre แล้ว (build_site.inlCss) = นับว่ามีครบ ไม่หยุดการสร้างแอป */
  const q = appHtml(inlCss(HTML), ap); assert.equal(q.n['maplibre-gl/4.7.1/maplibre-gl.min.css'], 1); assert.ok(!q.html.includes('maplibre-gl.min.css" integrity') && !q.html.includes('https://cdnjs.cloudflare.com/ajax/libs/'));
  assert.throws(() => appHtml('<html><head></head><body></body></html>', ap), /manifest/);
});

const AP_SRC = fs.readFileSync(path.join(ROOT, 'app', 'src', 'ap.js'), 'utf8');
// สภาพแวดล้อมจำลองของ WebView + ปลั๊กอิน Capacitor (บันทึกทุกการเรียกลง calls) · vis = รายการ id ที่ "มองเห็น" (ใช้กับปุ่ม Back)
function apEnvSrc(src, o) { return apEnv(o, src) }
function apEnv({ native = true, docsFail = false, shareErr = null, bgErr = null, net = true, fx = null } = {}, src = null) {
  const calls = [], listeners = {}, vis = ['map'], cls = [];
  class Blob0 { constructor(p, o = {}) { this.p = p; this.type = o.type || '' } }
  class File0 extends Blob0 { constructor(p, n, o) { super(p, o); this.name = n } }
  class A0 { constructor() { this.attrs = {} } hasAttribute(k) { return k in this.attrs } getAttribute(k) { return this.attrs[k] } click() { calls.push(['nativeClick', this.href]) } }
  class IF0 { }
  Object.defineProperty(IF0.prototype, 'contentWindow', { configurable: true, get() { return this._w } });
  class FR { readAsDataURL(b) { this.result = 'data:' + b.type + ';base64,' + Buffer.from(String(b.p)).toString('base64'); setTimeout(() => this.onload()) } }
  const el = id => ({ id, getClientRects: () => vis.includes(id) ? [1] : [] });
  const document = {
    title: 'แผนที่ไฟป่า', documentElement: { classList: { add: c => cls.push(c), contains: c => cls.includes(c) } }, body: { className: '' }, activeElement: null,
    addEventListener: (k, f) => { (listeners['doc:' + k] = listeners['doc:' + k] || []).push(f) },
    querySelectorAll: () => ['map', 'md', 'right'].map(el), querySelector: q => q === '#seg [data-b="off"]' ? { click: () => { calls.push(['offClick']); S.base = 'off' } } : null, getElementById: id => id === 'right' ? { className: vis.includes('right') ? 'open' : '' } : null,
    dispatchEvent: ev => { calls.push(['key', ev.key]); if (ev.key === 'Escape' && vis.length > 1) vis.pop(); return true },
  };
  const P = {
    SystemBars: { setStyle: async o => { calls.push(['bars', o.style]) } },
    Filesystem: { writeFile: async o => { calls.push(['write', o.directory, o.path]); if (docsFail && o.directory === 'DOCUMENTS') throw new Error('no perm'); return { uri: 'file:///' + o.directory + '/' + o.path } } },
    Share: { share: async o => { calls.push(['share', o]); if (shareErr) throw new Error(shareErr) } },
    Print: { print: async o => { calls.push(['print', o.name]) }, printHtml: async o => { calls.push(['printHtml', o.html, o.landscape]) } },
    App: { addListener: (k, f) => { listeners['app:' + k] = f }, exitApp: () => calls.push(['exit']) },
    Network: { getStatus: async () => ({ connected: net }), addListener: (k, f) => { listeners['net:' + k] = f } },
    ApPerm: { requestPermissions: async o => { calls.push(['perm', o.permissions.join()]) } },
    BackgroundGeolocation: {
      addWatcher: async (o, cb) => { calls.push(['bgAdd', o.backgroundTitle]); if (bgErr) throw new Error(bgErr); listeners.bg = cb; return 'w1' },
      removeWatcher: async o => { calls.push(['bgRm', o.id]); listeners.bg = null },
    },
  };
  /* สถานะเว็บที่ ap.js อ่าน (TK/LOC/locFix ของ index.html) */
  const TK = { on: false, ps: false, sv: 0 }, LOC = { w: 1, q: null }, fixes = [], S = { base: 'natural' }, events = [];
  const locFix = p => { LOC.q = p; fixes.push(p) };
  const navigator = {}, window = native ? { Capacitor: { isNativePlatform: () => true, Plugins: P }, dispatchEvent: e => events.push(e.type), addEventListener: (k, f) => { listeners['win:' + k] = f } } : {};
  const toasts = [], fetch = fx || (async u => ({ ok: true, status: 200, blob: async () => new Blob0(['เนื้อหา ' + u], { type: 'text/csv' }) }));
  /* Cache API / localStorage จำลอง (APF เฟส 5) */
  const store = new Map(), ls = {}, caches = { open: async () => ({ match: async k => store.get(k), put: async (k, r) => { store.set(k, r) } }) }, localStorage = { getItem: k => ls[k] ?? null, setItem: (k, v) => { ls[k] = String(v) } };
  const env = { window, document, navigator, HTMLAnchorElement: A0, HTMLIFrameElement: IF0, FileReader: FR, Blob: Blob0, fetch, DOMException, KeyboardEvent: class { constructor(k, o) { this.type = k; Object.assign(this, o) } }, toast: m => toasts.push(m), TK, LOC, locFix, tkWake: () => calls.push(['tkWake']), tkBar: () => { }, setInterval: () => 0, S, Event: class { constructor(t) { this.type = t } }, location: { origin: 'https://localhost', href: 'https://localhost/' }, URL, caches, localStorage };
  new Function(...Object.keys(env), src || AP_SRC)(...Object.values(env));
  return { ...env, store, ls, calls, listeners, vis, cls, toasts, File: File0, P, fixes, events, tick: () => new Promise(r => setTimeout(r, 200)) };
}

test('ap.js: แถบสถานะตามโหมดมืด (ไอคอนขาวเมื่อมี html.dmo) · ไม่สั่งซ้ำเมื่อไม่เปลี่ยน', () => {
  const e = apEnv(), st = () => e.calls.filter(c => c[0] === 'bars').map(c => c[1]).join();
  assert.equal(st(), 'LIGHT');
  e.cls.push('dmo'); e.window.AP.bars(); e.window.AP.bars();
  assert.equal(st(), 'LIGHT,DARK');
  e.cls.splice(e.cls.indexOf('dmo'), 1); e.window.AP.bars();
  assert.equal(st(), 'LIGHT,DARK,LIGHT');
});

test('ap.js: นอก Capacitor ไม่ทำอะไร (ไม่แตะ a.click/print/share) · ไม่มี // ท้ายบรรทัดที่มีโค้ด', () => {
  const E = apEnv({ native: false });
  assert.equal(E.window.AP.native, false);
  assert.deepEqual(E.cls, []);
  assert.equal(E.navigator.share, undefined);
  assert.equal(E.window.print, undefined);
  for (const l of AP_SRC.replace(/\/\*[\s\S]*?\*\//g, '').split('\n')) assert.ok(!/\S.*\/\//.test(l.replace(/'[^']*'/g, '')), 'มี // ท้ายบรรทัด: ' + l);
});

test('ap.js ดาวน์โหลด: a.click() ที่มี download → Documents/FireMapDPKY + แผ่นแชร์ · Documents ไม่ได้ = แคช · ไม่มี download = click เดิม', async () => {
  const E = apEnv(), a = new E.HTMLAnchorElement();
  a.href = 'blob:x'; a.attrs.download = 'hotspots_DPKY:ก.csv'; a.click(); await E.tick();
  assert.deepEqual(E.calls.filter(c => c[0] === 'write').map(c => c.slice(1)), [['DOCUMENTS', 'FireMapDPKY/hotspots_DPKY_ก.csv']], 'ตัดอักขระที่ห้ามในชื่อไฟล์');
  const sh = E.calls.find(c => c[0] === 'share')[1];
  assert.deepEqual(sh.files, ['file:///DOCUMENTS/FireMapDPKY/hotspots_DPKY_ก.csv']);
  assert.match(E.toasts.join(), /Documents\/FireMapDPKY/);
  const b = new E.HTMLAnchorElement(); b.href = 'https://x/'; b.click();
  assert.deepEqual(E.calls.at(-1), ['nativeClick', 'https://x/']);
  const F = apEnv({ docsFail: true }), c = new F.HTMLAnchorElement(); c.href = 'blob:y'; c.attrs.download = 'a.png'; c.click(); await F.tick();
  assert.deepEqual(F.calls.filter(x => x[0] === 'write').map(x => x[1]), ['DOCUMENTS', 'CACHE']);
  assert.ok(F.calls.some(x => x[0] === 'share'));
});

test('ap.js แชร์: navigator.share/canShare มีในแอป · ไฟล์เขียนแคชก่อน · ยกเลิก = AbortError (โค้ดเว็บเงียบ)', async () => {
  const E = apEnv(), f = new E.File(['png'], 'ภาพ.png', { type: 'image/png' });
  assert.equal(E.navigator.canShare({ files: [f] }), true);
  assert.equal(E.navigator.canShare({ text: 'x' }), true);
  assert.equal(E.navigator.canShare({}), false);
  await E.navigator.share({ title: 't', text: 'ข้อความ', files: [f] });
  const sh = E.calls.find(c => c[0] === 'share')[1];
  assert.deepEqual([sh.title, sh.text, sh.files], ['t', 'ข้อความ', ['file:///CACHE/share/ภาพ.png']]);
  const G = apEnv({ shareErr: 'Share canceled' });
  await assert.rejects(G.navigator.share({ text: 'x' }), e => e.name === 'AbortError');
});

test('ap.js พิมพ์: window.print → Print.print · iframe.contentWindow.print → printHtml (ภาพ blob: เป็น data: · ภาพแนวนอน = กระดาษแนวนอน)', async () => {
  const E = apEnv();
  E.window.print(); await E.tick();
  assert.deepEqual(E.calls.find(c => c[0] === 'print'), ['print', 'แผนที่ไฟป่า']);
  const f = new E.HTMLIFrameElement(), img = { src: 'blob:img1', naturalWidth: 3508, naturalHeight: 2480, getAttribute: () => 'blob:img1' };
  f._w = { document: { title: 'แผนที่', images: [img], documentElement: { outerHTML: '<html><body><img src="blob:img1"></body></html>' } } };
  f.contentWindow.print(); await E.tick();
  const [, h, land] = E.calls.find(c => c[0] === 'printHtml');
  assert.equal(land, true, 'ภาพกว้างกว่าสูง = กระดาษแนวนอน');
  assert.ok(h.startsWith('<!doctype html><html>') && !h.includes('blob:') && h.includes('src="data:'), h);
});

test('ap.js ปุ่ม Back: มีแผงเปิด = ส่ง Escape แล้วปิด · ไม่มีอะไรปิด = เตือนครั้งแรก ออกเมื่อกดซ้ำภายใน 2 วิ', async () => {
  const E = apEnv(); E.vis.push('md');
  assert.equal(typeof E.listeners['app:backButton'], 'function');
  assert.equal(await E.window.AP.back(), 'closed');
  assert.deepEqual(E.vis, ['map']);
  assert.equal(await E.window.AP.back(), 'hint');
  assert.match(E.toasts.at(-1), /อีกครั้งเพื่อออก/);
  assert.equal(await E.window.AP.back(), 'exit');
  assert.deepEqual(E.calls.at(-1), ['exit']);
});

test('โปรเจกต์ Capacitor (เฟส 3): appId คงที่ · webDir www · https · สิทธิ์ตำแหน่ง/กล้อง · ไม่ใช้ http ไม่เข้ารหัส', () => {
  const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'capacitor.config.json'), 'utf8'));
  assert.equal(c.appId, 'io.github.takiang71.firemap', 'appId ห้ามเปลี่ยนหลังแจกแอป (อัปเดตทับไม่ได้)');
  assert.equal(c.webDir, 'www');
  assert.equal(c.server.androidScheme, 'https', 'origin https://localhost → BN_BASE/LIVE_FILE ใช้ไฟล์ในแอป');
  assert.equal(c.android.allowMixedContent, false);
  const m = fs.readFileSync(path.join(ROOT, 'app', 'android', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
  for (const p of ['INTERNET', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'CAMERA']) assert.match(m, new RegExp('android\.permission\.' + p + '"'), p);
  assert.match(m, /usesCleartextTraffic="false"/);
  const g = fs.readFileSync(path.join(ROOT, 'app', 'android', 'app', 'build.gradle'), 'utf8');
  assert.match(g, /applicationId "io\.github\.takiang71\.firemap"/);
});

test('ap.js เฟส 4b: บันทึกเส้นทางขณะจอดับ — TK เริ่ม = ขอสิทธิ์แจ้งเตือน + เปิดตัวเฝ้าเบื้องหลัง · ป้อน locFix เฉพาะจุดใหม่กว่า · หยุดชั่วคราว/หยุด = ปิด', async () => {
  const E = apEnv(), A = E.window.AP;
  assert.equal(A.bgt, true, 'มีปลั๊กอิน = เว็บไม่ขอกันจอดับ/ไม่นับขาดช่วง');
  A.bgTick(); await E.tick();
  assert.ok(!E.calls.some(c => c[0] === 'bgAdd'), 'ยังไม่บันทึก = ไม่เปิด');
  E.TK.on = true; A.bgTick(); A.bgTick(); await E.tick();
  assert.deepEqual(E.calls.filter(c => /^(perm|bgAdd)$/.test(c[0])), [['perm', 'notify'], ['bgAdd', 'กำลังบันทึกเส้นทาง']], 'เปิดครั้งเดียว');
  E.listeners.bg({ latitude: 14.4, longitude: 101.4, accuracy: 8, altitude: 700, bearing: 90, speed: 1.2, time: 1000 });
  E.listeners.bg({ latitude: 14.41, longitude: 101.4, accuracy: 8, time: 900 });
  E.listeners.bg({ latitude: 14.42, longitude: 101.4, accuracy: 8, time: 2000 });
  assert.deepEqual(E.fixes.map(p => [p.timestamp, p.coords.latitude]), [[1000, 14.4], [2000, 14.42]], 'จุดเก่ากว่า LOC.q ไม่ป้อน');
  assert.equal(E.fixes[0].coords.altitude, 700);
  assert.equal(E.fixes[1].coords.altitude, null);
  E.TK.ps = true; A.bgTick(); await E.tick();
  assert.deepEqual(E.calls.at(-1), ['bgRm', 'w1']);
  const F = apEnv({ bgErr: 'Location services disabled' }); F.TK.on = true; F.window.AP.bgTick(); await F.tick();
  assert.equal(F.window.AP.bgt, false, 'เปิดไม่ได้ = กลับไปแบบเว็บ (กันจอดับ + นับขาดช่วง)');
  assert.ok(F.calls.some(c => c[0] === 'tkWake'));
  assert.match(F.toasts.join(), /บันทึกขณะจอดับไม่ได้/);
});

test('index.html เฟส 4b: จุดเกาะ tkBg — กันจอดับ/ขาดช่วง/ข้อความ ใช้ AP.bgt', () => {
  const h = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(h.includes('const tkBg=()=>!!(window.AP&&AP.bgt);'));
  assert.ok(h.includes('async function tkWake(){if(!TK.on||TK.ps||tkBg())return;'));
  assert.ok(h.includes('if(g>2e4&&!TK.ps&&!tkBg()){TK.gap.push('));
  const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'capacitor.config.json'), 'utf8'));
  assert.equal(c.android.useLegacyBridge, true, 'ไม่ตั้ง = ตำแหน่งเบื้องหลังหยุดหลัง 5 นาที');
});

test('app_basemap (เฟส 2): ไทล์ครอบกลุ่มป่าทุกซูม · style ชี้ไฟล์ในแอป ชื่อไทย ไม่มี Noto Sans Medium (OpenFreeMap ไม่มี)', () => {
  const { tileList, makeStyle, BBOX, MAXZ, BASE } = require('../scripts/app_basemap.js');
  const L = tileList(), zs = new Set(L.map(t => t[0]));
  assert.equal(zs.size, MAXZ + 1);
  /* ที่ทำการอุทยานแห่งชาติเขาใหญ่ ~101.37,14.44 ต้องมีแผ่นซูม 14 */
  const x = Math.floor((101.37 + 180) / 360 * 16384), r = 14.44 * Math.PI / 180, y = Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 16384);
  assert.ok(L.some(t => t[0] === 14 && t[1] === x && t[2] === y));
  assert.ok(L.length < 12000, 'จำนวนแผ่น ' + L.length);
  let opt;
  const st = makeStyle((src, fl, o) => { opt = [src, fl, o]; return [{ id: 'a', layout: { 'text-font': ['Noto Sans Medium'] } }, { id: 'b', layout: { 'text-font': ['case', true, ['literal', ['Noto Sans Medium']], ['literal', ['Noto Sans Regular']]] } }, { id: 'c' }] }, 'FL', '20261202');
  assert.deepEqual(opt, ['protomaps', 'FL', { lang: 'th' }]);
  assert.ok(!JSON.stringify(st.layers).includes('Medium'));
  assert.deepEqual(st.layers[0].layout['text-font'], ['Noto Sans Bold']);
  assert.equal(st.sources.protomaps.tiles[0], BASE + 't/{z}/{x}/{y}.pbf');
  assert.deepEqual(st.sources.protomaps.bounds, BBOX);
  assert.ok(st.glyphs.startsWith('https://localhost/basemap/fonts/') && /OpenStreetMap/.test(st.sources.protomaps.attribution));
});

test('ap.js เฟส 2: AP.offStyle มีเฉพาะเมื่อ build_app ใส่แผนที่ฐาน (__AP_OFF__ = 1)', () => {
  assert.equal(apEnv().window.AP.offStyle, null);
  assert.ok(AP_SRC.includes("'__AP_OFF__' === '1'"));
  assert.ok(fs.readFileSync(path.join(ROOT, 'scripts', 'build_app.js'), 'utf8').includes(".split('__AP_OFF__').join(off ? '1' : '')"));
});

test('index.html เฟส 2: จุดเกาะแผนที่ฐานออฟไลน์ — STY.off จาก AP.offStyle · ปุ่ม "ในเครื่อง" ก่อนผูก onclick · เว็บไม่มี off', () => {
  const h = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const a = h.indexOf("if(window.AP&&AP.offStyle)STY.off=AP.offStyle;if(S.base==='off'&&!STY.off)S.base='natural';");
  assert.ok(a > h.indexOf('const STY=') && a < h.indexOf('new maplibregl.Map('), 'ต้องตั้งก่อนสร้างแผนที่');
  const b = h.indexOf(`if(STY.off)$('#seg').insertAdjacentHTML('beforeend','<button data-b="off"`);
  assert.ok(b > 0 && b < h.indexOf("$$('#seg button').forEach(b=>b.onclick="), 'ปุ่มต้องมีก่อนผูก onclick');
  assert.ok(h.includes(`S.base==='off'?'© Protomaps © OSM'`));
  assert.ok(h.includes(`u.dataset.off?'off':`));
});

test('ap.js เฟส 2: navigator.onLine จากปลั๊กอิน Network (WebView รายงาน true เสมอ) · ไม่มีเน็ต = ส่ง offline + สลับแผนที่ฐานในเครื่อง (เฉพาะเมื่อมี offStyle)', async () => {
  const src = AP_SRC.split("'__AP_OFF__'").join("'1'");
  const run = o => { const E = apEnv(o); return E };
  const E = run({ net: true }); await E.tick();
  assert.equal(E.navigator.onLine, true);
  assert.deepEqual(E.events, []);
  E.listeners['net:networkStatusChange']({ connected: false }); await E.tick();
  assert.equal(E.navigator.onLine, false);
  assert.deepEqual(E.events, ['offline'], 'ไม่มี offStyle = แค่ส่ง offline');
  E.listeners['net:networkStatusChange']({ connected: true });
  assert.deepEqual(E.events, ['offline', 'online']);
  assert.ok(src.includes("'1' === '1'"));
  /* มีแผนที่ฐานในเครื่อง: รันซ้ำด้วย ap.js ที่แทน __AP_OFF__ แล้ว */
  const G = apEnvSrc(src, { net: false }); await G.tick(); await G.tick();
  assert.equal(G.window.AP.offStyle, 'https://localhost/basemap/style.json');
  assert.ok(G.calls.some(c => c[0] === 'offClick'), 'เปิดแอปตอนไม่มีเน็ต = กดปุ่มในเครื่อง');
  assert.equal(G.S.base, 'off');
  assert.ok(G.events.includes('offline'));
  assert.match(G.toasts.join(), /แผนที่ฐานในเครื่อง/);
});

/* ---------- เฟส 5: window.APF ---------- */
/* เว็บจำลอง: fx(u) → {ok,status,src} · on = เน็ตใช้ได้ · have = path ที่มีในแอป */
function apfEnv({ on = true, webStatus = 200, have = ['live.json', 'data/admin.json', 'data/emb/geo.1.json'], net = true } = {}) {
  const log = [];
  const R = (status, src) => ({ ok: status >= 200 && status < 300, status, src, clone() { return Object.assign({}, this, { cl: 1 }) } });
  const fx = async (u, o) => {
    log.push([u, !!(o && o.signal)]);
    if (u.startsWith('https://takiang71.github.io/')) { if (!on) throw new TypeError('Failed to fetch'); return R(webStatus, 'web') }
    if (u.startsWith('https://localhost/')) { const p = decodeURIComponent(u.slice(18)); return have.includes(p) ? R(200, 'app') : R(404, 'app') }
    return R(200, 'ext');
  };
  return Object.assign(apEnv({ fx, net }), { log });
}
test('APF route: ชั้นที่ 2 / ไฟล์ในแอป / โดเมนอื่น · URL เต็มของ Pages = path เดียวกัน · ตัด query', () => {
  const E = apfEnv(), r = u => E.window.AP.route(u);
  assert.deepEqual(r('live.json?t=1'), { k: 'l2', p: 'live.json', q: '?t=1' });
  assert.equal(r('https://takiang71.github.io/fire-map-dpky/summary.json').k, 'l2');
  for (const p of ['watch.json', 'risk.json', 'reports.json', 'data/dfr/index.json', 'data/burn/index.json?h=3', 'data/burn/b4/2569-10.json?v=x', 'data/gfs_vr.json', 'data/tle.json', 'reports/index.json', 'data/fuel/index.json', 'data/ba/index.json', 'data/cdd/index.json', 'data/rsv/index.json?t=1', 'data/rvr/hist.json', 'data/rain/index.json', 'data/ndmi/index.json']) assert.equal(r(p).k, 'l2', p);
  for (const p of ['data/admin.json', 'data/ftype/ftype.json', 'data/emb/geo.1.json', 'data/dem15/index.json', 'basemap/style.json', 'data/fuel/b4/1/2/3.png', 'index.html']) assert.equal(r(p).k, 'app', p);
  for (const u of ['https://api.open-meteo.com/v1/forecast', 'https://takiang71.github.io/other/x.json', 'https://fire-layers.x.workers.dev/reports']) assert.equal(r(u).k, 'ext', u);
});
test('ภาพก่อน/หลังไฟในแอป: <img> ใช้ URL เต็มของเว็บ (ไม่ผ่าน APF) · build_app ไม่ใส่ data/ba ลง APK', () => {
  const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), b = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'build_app.js'), 'utf8');
  assert.ok(h.includes("BA_IMG=window.AP?EMB_SITE+'data/ba/':BA_BASE"));
  assert.deepEqual([...h.matchAll(/BA_BASE\+'([^']*)'/g)].map(m => m[1]), ['more.json', 'index.json'], 'BA_BASE+ ใช้ได้เฉพาะ JSON (APF ชั้นที่ 2) ภาพต้องใช้ BA_IMG');
  assert.equal(h.split('BA_BASE+').length - 1, 2);
  assert.ok(b.includes("rel === 'data/' && e.name === 'ba'"));
});
test('APF ชั้นที่ 2: มีเน็ต = Pages (query เดิม) + เก็บสำเนา · เน็ตล้ม = สำเนา · ไม่มีสำเนา = ไฟล์ในแอป (ไม่ส่ง signal ที่หมดเวลาแล้ว)', async () => {
  const E = apfEnv();
  const a = await E.window.APF('live.json?t=5', { signal: {} }, 1000);
  assert.equal(a.src, 'web'); assert.equal(E.log[0][0], 'https://takiang71.github.io/fire-map-dpky/live.json?t=5');
  await E.tick(); assert.ok(E.store.get('https://localhost/__l2/live.json').cl, 'เก็บ clone ลง Cache'); assert.ok(JSON.parse(E.ls['ap-l2t'])['live.json'] > 0);
  assert.equal(E.window.AP.src['live.json'], 'web');
  const F = apfEnv({ on: false });
  F.store.set('https://localhost/__l2/live.json', { ok: true, status: 200, src: 'copy' });
  assert.equal((await F.window.APF('live.json?t=6', { signal: {} })).src, 'copy');
  const G = apfEnv({ on: false });
  const g = await G.window.APF('live.json?t=7', { signal: {} });
  assert.equal(g.src, 'app'); assert.deepEqual(G.log.at(-1), ['https://localhost/live.json', false]);
  const H = apfEnv({ on: false });
  await assert.rejects(H.window.APF('watch.json', {}), /Failed to fetch/, 'ไม่มีทั้งเว็บ/สำเนา/ในแอป = โยน error เดิม');
});
test('APF ชั้นที่ 2: Pages ตอบ 404/5xx = ใช้สำเนา/ในแอป · ไม่มีเน็ต (ปลั๊กอิน Network) = ไม่ลองเว็บ · ผู้ใช้ยกเลิก = โยนต่อ', async () => {
  const E = apfEnv({ webStatus: 503 });
  assert.equal((await E.window.APF('live.json', {})).src, 'app');
  const F = apfEnv({ webStatus: 404 });
  assert.equal((await F.window.APF('risk.json', {})).status, 404, 'ไม่มีทั้งสองที่ = คืนคำตอบของเว็บ');
  const G = apfEnv({ net: false }); await G.tick();
  await G.window.APF('live.json', {}); assert.ok(!G.log.some(l => l[0].includes('github.io')), 'ออฟไลน์ไม่รอเว็บ');
  const fx = async () => { const e = new Error('x'); e.name = 'AbortError'; throw e };
  const H = apEnv({ fx }); await assert.rejects(H.window.APF('live.json', {}), e => e.name === 'AbortError');
});
test('APF ไฟล์อื่นของแอป: ในแอปก่อน · ไม่มี (404) = ลอง Pages · basemap/vendor ไม่ลองเว็บ · POST/โดเมนอื่น = fetch ตรง', async () => {
  const E = apfEnv();
  assert.equal((await E.window.APF('data/admin.json', {}, 6e4)).src, 'app'); assert.equal(E.log.length, 1);
  assert.equal((await E.window.APF('data/fuel/b4/9/1/2.png?v=1', {})).src, 'web');
  assert.equal((await E.window.APF('basemap/t/1/2/3.pbf', {})).status, 404); assert.ok(!E.log.some(l => l[0].includes('github.io/fire-map-dpky/basemap')));
  assert.equal((await E.window.APF('https://api.open-meteo.com/x', {})).src, 'ext');
  assert.equal((await E.window.APF('live.json', { method: 'POST' })).src, 'ext', 'POST = fetch(u) ตรง ไม่ผ่านชั้นที่ 2'); assert.equal(E.log.at(-1)[0], 'live.json');
});
test('APF: SITE ใน ap.js ตรงกับ EMB_SITE ของ index.html', () => {
  const m = HTML.match(/const EMB_SITE='([^']+)'/);
  assert.ok(AP_SRC.includes("var SITE = '" + m[1] + "'"));
});

/* ---------- เฟส 5: บันเดิล OTA (scripts/lib/appota.js) + ตัวอัปเดตใน ap.js ---------- */
const OTA_LIB = require('../scripts/lib/appota');
/* แตก zip ด้วย zlib (ตรวจว่า zip ที่เขียนเองอ่านได้จริง) */
function unzipBuf(z) {
  const zl = require('zlib'), out = {};
  const e = z.length - 22, n = z.readUInt16LE(e + 10);
  let p = z.readUInt32LE(e + 16);
  for (let i = 0; i < n; i++) {
    assert.equal(z.readUInt32LE(p), 0x02014b50);
    const cs = z.readUInt32LE(p + 20), us = z.readUInt32LE(p + 24), nl = z.readUInt16LE(p + 28), off = z.readUInt32LE(p + 42), crc = z.readUInt32LE(p + 16);
    const name = z.slice(p + 46, p + 46 + nl).toString('utf8');
    const ln = z.readUInt16LE(off + 26), d = zl.inflateRawSync(z.slice(off + 30 + ln, off + 30 + ln + cs));
    assert.equal(d.length, us); assert.equal(zl.crc32(d), crc, 'crc ' + name);
    out[name] = d; p += 46 + nl;
  }
  return out;
}
function fakeSite() {
  const os = require('os'), fs = require('fs'), path = require('path');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ota-'));
  const w = (r, t) => { fs.mkdirSync(path.dirname(path.join(d, r)), { recursive: true }); fs.writeFileSync(path.join(d, r), t) };
  w('index.html', '<html><head><link rel="manifest" href="manifest.webmanifest"><script src="https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.min.js"></script></head><body></body></html>');
  w('js/fz.12345678.js', 'x("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js")');
  w('data/emb/hdata.abcdef12.json', '{"ชื่อ":"ทดสอบ"}');
  w('data/ranger.json', '[1]'); w('data/tle.json', '{}'); w('data/admin.json', 'x'.repeat(300e3)); w('data/dem15/index.json', '{}'); w('live.json', '{}');
  return d;
}
test('appota: zip อ่านได้ (crc/ขนาด/ชื่อไทย) · เลือกเฉพาะ index/js/emb/data เล็ก · ไม่มีชั้นที่ 2/ไฟล์ใหญ่ · รุ่นคงที่เมื่อเนื้อหาเดิม', () => {
  const BA = require('../scripts/build_app'), site = fakeSite();
  assert.deepEqual(OTA_LIB.pick(site), ['js/fz.12345678.js', 'data/emb/hdata.abcdef12.json', 'data/ranger.json']);
  const ap = "var v='__AP_V__',b='__AP_BUILD__',o='__AP_OFF__';";
  const A = OTA_LIB.build(site, ap, BA), B = OTA_LIB.build(site, ap, BA);
  assert.equal(A.meta.sha256, B.meta.sha256, 'zip เหมือนเดิมทุกไบต์');
  assert.match(A.v, /^[0-9a-f]{12}$/); assert.equal(A.meta.api, OTA_LIB.API);
  const F = unzipBuf(A.zip);
  assert.deepEqual(Object.keys(F), ['index.html', 'js/fz.12345678.js', 'data/emb/hdata.abcdef12.json', 'data/ranger.json']);
  const ix = F['index.html'].toString();
  assert.ok(ix.includes("var v='" + A.v + "'") && ix.includes("o='1'") && ix.includes('vendor/maplibre-gl.min.js') && !ix.includes('rel="manifest"'));
  assert.ok(F['js/fz.12345678.js'].toString().includes('vendor/xlsx.full.min.js'));
  assert.equal(JSON.parse(F['data/emb/hdata.abcdef12.json']).ชื่อ, 'ทดสอบ');
  require('fs').writeFileSync(require('path').join(site, 'data/ranger.json'), '[2]');
  assert.notEqual(OTA_LIB.build(site, ap, BA).v, A.v, 'เนื้อหาเปลี่ยน = รุ่นใหม่');
});
test('build_site เรียก appota.write · build_app ไม่ใส่ _site/app ใน APK + ใส่ __AP_V__ · ap.js มี __AP_V__ · Java ลงทะเบียน Ota + RouteProcessor', () => {
  const fs = require('fs');
  assert.match(fs.readFileSync('scripts/build_site.js', 'utf8'), /require\('\.\/lib\/appota'\)\.write\(OUT, ROOT\)/);
  const ba = fs.readFileSync('scripts/build_app.js', 'utf8');
  assert.ok(require('../scripts/build_app').SKIP.has('app')); assert.match(ba, /split\('__AP_V__'\)\.join\(v0\)/);
  assert.ok(AP_SRC.includes("AP.v0 = '__AP_V__'"));
  const m = fs.readFileSync('app/android/app/src/main/java/io/github/takiang71/firemap/MainActivity.java', 'utf8');
  assert.ok(m.indexOf('registerPlugin(OtaPlugin.class)') > 0 && m.indexOf('Ota.boot(') < m.indexOf('super.onCreate(savedInstanceState)') && m.includes('setRouteProcessor(new Ota())'));
  const o = fs.readFileSync('app/android/app/src/main/java/io/github/takiang71/firemap/Ota.java', 'utf8');
  assert.match(o, /static final int API = (\d+)/); assert.equal(+o.match(/static final int API = (\d+)/)[1], OTA_LIB.API, 'API ของ Java = appota');
});
/* ตัวอัปเดตใน ap.js: Ota/bundle.json จำลอง */
function otaEnv({ cur = '', web = { v: 'bbbbbbbbbbbb', api: 1, sha256: 'c'.repeat(64) }, conn = 'wifi', net = true, instErr = null } = {}) {
  const log = [];
  const fx = async u => { log.push(u); if (!web) throw new TypeError('Failed to fetch'); return { ok: true, status: 200, json: async () => web } };
  const src = AP_SRC.split('__AP_V__').join('aaaaaaaaaaaa');
  const E = apEnv({ fx, net }, src.split("var OTA = P.Ota;").join("var OTA = P.Ota = { info: async () => ({ api: 1, cur: '" + cur + "', rolledBack: false }), install: async o => { window.__ol.push(['install', o]); if (" + JSON.stringify(instErr) + ") throw new Error(" + JSON.stringify(instErr || '') + ") }, ready: async () => window.__ol.push('ready') };"));
  E.window.__ol = log; E.P.Network.getStatus = async () => ({ connected: net, connectionType: conn });
  return Object.assign(E, { log });
}
test('ap.js OTA: รุ่นใหม่ = ติดตั้งผ่าน Ota.install (url/sha256/v) · รุ่นเดียวกับในแอป/ที่ติดตั้งแล้ว = ไม่โหลด · api สูงกว่า = ต้องลง APK', async () => {
  const E = otaEnv(); await E.tick();
  assert.equal(await E.window.AP.otaCheck(true), 'next', JSON.stringify(E.window.AP.log));
  const ins = E.log.find(x => x[0] === 'install')[1];
  assert.deepEqual(ins, { url: 'https://takiang71.github.io/fire-map-dpky/app/bundle.zip?v=bbbbbbbbbbbb', sha256: 'c'.repeat(64), v: 'bbbbbbbbbbbb' });
  assert.match(E.toasts.join(), /เปิดแอปใหม่/);
  assert.equal(await E.window.AP.otaCheck(true), 'next', 'โหลดแล้วไม่โหลดซ้ำ'); assert.equal(E.log.filter(x => x[0] === 'install').length, 1);
  const F = otaEnv({ web: { v: 'aaaaaaaaaaaa', api: 1, sha256: 'c'.repeat(64) } }); await F.tick();
  assert.equal(await F.window.AP.otaCheck(true), 'same', 'เหมือน AP.v0 ของ APK'); assert.match(F.toasts.join(), /ล่าสุดแล้ว/);
  const G = otaEnv({ cur: 'bbbbbbbbbbbb' }); await G.tick();
  assert.equal(await G.window.AP.otaCheck(false), 'same', 'เหมือนบันเดิลที่ใช้อยู่');
  const H = otaEnv({ web: { v: 'dddddddddddd', api: 2, sha256: 'c'.repeat(64) } }); await H.tick();
  assert.equal(await H.window.AP.otaCheck(true), 'apk');
  const I = otaEnv({ web: { v: 'x<img>', sha256: 'c' } }); await I.tick();
  assert.equal(await I.window.AP.otaCheck(true), 'err', 'bundle.json แปลก = ไม่ติดตั้ง'); assert.ok(!I.log.some(x => x[0] === 'install'));
  const J = otaEnv({ instErr: 'sha256 ไม่ตรง' }); await J.tick();
  assert.equal(await J.window.AP.otaCheck(true), 'err'); assert.match(J.toasts.join(), /sha256 ไม่ตรง/);
});
test('ap.js OTA อัตโนมัติ: เฉพาะ Wi-Fi + ห่าง ≥24 ชม. · ไม่มีเน็ต = ไม่ตรวจ', async () => {
  const E = otaEnv({ conn: 'cellular' }); await E.tick();
  assert.equal(await E.window.AP.otaAuto(), 'skip'); assert.equal(E.log.length, 0);
  const F = otaEnv(); await F.tick();
  assert.equal(await F.window.AP.otaAuto(), 'next');
  assert.equal(await F.window.AP.otaAuto(), 'skip', 'เพิ่งตรวจ = รอ 24 ชม.');
  const G = otaEnv({ net: false }); await G.tick();
  assert.equal(await G.window.AP.otaAuto(), 'skip');
});

/* ---------- เฟส 6: release ---------- */
test('release: build.gradle เซ็นด้วย key.properties/env AP_KS_* · versionCode/Name จาก -PapVc/-PapVn · กุญแจ/ผลลัพธ์ไม่เข้า git · app_apk หยุดถ้าไม่มีกุญแจ', () => {
  const fs = require('fs');
  const g = fs.readFileSync('app/android/app/build.gradle', 'utf8');
  for (const k of ["rootProject.file('key.properties')", "'AP_KS_FILE'", "'AP_KS_PASS'", "'AP_KEY_ALIAS'", "'AP_KEY_PASS'", 'versionCode apVc', 'versionName apVn', 'if (ksStore) signingConfig signingConfigs.release']) assert.ok(g.includes(k), k);
  assert.ok(!/storePassword\s+['"]/.test(g), 'ห้ามมีรหัสใน build.gradle');
  const gi = fs.readFileSync('.gitignore', 'utf8');
  for (const k of ['app/android/key.properties', '*.jks', 'app/dist/']) assert.ok(gi.split(/\r?\n/).includes(k), k);
  const a = fs.readFileSync('scripts/app_apk.js', 'utf8');
  assert.match(a, /if \(rel && !hasKey\(\)\) throw/); assert.match(a, /'bundleRelease'/); assert.match(a, /'-PapVc=' \+ V\.vc/); assert.match(a, /unsigned/);
});

/* ---------- เฟส 7: Push ---------- */
function fcmEnv({ cfg = true, perm = 'granted', subErr = null, net = true } = {}) {
  const src = AP_SRC.split('var FCM = P.Fcm;').join("var FCM = P.Fcm = { status: async () => ({ cfg: " + cfg + ", perm: true, topics: window.__ft }), requestPermissions: async o => { window.__fl.push(['perm', o.permissions.join()]); return { notify: " + JSON.stringify(perm) + " } }, sub: async o => { window.__fl.push(['sub', o.topic, o.on]); if (" + JSON.stringify(subErr) + ") throw new Error(" + JSON.stringify(subErr || '') + "); var s = window.__ft ? window.__ft.split(',') : []; s = s.filter(function (x) { return x !== o.topic }); if (o.on) s.push(o.topic); window.__ft = s.join(','); return { topics: window.__ft } }, test: async o => { window.__fl.push(['test', o.c, o.u]) } };");
  const E = apEnv({ net }, src); E.window.__fl = []; E.window.__ft = '';
  return E;
}
test('ap.js Push (เฟส 7): เปิด = ขอสิทธิ์แจ้งเตือนก่อนแล้วสมัคร topic · ปิด = ยกเลิกไม่ขอสิทธิ์ · ไม่อนุญาต = ไม่สมัคร · ทดสอบ = แจ้งเตือนในเครื่อง', async () => {
  const E = fcmEnv(); await E.tick();
  const A = E.window.AP;
  assert.deepEqual(A.FCMT.map(x => x[0]), ['hs', 'burn'], 'topic ตรงกับ FcmPlugin.java และ fcm_notify.js');
  await A.fcmLoad(); assert.equal(A.fcm.cfg, true);
  assert.equal(await A.fcmSet('hs', true), 'on');
  assert.deepEqual(E.window.__fl, [['perm', 'notify'], ['sub', 'hs', true]]); assert.equal(A.fcm.topics, 'hs'); assert.match(E.toasts.join(), /เปิดแจ้งเตือนจุดความร้อนใหม่แล้ว/);
  E.window.__fl.length = 0;
  assert.equal(await A.fcmSet('hs', false), 'off'); assert.deepEqual(E.window.__fl, [['sub', 'hs', false]]); assert.equal(A.fcm.topics, '');
  assert.equal(await A.fcmTest(), 'ok'); assert.deepEqual(E.window.__fl.pop(), ['test', 'hs', 'https://takiang71.github.io/fire-map-dpky/']);
  const D = fcmEnv({ perm: 'denied' }); await D.tick();
  assert.equal(await D.window.AP.fcmSet('burn', true), 'denied'); assert.ok(!D.window.__fl.some(x => x[0] === 'sub')); assert.match(D.toasts.join(), /ตั้งค่าเครื่อง/);
  const X = fcmEnv({ subErr: 'SERVICE_NOT_AVAILABLE' }); await X.tick();
  assert.equal(await X.window.AP.fcmSet('hs', true), 'err'); assert.match(X.toasts.join(), /SERVICE_NOT_AVAILABLE/); assert.equal(X.window.AP.fcm.busy, '');
  const N = fcmEnv({ net: false }); await N.tick(); await N.window.AP.fcmLoad?.();
  const C = fcmEnv({ cfg: false }); await C.tick(); await C.window.AP.fcmLoad(); assert.equal(C.window.AP.fcm.cfg, false, 'ไม่มี google-services.json = ไม่แสดงสวิตช์');
});
test('ap.js แจ้งเตือนแชท (25 ธ.ค. 69): แอปรุ่นเก่าไม่มี · เปิด = ขอสิทธิ์ก่อนได้รหัสเครื่อง · ออกจากระบบ = ปิดในเครื่อง + ลบที่เซิร์ฟเวอร์ · แตะแจ้งเตือน = เปิดเรื่องนั้น', async () => {
  const env = async (chat, perm = 'granted') => { const src = AP_SRC.split('var FCM = P.Fcm;').join('var FCM = P.Fcm = window.__f;'), g = globalThis.__apF = {}; const E = apEnv({}, "window.__f = { status: async () => window.__s, requestPermissions: async () => ({ notify: " + JSON.stringify(perm) + " }), chat: async o => { window.__fl.push(['chat', o.on]); return { token: 'TT' } }, addListener: (n, f) => { window.__l = [n, f] } };\n" + src); E.window.__fl = []; E.window.__s = { cfg: true, perm: true, topics: '', ...(chat == null ? {} : { chat }) }; await E.tick(); await E.window.AP.fcmLoad(); return E };
  assert.equal((await env(null)).window.AP.qc, null, 'APK เก่า'); const E = await env(false), A = E.window.AP; assert.equal(A.qc.on, false); assert.equal((await A.qcSet(true)).token, 'TT'); assert.deepEqual(E.window.__fl, [['chat', true]]);
  const D = await env(false, 'denied'); assert.equal(await D.window.AP.qcSet(true), null); assert.equal(D.window.__fl.length, 0, 'ไม่อนุญาต = ไม่ขอรหัสเครื่อง');
  assert.equal(await A.qcBye('x'), 0, 'ไม่ได้เปิด = ไม่ทำอะไร'); A.qc.on = true; E.window.__fl.length = 0; await A.qcBye(''); assert.deepEqual(E.window.__fl, [['chat', false]]); assert.equal(A.qc.on, false); assert.equal(E.window.__l[0], 'chat');
  A.qc = null; E.window.__fl.length = 0; await A.qcBye(''); assert.deepEqual(E.window.__fl, [['chat', false]], 'เซสชันหมดอายุก่อนรู้สถานะ = ปิดไว้ก่อน');
});
test('นัดเวลากลับในแอป: AP.alSet มีเฉพาะแอปที่มี Fcm.back · Java ตั้งเตือนก่อน 15 นาทีและตอนถึงเวลา · ตั้งใหม่หลังเปิดเครื่อง · ปุ่มเปิดลิงก์ที่หน้าเว็บรู้จัก', async () => {
  const src = AP_SRC.split('var FCM = P.Fcm;').join('var FCM = P.Fcm = window.__f;'), mk = async b => { const E = apEnv({}, "window.__f = { status: async () => ({ cfg: false, perm: true, topics: '' }), requestPermissions: async () => ({ notify: 'granted' }), addListener: () => {}" + (b ? ", back: async o => { window.__fl.push(o); return { exact: false } }, exact: async () => { window.__fl.push('ex') }" : '') + ' };\n' + src); E.window.__fl = []; await E.tick(); return E };
  assert.equal((await mk(0)).window.AP.alSet, undefined, 'APK เก่า'); const E = await mk(1); assert.equal((await E.window.AP.alSet({ t: 1798642800000, n: 'ก' })).exact, false); await E.window.AP.alSet(null); assert.deepEqual(E.window.__fl, [{ t: '1798642800000', n: 'ก' }, { t: '0', n: '' }]); await E.window.AP.alEx(); assert.equal(E.window.__fl[2], 'ex');
  const J = path.join(ROOT, 'app/android/app/src/main/java/io/github/takiang71/firemap/'), b = fs.readFileSync(J + 'BackAlarm.java', 'utf8'), m = fs.readFileSync(path.join(ROOT, 'app/android/app/src/main/AndroidManifest.xml'), 'utf8'), h = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(b, /PRE = 15 \* 60000L/); assert.match(b, /setExactAndAllowWhileIdle/); assert.match(b, /setWindow/); assert.match(m, /permission.SCHEDULE_EXACT_ALARM"/); assert.match(m, /SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED/); assert.match(m, /name=".BackAlarm" android:exported="false"/); assert.match(m, /RECEIVE_BOOT_COMPLETED/); assert.match(fs.readFileSync(J + 'FcmPlugin.java', 'utf8'), /public void back\(PluginCall call\)/);
  const re = new RegExp(/qchGoto=id=>\/(.+?)\/\.test/.exec(h)[1]); for (const x of ['', ...[...b.matchAll(/s \+ "(\w+)"/g)].map(x => x[1])]) assert.ok(re.test('back' + x), 'back' + x);
});
test('แจ้งเตือนแชทต่อสาย: Java ช่อง chat ป้าย qc- · เปิดแอปอยู่ไม่แจ้งซ้ำ · แตะ = ไม่โหลดหน้าใหม่ · ข้อมูลตรงกับ Worker', () => {
  const fs = require('fs'), J = 'app/android/app/src/main/java/io/github/takiang71/firemap/', [m, p, s] = ['MainActivity', 'FcmPlugin', 'FcmService'].map(f => fs.readFileSync(J + f + '.java', 'utf8')), w = fs.readFileSync('worker/layers.mjs', 'utf8');
  assert.match(w, /c: 'chat', g: 'qc-' \+ id/); assert.match(s, /startsWith\("qc-"\)/); assert.match(s, /!FcmPlugin\.chatOn\(this\)\) return/); assert.match(s, /MainActivity\.front && !"test"/); assert.match(p, /notifyListeners\("chat", o, true\)/);
  assert.ok(m.indexOf('FcmPlugin.chatOpen') > 0 && m.indexOf('FcmPlugin.chatOpen') < m.indexOf('loadUrl(to)')); const h = fs.readFileSync('index.html', 'utf8'); assert.match(h, /function ulLogout\(q\)\{ulBye\(\);/);
});
test('Push (เฟส 7) ต่อสาย: Java ลงทะเบียน Fcm + service MESSAGING_EVENT + สิทธิ์ POST_NOTIFICATIONS · firebase-messaging · google-services.json ไม่เข้า git · ลิงก์จากแจ้งเตือนรับเฉพาะ SITE', () => {
  const fs = require('fs'), J = 'app/android/app/src/main/java/io/github/takiang71/firemap/';
  const m = fs.readFileSync(J + 'MainActivity.java', 'utf8');
  assert.ok(m.indexOf('registerPlugin(FcmPlugin.class)') >= 0 && m.indexOf('registerPlugin(FcmPlugin.class)') < m.indexOf('super.onCreate(savedInstanceState)'));
  assert.ok(m.includes('static final String SITE = "https://takiang71.github.io/fire-map-dpky/"'), 'SITE เดียวกับ ap.js');
  assert.match(m, /onNewIntent/); assert.match(m, /\[\?\]\[A-Za-z0-9_\.,;=&%-\]/);
  const p = fs.readFileSync(J + 'FcmPlugin.java', 'utf8'), s = fs.readFileSync(J + 'FcmService.java', 'utf8');
  assert.match(p, /name = "Fcm"/); for (const k of ['"hs"', '"burn"']) assert.ok(p.includes(k) && s.includes(k), k);
  const mf = fs.readFileSync('app/android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.match(mf, /android:name="\.FcmService" android:exported="false"/); assert.match(mf, /com\.google\.firebase\.MESSAGING_EVENT/); assert.match(mf, /POST_NOTIFICATIONS/);
  assert.ok(fs.existsSync('app/android/app/src/main/res/drawable/ic_stat_fire.xml'));
  const g = fs.readFileSync('app/android/app/build.gradle', 'utf8');
  assert.match(g, /firebase-bom:\d+\.\d+\.\d+/); assert.match(g, /firebase-messaging'/); assert.match(g, /servicesJSON\.text/, 'google-services ใช้เมื่อมีไฟล์เท่านั้น');
  assert.match(fs.readFileSync('.gitignore', 'utf8'), /^app\/android\/app\/google-services\.json$/m);
  const y = fs.readFileSync('.github/workflows/site.yml', 'utf8');
  assert.match(y, /node scripts\/fcm_notify\.js \|\| true/); assert.match(y, /FCM_SA: \$\{\{ secrets\.FCM_SA \}\}/); assert.match(y, /tg_notify\.json fcm_notify\.json health\.json/);
});

test('ap.js AP.tpGc: แผนที่ L7018 ในเครื่องถูกลบเมื่อออกจากระบบ หรือผู้ดูแลซ่อนชั้น topo · เข้าระบบอยู่+ไม่ซ่อน = เก็บไว้ · ไม่มีสำเนา = ไม่ทำอะไร', () => {
  const E = apEnv(), rm = [];
  E.localStorage.removeItem = k => { rm.push(k); delete E.ls[k] };
  assert.equal(E.window.AP.tpGc(), '');
  E.ls['tp-off'] = '{"v":"1","c":10,"done":1}';
  E.ls['fm-ultk'] = '"ab.cd"';
  assert.equal(E.window.AP.tpGc(), '');
  assert.deepEqual(rm, []);
  const q0 = E.document.querySelector;
  E.document.querySelector = s => s === '.row[data-syh] .sw[data-k="topo"]' ? {} : q0(s);
  assert.equal(E.window.AP.tpGc(), 'ผู้ดูแลระบบปิดแผนที่ชุดนี้');
  assert.deepEqual(rm, ['tp-off']);
  assert.match(E.toasts.at(-1), /ลบแผนที่ภูมิประเทศ L7018/);
  E.document.querySelector = q0;
  E.ls['tp-off'] = '{}'; delete E.ls['fm-ultk'];
  assert.equal(E.window.AP.tpGc(), 'ออกจากระบบ');
  assert.equal(E.ls['tp-off'], undefined);
});

test('ap.js AP.offUi: เมนูในแอปบอกว่าแผนที่ออฟไลน์มีแล้ว + ปุ่มใช้แผนที่ในเครื่อง + ทางลัด L7018 · ซ่อนปุ่มเก็บของเว็บ · ผู้ดูแลซ่อนชั้น topo = ไม่มีทางลัด', () => {
  const mk = off => {
    const E = apEnv({}, AP_SRC.split('__AP_OFF__').join(off)), ids = {}, q0 = E.document.querySelector;
    const node = () => { const n = { kids: [], hidden: false, style: {}, appendChild(c) { n.kids.push(c); if (c.id) ids[c.id] = c }, insertBefore(c) { n.kids.unshift(c); ids[c.id] = c } }; Object.defineProperty(n, 'textContent', { get: () => n.t || '', set: v => { n.t = v; n.kids = [] } }); return n };
    for (const k of ['pwa-box', 'pwa-save', 'pwa-dem', 'pwa-all']) ids[k] = Object.assign(node(), { id: k });
    ids['pwa-box'].hidden = true;
    E.syh = false;
    E.document.createElement = node; E.document.getElementById = k => ids[k] || null;
    E.document.querySelector = s => s === '.sw[data-k="topo"]' ? {} : s === '.row[data-syh] .sw[data-k="topo"]' ? (E.syh ? {} : null) : q0(s);
    E.txt = () => ids['ap-off'].kids.map(c => c.textContent).join('|');
    return Object.assign(E, { ids });
  };
  const E = mk('1'); E.window.AP.offUi();
  assert.equal(E.ids['pwa-box'].hidden, false); assert.ok(E.ids['pwa-save'].hidden && E.ids['pwa-dem'].hidden && E.ids['pwa-all'].hidden);
  assert.match(E.txt(), /อยู่ในแอปแล้ว/); assert.match(E.txt(), /\|ใช้แผนที่ในเครื่อง\|⬇ ดาวน์โหลดแผนที่ภูมิประเทศ L7018\|/);
  E.ids['ap-off-use'].onclick(); assert.equal(E.S.base, 'off');
  E.ls['tp-off'] = '{"done":1}'; E.window.AP.offUi();
  assert.match(E.txt(), /กำลังใช้แผนที่ในเครื่อง\|✓ แผนที่ภูมิประเทศ L7018 เก็บในเครื่องแล้ว/); assert.equal(E.ids['ap-off-use'].disabled, true);
  E.syh = true; E.window.AP.offUi(); assert.ok(!/L7018/.test(E.txt()));
  const N = mk('0'); N.window.AP.offUi(); assert.equal(N.ids['pwa-box'].hidden, true, 'ไม่มี basemap ในแอป = ไม่อ้างว่ามี');
});

test('ap.js Google Drive: AP.gd มีเฉพาะแอปที่มี GDrivePlugin · ไม่ถาม = ask:false · ต้องอนุญาต = ว่าง · Java ขอ drive.file อย่างเดียว ลงทะเบียนแล้ว ไม่เขียนโทเคนลง log', async () => {
  const src = AP_SRC.split('var GD = P.GDrive;').join('var GD = P.GDrive = window.__g;'); assert.notEqual(src, AP_SRC); assert.equal(apEnv().window.AP.gd, undefined, 'APK เก่า');
  const E = apEnv({}, "window.__gl = []; window.__g = { token: async o => { window.__gl.push(o); return o.ask ? { token: 'TT' } : { need: true } }, clear: async o => { window.__gl.push(['c', o.token]) }, revoke: async o => { window.__gl.push(['r', o.token]) } };\n" + src), g = E.window.AP.gd;
  assert.equal(await g.tok(false), ''); assert.equal(await g.tok(true), 'TT'); await g.clr('a'); await g.out('b'); assert.equal(JSON.stringify(E.window.__gl), '[{"ask":false},{"ask":true},["c","a"],["r","b"]]');
  const J = path.join(ROOT, 'app/android/app/src/main/java/io/github/takiang71/firemap/'), p = fs.readFileSync(J + 'GDrivePlugin.java', 'utf8'), m = fs.readFileSync(J + 'MainActivity.java', 'utf8');
  assert.deepEqual([...p.matchAll(/googleapis\.com\/auth\/([\w.]+)/g)].map(x => x[1]), ['drive.file']); assert.doesNotMatch(p, /\bLog\.|System\.out|printStackTrace/); assert.match(p, /if \(!ask\)/);
  assert.ok(m.indexOf('registerPlugin(GDrivePlugin.class)') > 0 && m.indexOf('registerPlugin(GDrivePlugin.class)') < m.indexOf('super.onCreate(savedInstanceState)')); assert.match(fs.readFileSync(path.join(ROOT, 'app/android/app/build.gradle'), 'utf8'), /play-services-auth:\d+\.\d+\.\d+/);
});
