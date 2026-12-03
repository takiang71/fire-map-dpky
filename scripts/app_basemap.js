// แผนที่ฐานออฟไลน์ของแอป Android (แผน docs/android-app-plan.md เฟส 2) → app/basemap/ (ไม่อยู่ใน git · build_app คัดลอกไป app/www/basemap)
// ใช้: node scripts/app_basemap.js              (build ล่าสุดของ Protomaps · ดาวน์โหลดต่อจากที่ค้างได้ ไฟล์ที่มีแล้วข้าม)
//      node scripts/app_basemap.js 20261202     (ระบุ build)
//      node scripts/app_basemap.js --style      (สร้างแค่ style.json/ฟอนต์/sprite ใหม่ ไม่โหลดไทล์)
// ทำไมแตกเป็นไฟล์ z/x/y.pbf แทน .pmtiles ไฟล์เดียว: เซิร์ฟเวอร์ในเครื่องของ Capacitor ตอบ Range ผิด (206 แต่ส่งตั้งแต่ offset ถึงท้ายไฟล์
//   — ตรวจใน emulator 3 ธ.ค. 69) อ่าน .pmtiles ทีละแผ่นจึงต้องโหลดหลาย MB ต่อแผ่น · ไฟล์แยกโหลดด้วย fetch ธรรมดา ไม่ต้องใช้ pmtiles.js ในแอป
// ไทล์: Protomaps Basemap (OpenStreetMap, ODbL) อ่านเฉพาะช่วงที่ต้องการจาก https://build.protomaps.com/<build>.pmtiles ด้วย HTTP Range (ไลบรารี pmtiles)
//   แตกการบีบอัด gzip แล้วเก็บเป็น .pbf (เซิร์ฟเวอร์ของแอปไม่ส่ง Content-Encoding) · APK บีบอัด assets ให้อีกชั้น
// style: @protomaps/basemaps flavor light ชื่อภาษาไทย (lang th) · ฟอนต์ OpenFreeMap (Noto Sans มีอักษรไทย — เว็บใช้ชุดเดียวกัน, ป้ายของเว็บใช้ Noto Sans Bold)
//   Protomaps ใช้ "Noto Sans Medium" ซึ่ง OpenFreeMap ไม่มี → แทนด้วย Noto Sans Bold · sprite ไอคอนจาก protomaps basemaps-assets
// URL ในแอปเป็น https://localhost/basemap/... (Capacitor androidScheme https) — MapLibre ต้องการ URL เต็มของไทล์
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'app', 'basemap');
const req = m => require(path.join(ROOT, 'app', 'node_modules', m));
const BASE = 'https://localhost/basemap/';
// ขอบเขต (ตามแผนเฟส 2): กลุ่มป่าดงพญาเย็น-เขาใหญ่ + รอบนอก · ซูม 0–14 (ซูมเกิน 14 MapLibre ขยายจากแผ่น 14)
const BBOX = [100.9, 13.45, 103.45, 14.85], MINZ = 0, MAXZ = 14;
const FONTS = ['Noto Sans Regular', 'Noto Sans Bold', 'Noto Sans Italic'];
// ช่วงอักขระของฟอนต์: ละติน/ตัวเลข, ละตินขยาย, ไทย U+0E00–0E7F, ละตินขยายเพิ่ม (ชื่อเวียดนาม/ต่างประเทศ — MapLibre ขอเมื่อซูม 12 เขาใหญ่), เครื่องหมาย (– · ‘ ’)
const RANGES = ['0-255', '256-511', '3584-3839', '7680-7935', '8192-8447'];
const SPRITE = 'https://protomaps.github.io/basemaps-assets/sprites/v4/light';
const ATTR = '<a href="https://protomaps.com">Protomaps</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const lon2x = (lo, z) => Math.floor((lo + 180) / 360 * 2 ** z);
const lat2y = (la, z) => { const r = la * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z) };
/* รายการแผ่น [z,x,y] ที่ทับขอบเขต */
function tileList(bbox = BBOX, z0 = MINZ, z1 = MAXZ) {
  const L = [];
  for (let z = z0; z <= z1; z++) {
    const xa = lon2x(bbox[0], z), xb = lon2x(bbox[2], z), ya = lat2y(bbox[3], z), yb = lat2y(bbox[1], z);
    for (let x = xa; x <= xb; x++) for (let y = ya; y <= yb; y++) L.push([z, x, y]);
  }
  return L;
}

