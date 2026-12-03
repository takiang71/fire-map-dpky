// แอป Android เฟส 1 (docs/android-app-plan.md): จุดเกาะใน index.html (fetchT → window.APF, ไม่ใช้ sw.js ใน Capacitor) · build_app.js (แทน CDN, ap.js, manifest) · ไลบรารีใน app/vendor ตรง SRI
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { ROOT, HTML, grab, load } = require('./helpers.cjs');
const { vendorize, appHtml, VENDOR, MANIFEST } = require('../scripts/build_app');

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
  assert.throws(() => appHtml('<html><head></head><body></body></html>', ap), /manifest/);
});

const AP_SRC = fs.readFileSync(path.join(ROOT, 'app', 'src', 'ap.js'), 'utf8');
// สภาพแวดล้อมจำลองของ WebView + ปลั๊กอิน Capacitor (บันทึกทุกการเรียกลง calls) · vis = รายการ id ที่ "มองเห็น" (ใช้กับปุ่ม Back)
function apEnvSrc(src, o) { return apEnv(o, src) }
function apEnv({ native = true, docsFail = false, shareErr = null, bgErr = null, net = true } = {}, src = null) {
  const calls = [], listeners = {}, vis = ['map'], cls = [];
  class Blob0 { constructor(p, o = {}) { this.p = p; this.type = o.type || '' } }
  class File0 extends Blob0 { constructor(p, n, o) { super(p, o); this.name = n } }
  class A0 { constructor() { this.attrs = {} } hasAttribute(k) { return k in this.attrs } getAttribute(k) { return this.attrs[k] } click() { calls.push(['nativeClick', this.href]) } }
  class IF0 { }
  Object.defineProperty(IF0.prototype, 'contentWindow', { configurable: true, get() { return this._w } });
  class FR { readAsDataURL(b) { this.result = 'data:' + b.type + ';base64,' + Buffer.from(String(b.p)).toString('base64'); setTimeout(() => this.onload()) } }
  const el = id => ({ id, getClientRects: () => vis.includes(id) ? [1] : [] });
  const document = {
    title: 'แผนที่ไฟป่า', documentElement: { classList: { add: c => cls.push(c) } }, body: { className: '' }, activeElement: null,
    addEventListener: (k, f) => { (listeners['doc:' + k] = listeners['doc:' + k] || []).push(f) },
    querySelectorAll: () => ['map', 'md', 'right'].map(el), querySelector: q => q === '#seg [data-b="off"]' ? { click: () => { calls.push(['offClick']); S.base = 'off' } } : null, getElementById: id => id === 'right' ? { className: vis.includes('right') ? 'open' : '' } : null,
    dispatchEvent: ev => { calls.push(['key', ev.key]); if (ev.key === 'Escape' && vis.length > 1) vis.pop(); return true },
  };
  const P = {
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
  const navigator = {}, window = native ? { Capacitor: { isNativePlatform: () => true, Plugins: P }, dispatchEvent: e => events.push(e.type) } : {};
  const toasts = [], fetch = async u => ({ ok: true, status: 200, blob: async () => new Blob0(['เนื้อหา ' + u], { type: 'text/csv' }) });
  const env = { window, document, navigator, HTMLAnchorElement: A0, HTMLIFrameElement: IF0, FileReader: FR, Blob: Blob0, fetch, DOMException, KeyboardEvent: class { constructor(k, o) { this.type = k; Object.assign(this, o) } }, toast: m => toasts.push(m), TK, LOC, locFix, tkWake: () => calls.push(['tkWake']), tkBar: () => { }, setInterval: () => 0, S, Event: class { constructor(t) { this.type = t } }, location: { origin: 'https://localhost' } };
  new Function(...Object.keys(env), src || AP_SRC)(...Object.values(env));
  return { ...env, calls, listeners, vis, cls, toasts, File: File0, P, fixes, events, tick: () => new Promise(r => setTimeout(r, 200)) };
}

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
