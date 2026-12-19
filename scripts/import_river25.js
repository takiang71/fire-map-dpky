#!/usr/bin/env node
// ตัดเส้นลำน้ำ 25 ลุ่มน้ำ (Shapefile ทั้งประเทศจากผู้ใช้ 19 ธ.ค. 69 "เส้นลำน้ำ.zip" → river_wgs84_25basin.shp, UTM 47N WGS84 — ที่มา GISTDA Portal https://gistdaportal.gistda.or.th/portal/home/index.html)
// เฉพาะกรอบกลุ่มป่า ± --pad องศา → JSON [{n: ชื่อ, c: [[lon,lat]…]}] ให้ build_twriv.js --shp (ไฟล์ต้นฉบับ 555 MB ไม่เก็บใน repo)
//   node --max-old-space-size=4000 scripts/import_river25.js <river_wgs84_25basin.shp> <ผล.json> [--pad 0.6]      (~15 วิ)
'use strict';
const fs = require('fs'), path = require('path');
/* UTM โซน 47N (WGS84) → [lon, lat] (อนุกรม Krüger ลำดับ 3 — คลาด < 1 ม. ทั่วประเทศไทย) */
const a = 6378137, f = 1 / 298.257223563, n = f / (2 - f), A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64);
const BE = [n / 2 - 2 * n * n / 3 + 37 * n ** 3 / 96, n * n / 48 + n ** 3 / 15, 17 * n ** 3 / 480], DE = [2 * n - 2 * n * n / 3 - 2 * n ** 3, 7 * n * n / 3 - 8 * n ** 3 / 5, 56 * n ** 3 / 15];
function utm47(E, N) {
  const x = N / (0.9996 * A), y = (E - 5e5) / (0.9996 * A); let xi = x, et = y;
  BE.forEach((b, i) => { const j = 2 * (i + 1); xi -= b * Math.sin(j * x) * Math.cosh(j * y); et -= b * Math.cos(j * x) * Math.sinh(j * y) });
  const c = Math.asin(Math.sin(xi) / Math.cosh(et)); let la = c; DE.forEach((d, i) => { la += d * Math.sin(2 * (i + 1) * c) });
  return [99 + Math.atan2(Math.sinh(et), Math.cos(xi)) * 180 / Math.PI, la * 180 / Math.PI];
}
/* shp/shx/dbf → เส้นที่จุดกลางกรอบอยู่ในหน้าต่าง w [x0,y0,x1,y1] · ตัดเส้นซ้ำ (ปลายสองข้าง + จำนวนจุดเท่ากัน) */
function readLines(shp, shx, dbf, w) {
  const N = dbf.readUInt32LE(4), hl = dbf.readUInt16LE(8), rl = dbf.readUInt16LE(10), out = [], seen = new Set(); let o = 1, nm = null;
  for (let p = 32; dbf[p] !== 13; p += 32) { if (dbf.toString('latin1', p, p + 11).split('\0')[0] === 'STR_NAME') nm = [o, dbf[p + 16]]; o += dbf[p + 16] }
  for (let i = 0; i < N; i++) {
    const p = shx.readInt32BE(100 + i * 8) * 2 + 8; if (shp.readInt32LE(p) !== 3) continue;
    const m = utm47((shp.readDoubleLE(p + 4) + shp.readDoubleLE(p + 20)) / 2, (shp.readDoubleLE(p + 12) + shp.readDoubleLE(p + 28)) / 2);
    if (m[0] < w[0] || m[0] > w[2] || m[1] < w[1] || m[1] > w[3]) continue;
    const np = shp.readInt32LE(p + 36), nt = shp.readInt32LE(p + 40), q = p + 44 + np * 4, name = nm ? dbf.toString('utf8', hl + i * rl + nm[0], hl + i * rl + nm[0] + nm[1]).trim() : '';
    for (let k = 0; k < np; k++) {
      const u = shp.readInt32LE(p + 44 + k * 4), v = k + 1 < np ? shp.readInt32LE(p + 48 + k * 4) : nt, c = [];
      for (let j = u; j < v; j++) c.push(utm47(shp.readDoubleLE(q + j * 16), shp.readDoubleLE(q + j * 16 + 8)).map(z => Math.round(z * 1e6) / 1e6));
      if (c.length < 2) continue;
      const s = c[0].join(), e = c[c.length - 1].join(), id = (s < e ? s + '|' + e : e + '|' + s) + '|' + c.length; if (seen.has(id)) continue; seen.add(id);
      out.push({ n: name, c });
    }
  }
  return out;
}
module.exports = { utm47, readLines };
if (require.main === module) {
  const [src, dst] = process.argv.slice(2), pi = process.argv.indexOf('--pad'), pad = pi < 0 ? 0.6 : +process.argv[pi + 1];
  if (!src || !dst) { console.error('ใช้: node scripts/import_river25.js <ไฟล์.shp> <ผล.json> [--pad 0.6]'); process.exit(1) }
  const geo = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'geo.json'), 'utf8')), b = [1e9, 1e9, -1e9, -1e9];
  for (const x of geo.cons.features) { const g = x.geometry; for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) for (const [u, v] of p[0]) { b[0] = Math.min(b[0], u); b[1] = Math.min(b[1], v); b[2] = Math.max(b[2], u); b[3] = Math.max(b[3], v) } }
  const B = src.slice(0, -4), L = readLines(fs.readFileSync(src), fs.readFileSync(B + '.shx'), fs.readFileSync(B + '.dbf'), [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad]);
  fs.writeFileSync(dst, JSON.stringify(L)); console.log('เส้นลำน้ำในกรอบ', L.length, '→', dst);
}
