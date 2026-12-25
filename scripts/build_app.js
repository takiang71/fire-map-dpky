// สร้าง app/www/ สำหรับแอป Android (Capacitor) จากผลของ build_site.js — แผน docs/android-app-plan.md เฟส 1
// ใช้: node scripts/build_app.js              (รัน build_site.js ก่อน แล้วคัดลอก _site/ → app/www/)
//      node scripts/build_app.js --skip-site  (ใช้ _site/ ที่มีอยู่ ไม่ build ใหม่ — ไม่ดึง API)
// สิ่งที่ทำ
//  - คัดลอก _site/ ทั้งหมด ยกเว้นไฟล์ของ PWA/ผู้ดูแล (SKIP) → app/www/
//  - แทน URL cdnjs ด้วยไฟล์ใน app/vendor/ (vendor/…) ใน index.html, js/*.js, present/index.html — ต้องเจอครบทุกตัว ไม่ครบ = throw (กันพังเงียบเมื่อเว็บเปลี่ยน)
//    ไฟล์ใน app/vendor/ ตรวจ SRI แล้ว (sha384 ตรงกับ integrity ใน index.html) จึงคง integrity/crossorigin เดิมไว้ได้
//  - ลบ <link rel="manifest"> (แอปไม่ใช้ PWA · ไม่คัดลอก sw.js)
//  - แทรก app/src/ap.js ก่อน </head> แรก (ต้องประกาศก่อนสคริปต์แอปเรียก fetchT)
//  - เฟส 2: คัดลอก app/basemap/ (แผนที่ฐานออฟไลน์จาก scripts/app_basemap.js) → www/basemap/ · ไม่มี = แอปไม่มีตัวเลือก "ในเครื่อง" (__AP_OFF__ = '')
// เว็บเดิม (index.html ที่ราก / _site บน Pages) ไม่ถูกแตะ
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), SITE = path.join(ROOT, '_site'), APP = path.join(ROOT, 'app'), WWW = path.join(APP, 'www');

// ไฟล์ใน _site/ ที่ไม่ใส่ในแอป: PWA (sw.js) · สถานะ/ผลตรวจของผู้ดูแล (สร้างบน Actions ไม่เกี่ยวกับผู้ใช้แอป)
const SKIP = new Set(['app', 'sw.js', '.nojekyll', 'health.json', 'notify.json', 'tg_notify.json', 'numcheck.json', 'check.json']);
// URL ของ CDN → ไฟล์ใน vendor/ (path จากรากของ www) · ต้องเจออย่างน้อยหนึ่งครั้งรวมทุกไฟล์
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
const VENDOR = {
  'maplibre-gl/4.7.1/maplibre-gl.min.css': 'maplibre-gl.min.css',
  'maplibre-gl/4.7.1/maplibre-gl.min.js': 'maplibre-gl.min.js',
  'xlsx/0.18.5/xlsx.full.min.js': 'xlsx.full.min.js',
  'proj4js/2.11.0/proj4.js': 'proj4.js',
  'qrcode-generator/1.4.4/qrcode.min.js': 'qrcode.min.js',
};
const MANIFEST = '<link rel="manifest" href="manifest.webmanifest">';

// แทน URL cdnjs ในข้อความ · pre = path จากไฟล์นั้นถึงรากของ www ('' หรือ '../') · คืน {text, n: {ชื่อไลบรารี: จำนวนที่แทน}}
function vendorize(text, pre = '') {
  const n = {};
  for (const [k, f] of Object.entries(VENDOR)) {
    const a = CDN + k, c = text.split(a).length - 1, i = text.split(`data-lib="${k}"`).length - 1; /* i = ฝังในหน้าแล้ว (build_site.js inlCss) */
    if (c) text = text.split(a).join(pre + 'vendor/' + f);
    if (c + i) n[k] = c + i;
  }
  return { text, n };
}
// index.html ของแอป: ไลบรารีในเครื่อง + ไม่มี manifest + ap.js ก่อน </head> แรก
function appHtml(html, ap) {
  const v = vendorize(html);
  html = v.text;
  if (html.split(MANIFEST).length - 1 !== 1) throw new Error('ไม่พบ <link rel="manifest"> หนึ่งจุดใน index.html (รูปแบบเปลี่ยน?)');
  html = html.split(MANIFEST).join('');
  const h = html.indexOf('</head>'), b = html.indexOf('<body');
  if (h < 0 || b < 0 || h > b) throw new Error('ไม่พบ </head> ก่อน <body> ใน index.html');
  html = html.slice(0, h) + '<script>\n' + ap + '\n</script>\n' + html.slice(h);
  return { html, n: v.n };
}
function copyDir(src, dst, rel = '') {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (!rel && SKIP.has(e.name)) continue;
    if (rel === 'data/' && e.name === 'ba') continue; /* ภาพก่อน/หลังไฟ ~100 MB: แอปโหลดจากเว็บ (BA_IMG) · index.json ผ่าน APF ชั้นที่ 2 */
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d, rel + e.name + '/'); else fs.copyFileSync(s, d);
  }
}
const sizeOf = p => { const st = fs.statSync(p); return st.isDirectory() ? fs.readdirSync(p).reduce((s, f) => s + sizeOf(path.join(p, f)), 0) : st.size };
const MB = b => (b / 1048576).toFixed(1);

