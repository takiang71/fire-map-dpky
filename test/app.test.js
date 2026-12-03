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

test('ap.js: ไม่ทำอะไรนอก Capacitor · ไม่มี // ท้ายบรรทัดที่มีโค้ด', () => {
  const src = fs.readFileSync(path.join(ROOT, 'app', 'src', 'ap.js'), 'utf8');
  const doc = { documentElement: { classList: { add: () => { throw new Error('ไม่ควรเรียกนอกแอป') } } } };
  const w = {}; new Function('window', 'document', src)(w, doc);
  assert.equal(w.AP.native, false);
  const w2 = { Capacitor: { isNativePlatform: () => true } }, cls = [];
  new Function('window', 'document', src)(w2, { documentElement: { classList: { add: c => cls.push(c) } } });
  assert.deepEqual([w2.AP.native, cls], [true, ['ap-native']]);
  for (const l of src.replace(/\/\*[\s\S]*?\*\//g, '').split('\n')) assert.ok(!/\S.*\/\//.test(l.replace(/'[^']*'/g, '')), 'มี // ท้ายบรรทัด: ' + l);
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
