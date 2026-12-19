#!/usr/bin/env node
// ชั้น "ลุ่มน้ำ" (19 ธ.ค. 69 ผู้ใช้ส่งไฟล์แล้วสั่ง "ทำเลย"): ขอบเขตลุ่มน้ำตามกฎหมาย สทนช. (ONWR) ปี 2564 — Shapefile UTM 47N WGS84
//   ลุ่มน้ำหลักที่ทับกลุ่มป่า (ทั้งลุ่มในประเทศไทย) {l:'m'} + ลุ่มน้ำสาขาที่ทับกลุ่มป่า ≥ 0.5 ตร.กม. {l:'s'}
//   {c รหัส, n ชื่อ, m ลุ่มน้ำหลัก, a ตร.กม. ทั้งลุ่ม (ตามไฟล์), f ตร.กม. ในแนวเขตพื้นที่อนุรักษ์ 7 แห่ง, p [[พื้นที่อนุรักษ์, ตร.กม.],…]} + จุดป้ายชื่อ {t:1}
//   node scripts/build_basin.js <MainBasin_….shp> <SubBasin_….shp>      (~10 วิ · ต้นฉบับ D:\cache\basin)
// ผล data/basin/basin.json · build_twriv.js ใช้ ras() + ไฟล์นี้กันเส้นทางน้ำไหลข้ามสันปันน้ำหลัก
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const { utm47 } = require('./import_river25');
const polyOf = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
const bbox = R => { const b = [1e9, 1e9, -1e9, -1e9]; for (const r of R) for (const [x, y] of r) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y } return b };
/* ระบายชุดวงปิด (even-odd) ลงตาราง: A = [[วง,…],…] → Int16 ลำดับรูป หรือ -1 · w = {x, y, g องศา/ช่อง, W, H} */
function ras(A, w) {
  const m = new Int16Array(w.W * w.H).fill(-1);
  A.forEach((R, i) => {
    const rows = Array.from({ length: w.H }, () => null);
    for (const r of R) for (let k = 0, j = r.length - 1; k < r.length; j = k++) {
      const p = r[k], q = r[j]; if (p[1] === q[1]) continue; const lo = Math.min(p[1], q[1]), hi = Math.max(p[1], q[1]);
      for (let y = Math.max(0, Math.ceil((lo - w.y) / w.g - 0.5)); y < w.H; y++) { const cy = w.y + (y + 0.5) * w.g; if (cy >= hi) break; if (cy < lo) continue; (rows[y] || (rows[y] = [])).push(p[0] + (cy - p[1]) / (q[1] - p[1]) * (q[0] - p[0])) }
    }
    rows.forEach((xs, y) => { if (!xs) return; xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil((xs[k] - w.x) / w.g - 0.5)); x < w.W && w.x + (x + 0.5) * w.g < xs[k + 1]; x++) m[y * w.W + x] = i });
  });
  return m;
}
/* ลดจุดโดยให้เส้นร่วมของรูปข้างเคียงตรงกัน: ตัดวงที่จุดซึ่งชุดรูปที่ใช้ร่วมเปลี่ยน แล้วลดทีละช่วงในทิศเดียวกันเสมอ · A = [[วง,…],…] */
function simplifyShared(A, tol, dp) {
  const key = p => p[0] + ',' + p[1], own = new Map();
  A.forEach((R, i) => R.forEach(r => r.forEach(p => { const k = key(p); let s = own.get(k); if (!s) own.set(k, s = new Set()); s.add(i) })));
  const sig = p => [...own.get(key(p))].sort((a, b) => a - b).join();
  return A.map(R => R.map(r0 => {
    const r = key(r0[0]) === key(r0[r0.length - 1]) ? r0.slice(0, -1) : r0.slice(), n = r.length, br = []; if (n < 4) return null;
    for (let k = 0; k < n; k++) { const s = sig(r[k]); if (s !== sig(r[(k + n - 1) % n]) && s.length >= sig(r[(k + n - 1) % n]).length || s !== sig(r[(k + 1) % n]) && s.length >= sig(r[(k + 1) % n]).length) br.push(k) }
    if (br.length < 2) { let m = 0; for (let k = 1; k < n; k++) if (r[k][0] < r[m][0] || (r[k][0] === r[m][0] && r[k][1] < r[m][1])) m = k; br.length = 0; br.push(m, (m + (n >> 1)) % n); br.sort((a, b) => a - b) }
    const out = []; for (let b = 0; b < br.length; b++) { const s = br[b], e = br[(b + 1) % br.length], c = []; for (let k = s; ; k = (k + 1) % n) { c.push(r[k]); if (k === e && c.length > 1) break } const f = key(c[0]) <= key(c[c.length - 1]), d = dp(f ? c : c.slice().reverse(), tol); if (!f) d.reverse(); out.push(...d.slice(0, -1)) }
    out.push(out[0]); return out.length >= 4 ? out : null;
  }).filter(Boolean));
}
/* วง shapefile → MultiPolygon: วงนอกตามเข็ม (พื้นที่ลบ) · รูเข้าวงนอกที่ครอบ */
function toMulti(R, inside) {
  const area = r => { let s = 0; for (let k = 0, j = r.length - 1; k < r.length; j = k++) s += r[j][0] * r[k][1] - r[k][0] * r[j][1]; return s / 2 }, O = [], H = [];
  for (const r of R) (area(r) < 0 ? O : H).push(r); const P = O.sort((a, b) => Math.abs(area(a)) - Math.abs(area(b))).map(r => [r]);
  for (const h of H) { const q = P.find(p => inside([[p[0]]])(h[0])); if (q) q.push(h) } return P;
}
function readPolys(B) {
  const s = fs.readFileSync(B + '.shp'), x = fs.readFileSync(B + '.shx'), d = fs.readFileSync(B + '.dbf'), td = new TextDecoder('windows-874'), n = d.readUInt32LE(4), hl = d.readUInt16LE(8), rl = d.readUInt16LE(10), F = []; let o = 1;
  for (let p = 32; d[p] !== 13; p += 32) { F.push([d.toString('latin1', p, p + 11).split('\0')[0], o, d[p + 16]]); o += d[p + 16] }
  const out = []; for (let i = 0; i < n; i++) { const a = {}; for (const [k, u, l] of F) a[k] = td.decode(d.subarray(hl + i * rl + u, hl + i * rl + u + l)).trim();
    a.rings = () => { const p = x.readInt32BE(100 + i * 8) * 2 + 8, np = s.readInt32LE(p + 36), nt = s.readInt32LE(p + 40), q = p + 44 + np * 4, R = []; for (let k = 0; k < np; k++) { const u = s.readInt32LE(p + 44 + k * 4), v = k + 1 < np ? s.readInt32LE(p + 48 + k * 4) : nt, c = []; for (let m = u; m < v; m++) c.push(utm47(s.readDoubleLE(q + m * 16), s.readDoubleLE(q + m * 16 + 8)).map(z => Math.round(z * 1e6) / 1e6)); R.push(c) } return R }; out.push(a) }
  return out;
}
module.exports = { ras, simplifyShared, toMulti, bbox };
if (require.main === module) {
  const { inside, dp, segIndex } = require('./build_twriv'), [mf, sf] = process.argv.slice(2);
  if (!sf) { console.error('ใช้: node scripts/build_basin.js <ลุ่มน้ำหลัก.shp> <ลุ่มน้ำสาขา.shp>'); process.exit(1) }
  const cons = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'geo.json'), 'utf8')).cons.features.map(f => ({ n: f.properties.name, R: polyOf(f.geometry).flat() })), b = bbox(cons.flatMap(c => c.R));
  const g = 0.001, w = { x: b[0] - 0.01, y: b[1] - 0.01, g, W: Math.ceil((b[2] - b[0] + 0.02) / g), H: Math.ceil((b[3] - b[1] + 0.02) / g) }, C = cons.map(c => ras([c.R], w));
  const r4 = v => Math.round(v * 1e4) / 1e4, feats = [], pts = [];
  for (const [l, file, cc, nn, tol, min] of [['m', mf, 'MB_CODE', 'MBASIN_T', 0.0006, 0.5], ['s', sf, 'SB_CODE', 'SB_NAME_T', 0.0003, 0.5]]) {
    const L = readPolys(file.slice(0, -4)).filter(a => !/-is/.test(a[cc])).map(a => ({ a, R: a.rings() })).filter(({ R }) => { const q = bbox(R); return q[2] > b[0] && q[0] < b[2] && q[3] > b[1] && q[1] < b[3] });
    const m = ras(L.map(x => x.R), w), f = L.map(() => new Map()), u = L.map(() => 0);
    for (let i = 0; i < m.length; i++) { if (m[i] < 0) continue; const km2 = g * g * 111.32 * 110.57 * Math.cos((w.y + (Math.floor(i / w.W) + 0.5) * g) * Math.PI / 180); let any = false; C.forEach((c, k) => { if (c[i] === 0) { any = true; f[m[i]].set(k, (f[m[i]].get(k) || 0) + km2) } }); if (any) u[m[i]] += km2 }
    const S = simplifyShared(L.map(x => x.R), tol, dp);
    L.forEach(({ a, R }, i) => { if (u[i] < min) return;
      const pr = { l, c: a[cc], n: a[nn].split(' (ลุ่มน้ำสาขา)').join(''), m: a.MBASIN_T, a: Math.round(+a.AREA_SQKM), f: Math.round(u[i] * 10) / 10, p: [...f[i]].map(([k, v]) => [cons[k].n, Math.round(v * 10) / 10]).filter(q => q[1] >= 0.5).sort((p, q) => q[1] - p[1]) };
      const M = toMulti(S[i].map(r => r.map(q => [r4(q[0]), r4(q[1])])), inside); feats.push({ type: 'Feature', properties: pr, geometry: { type: 'MultiPolygon', coordinates: M } });
      /* ป้าย: จุดในลุ่มที่ห่างขอบมากสุด */
      const q = bbox(R), I = inside(M), nr = segIndex(M.flat()), st = Math.max(q[2] - q[0], q[3] - q[1]) / 30; let bd = -1, bp = null;
      for (let x = q[0]; x < q[2]; x += st) for (let y = q[1]; y < q[3]; y += st) if (I([x, y])) { const h = nr([x, y], 20), d = h ? h.d : 20; if (d > bd) { bd = d; bp = [x, y] } }
      pts.push({ type: 'Feature', properties: { l, t: 1, n: pr.n }, geometry: { type: 'Point', coordinates: bp.map(r4) } }); console.log(l, pr.c, pr.n, pr.a, 'ตร.กม. · ในป่า', pr.f) });
  }
  const s = JSON.stringify({ type: 'FeatureCollection', src: 'ขอบเขตลุ่มน้ำตามกฎหมาย สำนักงานทรัพยากรน้ำแห่งชาติ (สทนช.) พ.ศ. 2564', built: new Date().toISOString().slice(0, 10), features: [...feats, ...pts] });
  fs.mkdirSync(path.join(ROOT, 'data', 'basin'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'data', 'basin', 'basin.json'), s); console.log('data/basin/basin.json', (s.length / 1024).toFixed(0), 'KB');
}