/* style.json ของแอป (ทดสอบใน test/app.test.js) */
function makeStyle(layersFn, flavor, build) {
  const layers = layersFn('protomaps', flavor, { lang: 'th' });
  const fix = v => Array.isArray(v) ? v.map(fix) : v === 'Noto Sans Medium' ? 'Noto Sans Bold' : v;
  for (const l of layers) if (l.layout && l.layout['text-font']) l.layout['text-font'] = fix(l.layout['text-font']);
  return {
    version: 8, name: 'FireMap DPKY ออฟไลน์ (Protomaps ' + build + ')',
    glyphs: BASE + 'fonts/{fontstack}/{range}.pbf', sprite: BASE + 'sprite/light',
    sources: { protomaps: { type: 'vector', tiles: [BASE + 't/{z}/{x}/{y}.pbf'], minzoom: MINZ, maxzoom: MAXZ, bounds: BBOX, attribution: ATTR } },
    layers,
  };
}

async function get(u) { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + u); return Buffer.from(await r.arrayBuffer()) }

async function assets(build) {
  const { layers, namedFlavor } = req('@protomaps/basemaps');
  fs.mkdirSync(path.join(OUT, 'sprite'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'style.json'), JSON.stringify(makeStyle(layers, namedFlavor('light'), build)));
  for (const f of FONTS) {
    fs.mkdirSync(path.join(OUT, 'fonts', f), { recursive: true });
    for (const r of RANGES) { const p = path.join(OUT, 'fonts', f, r + '.pbf'); if (!fs.existsSync(p)) fs.writeFileSync(p, await get('https://tiles.openfreemap.org/fonts/' + encodeURIComponent(f) + '/' + r + '.pbf')) }
  }
  for (const s of ['.json', '.png', '@2x.json', '@2x.png']) { const p = path.join(OUT, 'sprite', 'light' + s); if (!fs.existsSync(p)) fs.writeFileSync(p, await get(SPRITE + s)) }
}

async function tiles(build) {
  const { PMTiles } = req('pmtiles');
  const pm = new PMTiles('https://build.protomaps.com/' + build + '.pmtiles');
  const h = await pm.getHeader();
  const L = tileList().filter(([z]) => z <= h.maxZoom);
  let done = 0, got = 0, bytes = 0, i = 0;
  const one = async ([z, x, y]) => {
    const p = path.join(OUT, 't', String(z), String(x), y + '.pbf');
    if (fs.existsSync(p)) { done++; return }
    for (let k = 0; ; k++) {
      try {
        const r = await pm.getZxy(z, x, y);
        if (r && r.data) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(r.data)); got++; bytes += r.data.byteLength }
        break;
      } catch (e) { if (k >= 3) throw e; await new Promise(o => setTimeout(o, 1000 * (k + 1))) }
    }
    if (++done % 500 === 0) console.log(`  ${done}/${L.length} แผ่น · ใหม่ ${got} · ${(bytes / 1048576).toFixed(1)} MB`);
  };
  /* ทีละ 8 คำขอพร้อมกัน — ไม่ถล่มเซิร์ฟเวอร์ของ Protomaps */
  await Promise.all(Array.from({ length: 8 }, async () => { while (i < L.length) await one(L[i++]) }));
  return { n: L.length, got, bytes, maxZoom: h.maxZoom };
}

async function main() {
  const arg = process.argv.slice(2).find(a => /^\d{8}$/.test(a));
  let build = arg;
  if (!build) {
    const old = fs.existsSync(path.join(OUT, 'meta.json')) && JSON.parse(fs.readFileSync(path.join(OUT, 'meta.json'), 'utf8')).build;
    if (old) build = old; /* โหลดต่อจาก build เดิม — เปลี่ยน build ต้องลบ app/basemap ก่อน (ไทล์ต่าง build ปนกันไม่ได้) */
    else { const b = JSON.parse(await get('https://build-metadata.protomaps.dev/builds.json')); build = b[b.length - 1].key.replace('.pmtiles', '') }
  }
  console.log('Protomaps build ' + build + ' → ' + OUT);
  fs.mkdirSync(OUT, { recursive: true });
  await assets(build);
  let t = null;
  if (!process.argv.includes('--style')) t = await tiles(build);
  const meta = { build, bbox: BBOX, minzoom: MINZ, maxzoom: MAXZ, at: new Date().toISOString(), tiles: t };
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 1));
  console.log('✅ ' + JSON.stringify(meta));
}
if (require.main === module) main().catch(e => { console.error('❌ ' + e.message); process.exit(1) });
module.exports = { tileList, makeStyle, BBOX, MAXZ, BASE };
