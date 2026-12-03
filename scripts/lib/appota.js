// บันเดิลอัปเดตข้อมูลของแอป Android (OTA — docs/android-app-plan.md เฟส 5) → _site/app/bundle.zip + bundle.json
// build_site.js เรียกทุกรอบ (~1 วิ) · เนื้อหาเหมือนเดิม = zip เหมือนเดิมทุกไบต์ (เวลาในไฟล์คงที่ + เรียงชื่อ) → v เดิม แอปไม่โหลดซ้ำ
// ในบันเดิล: index.html ของแอป (แทน CDN + ap.js เหมือน build_app) + js/ + data/emb/ (สถิติย้อนหลัง hdata/adata ฯลฯ) + data/*.json เล็ก (<200 KB ไม่ใช่ชั้นที่ 2)
// ไม่อยู่ในบันเดิล = แอปใช้ไฟล์ใน APK (แผนที่ฐาน dem15 chm15 เผาไหม้ ภาพ คู่มือ vendor) — Ota.java อ่านไฟล์ในบันเดิลก่อน ไม่มีค่อยใช้ของ APK
// แอปติดตั้งเมื่อ api ของบันเดิล ≤ api ของปลั๊กอิน Ota ใน APK (เพิ่ม api เมื่อ index.html/ap.js ต้องการโค้ด Java ใหม่)
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const API = 1;

/* zip แบบ deflate · ชื่อไฟล์ UTF-8 (bit 11) · วันที่คงที่ 1 ม.ค. 2020 · files = [[ชื่อ, Buffer]] */
function zip(files) {
  const loc = [], cen = [];
  let off = 0;
  const T = 0, D = ((2020 - 1980) << 9) | (1 << 5) | 1;
  for (const [name, data] of files) {
    const n = Buffer.from(name, 'utf8'), c = zlib.deflateRawSync(data, { level: 9 }), crc = zlib.crc32(data);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt16LE(T, 10); h.writeUInt16LE(D, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(c.length, 18); h.writeUInt32LE(data.length, 22);
    h.writeUInt16LE(n.length, 26); h.writeUInt16LE(0, 28);
    loc.push(h, n, c);
    const e = Buffer.alloc(46);
    e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); e.writeUInt16LE(20, 6); e.writeUInt16LE(0x0800, 8); e.writeUInt16LE(8, 10);
    e.writeUInt16LE(T, 12); e.writeUInt16LE(D, 14); e.writeUInt32LE(crc, 16); e.writeUInt32LE(c.length, 20); e.writeUInt32LE(data.length, 24);
    e.writeUInt16LE(n.length, 28); e.writeUInt32LE(off, 42);
    cen.push(e, n);
    off += 30 + n.length + c.length;
  }
  const cs = cen.reduce((s, b) => s + b.length, 0), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cs, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...loc, ...cen, end]);
}

/* ไฟล์ใน _site ที่ใส่ในบันเดิล (path แบบ /) */
const L2 = /^data\/(gfs_vr|cams_grid|tle|wxsrc)\.json$/;
function pick(site) {
  const out = [];
  const walk = (d, rel) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
      const p = path.join(d, e.name), r = rel + e.name;
      if (e.isDirectory()) walk(p, r + '/'); else out.push(r);
    }
  };
  for (const d of ['js', 'data/emb']) if (fs.existsSync(path.join(site, d))) walk(path.join(site, d), d + '/');
  const dd = path.join(site, 'data');
  if (fs.existsSync(dd)) for (const f of fs.readdirSync(dd).sort()) {
    const r = 'data/' + f, st = fs.statSync(path.join(dd, f));
    if (st.isFile() && /\.json$/.test(f) && st.size < 200e3 && !L2.test(r)) out.push(r);
  }
  return out;
}

/* สร้างบันเดิล · appHtml/vendorize มาจาก build_app.js · apSrc = ข้อความ app/src/ap.js */
function build(site, apSrc, { appHtml, vendorize }) {
  const files = pick(site).map(r => {
    let b = fs.readFileSync(path.join(site, r));
    if (r.startsWith('js/')) b = Buffer.from(vendorize(b.toString('utf8')).text, 'utf8');
    return [r, b];
  });
  const raw = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
  /* รุ่น = แฮชของเนื้อหา (ก่อนใส่ ap.js) — ใช้เป็นชื่อโฟลเดอร์ในเครื่องและ AP.build */
  const h = crypto.createHash('sha256').update(raw).update(apSrc);
  for (const [r, b] of files) h.update(r).update(b);
  const v = h.digest('hex').slice(0, 12);
  /* แผนที่ฐานในเครื่อง: APK ที่ออกทุกรุ่นมี app/basemap (build_app เตือนถ้าไม่มี) จึงตั้ง '1' */
  const ap = apSrc.split('__AP_BUILD__').join('ota ' + v).split('__AP_OFF__').join('1').split('__AP_V__').join(v);
  files.unshift(['index.html', Buffer.from(appHtml(raw, ap).html, 'utf8')]);
  const z = zip(files);
  return { v, zip: z, meta: { v, api: API, sha256: crypto.createHash('sha256').update(z).digest('hex'), size: z.length, files: files.length, raw: files.reduce((s, f) => s + f[1].length, 0) } };
}

/* build_site: เขียน _site/app/ · ไม่มี app/src/ap.js (เช่นคัดลอกเฉพาะเว็บ) = ข้าม */
function write(site, root) {
  const apf = path.join(root, 'app', 'src', 'ap.js');
  if (!fs.existsSync(apf)) return null;
  const B = build(site, fs.readFileSync(apf, 'utf8'), require('../build_app'));
  const o = path.join(site, 'app');
  fs.mkdirSync(o, { recursive: true });
  fs.writeFileSync(path.join(o, 'bundle.zip'), B.zip);
  fs.writeFileSync(path.join(o, 'bundle.json'), JSON.stringify(Object.assign({ at: new Date().toISOString() }, B.meta)));
  return B.meta;
}

module.exports = { zip, pick, build, write, API };