function main() {
  if (!process.argv.includes('--skip-site')) execFileSync(process.execPath, [path.join(__dirname, 'build_site.js')], { stdio: 'inherit', cwd: ROOT });
  if (!fs.existsSync(path.join(SITE, 'index.html'))) throw new Error('ไม่มี _site/index.html — รัน node scripts/build_site.js ก่อน');
  fs.rmSync(WWW, { recursive: true, force: true });
  copyDir(SITE, WWW);
  fs.rmSync(path.join(WWW, 'manual', 'video'), { recursive: true, force: true }); /* วิดีโอสอนไม่ฝังในแอป (~หลายสิบ MB) — คู่มือถอยไปเล่นจากเว็บเอง */
  // ไลบรารี
  fs.mkdirSync(path.join(WWW, 'vendor'), { recursive: true });
  for (const f of Object.values(VENDOR)) {
    const s = path.join(APP, 'vendor', f);
    if (!fs.existsSync(s)) throw new Error('ไม่มี app/vendor/' + f);
    fs.copyFileSync(s, path.join(WWW, 'vendor', f));
  }
  const tot = {}, add = n => { for (const k in n) tot[k] = (tot[k] || 0) + n[k] };
  // index.html
  const build = new Date().toISOString().slice(0, 16).replace('T', ' ');
  // แผนที่ฐานออฟไลน์ (เฟส 2)
  const bm = path.join(APP, 'basemap'), off = fs.existsSync(path.join(bm, 'style.json')) && fs.existsSync(path.join(bm, 't'));
  if (off) copyDir(bm, path.join(WWW, 'basemap'));
  else console.warn('⚠ ไม่มี app/basemap (แผนที่ฐานออฟไลน์) — รัน node scripts/app_basemap.js · แอปจะไม่มีตัวเลือก "ในเครื่อง"');
  const apRaw = fs.readFileSync(path.join(APP, 'src', 'ap.js'), 'utf8');
  // เฟส 5: รุ่นของเนื้อหาในแอป = แฮชเดียวกับ _site/app/bundle.json (scripts/lib/appota.js) — แอปไม่โหลดบันเดิลที่เหมือนของที่ติดมา
  const v0 = require('./lib/appota').build(SITE, apRaw, { appHtml, vendorize }).v;
  const ap = apRaw.split('__AP_BUILD__').join(build).split('__AP_OFF__').join(off ? '1' : '').split('__AP_V__').join(v0);
  const r = appHtml(fs.readFileSync(path.join(WWW, 'index.html'), 'utf8'), ap);
  fs.writeFileSync(path.join(WWW, 'index.html'), r.html); add(r.n);
  // โค้ดโหลดเมื่อใช้ (js/) และหน้าที่มีไลบรารีจาก CDN
  const js = path.join(WWW, 'js');
  for (const f of fs.existsSync(js) ? fs.readdirSync(js) : []) {
    const p = path.join(js, f), v = vendorize(fs.readFileSync(p, 'utf8'));
    if (Object.keys(v.n).length) { fs.writeFileSync(p, v.text); add(v.n) }
  }
  for (const rel of ['present/index.html']) {
    const p = path.join(WWW, rel); if (!fs.existsSync(p)) continue;
    const v = vendorize(fs.readFileSync(p, 'utf8'), '../'); fs.writeFileSync(p, v.text); add(v.n);
  }
  const miss = Object.keys(VENDOR).filter(k => !tot[k]);
  if (miss.length) throw new Error('ไม่พบ URL ของไลบรารีเหล่านี้ใน www (เว็บเปลี่ยนรุ่น/ที่อยู่?): ' + miss.join(', '));
  // ต้องไม่เหลือ cdnjs ที่ไม่รู้จัก
  const left = [];
  (function scan(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'vendor') scan(p) } else if (/\.(html|js|css)$/.test(e.name) && fs.readFileSync(p, 'utf8').includes(CDN)) left.push(path.relative(WWW, p)) } })(WWW);
  if (left.length) throw new Error('ยังมี URL cdnjs ที่ไม่ได้แทนใน: ' + left.join(', '));
  // สรุปขนาด
  console.log('app/www ' + MB(sizeOf(WWW)) + ' MB · แทน CDN: ' + Object.entries(tot).map(([k, c]) => VENDOR[k] + '×' + c).join(', '));
  const rows = fs.readdirSync(WWW).map(f => [f, sizeOf(path.join(WWW, f))]).sort((a, b) => b[1] - a[1]).slice(0, 8);
  for (const [f, s] of rows) console.log('  ' + MB(s).padStart(6) + ' MB  ' + f);
  const dd = path.join(WWW, 'data');
  if (fs.existsSync(dd)) for (const [f, s] of fs.readdirSync(dd).map(f => [f, sizeOf(path.join(dd, f))]).sort((a, b) => b[1] - a[1]).slice(0, 5)) console.log('  ' + MB(s).padStart(6) + ' MB  data/' + f);
}

module.exports = { vendorize, appHtml, VENDOR, SKIP, MANIFEST };
if (require.main === module) try { main() } catch (e) { console.error('❌ ' + e.message); process.exit(1) }
