#!/usr/bin/env node
// 20 ธ.ค. 69: ชั้น "คำนวณ GEM-15" ถอดออกจากเว็บแล้ว (ผู้ใช้สั่ง) — ไฟล์นี้คงไว้เพราะ build_access/build_twriv ใช้ flow() lon2x() lat2y()
// ชั้น "แม่น้ำ ลำน้ำสาขา" ในพื้นที่กลุ่มป่า (12 ธ.ค. 69 ผู้ใช้สั่ง "เพิ่มข้อมูลชั้นแม่น้ำ ลำน้ำสาขา น้อยใหญ่ทั้งหมด ในพื้นที่กลุ่มป่า")
//   OSM มีลำห้วยในกรอบกลุ่มป่าแค่ ~225 สาย (ป่าลึกแทบไม่มี) → คำนวณทางน้ำเองจากความสูง GEM-15 (data/dem15 ซูม 12 ≈ 37 ม.)
//   1) ต่อไทล์ Terrarium เป็นตาราง  2) เติมแอ่ง priority-flood + epsilon (Barnes 2014)  3) ทิศการไหล D8 ชันสุด
//   4) พื้นที่รับน้ำสะสม  5) ลำน้ำ = พื้นที่รับน้ำ ≥ --km2 (ค่าเริ่ม 0.5 ตร.กม.) · ลำดับลำน้ำ Strahler
//   6) ตัดเฉพาะในแนวเขตพื้นที่อนุรักษ์ (geo.cons) + พื้นที่เฝ้าระวังพิเศษ จปร. (data/watch.json) ระบายลงตาราง · ทำให้เส้นเรียบ (Douglas–Peucker ≈ 0.6 พิกเซล)
//   + ชื่อแม่น้ำ/ลำห้วยจาก OpenStreetMap (Overpass; waterway river/stream ที่มีชื่อ ตัดในแนวเขต) ใช้เป็นป้ายชื่อเท่านั้น
// ผล: data/streams/streams.json {type:FeatureCollection, src, km2, features:[LineString {o: ลำดับ Strahler, n?: ชื่อ OSM}]}
// รันมือ (ไม่อยู่ใน workflow — ภูมิประเทศไม่เปลี่ยน): node scripts/build_streams.js [--km2 0.5] [--z 12] [--osm <ไฟล์ overpass json>]
// เทสต์ฟังก์ชันหลัก: test/streams.test.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] };

// ---------- พิกัดไทล์ (Web Mercator) ----------
const lon2x = (lon, z) => (lon + 180) / 360 * 256 * 2 ** z;
const lat2y = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z };
const x2lon = (x, z) => x / (256 * 2 ** z) * 360 - 180;
const y2lat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / (256 * 2 ** z); return 180 / Math.PI * Math.atan(Math.sinh(n)) };

// ---------- ฮีปน้อยสุด (คีย์ Float64, ค่า Int32) ----------
class Heap {
  constructor(cap) { this.k = new Float64Array(cap); this.v = new Int32Array(cap); this.n = 0 }
  push(k, v) {
    let i = this.n++; const K = this.k, V = this.v;
    while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p }
    K[i] = k; V[i] = v;
  }
  pop() {
    const K = this.k, V = this.v, top = V[0], k = K[--this.n], v = V[this.n]; let i = 0;
    for (;;) {
      let c = 2 * i + 1; if (c >= this.n) break;
      if (c + 1 < this.n && K[c + 1] < K[c]) c++;
      if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c;
    }
    K[i] = k; V[i] = v; return top;
  }
}
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], DL = [1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2];

// ตาราง z (NaN = ไม่มีข้อมูล) → {dir: Int8 (-1 = ไหลออกขอบ), order: Int32 ลำดับจากต่ำไปสูง (ปลายน้ำก่อน)}
function flow(z, W, H) {
  const N = W * H, f = Float64Array.from(z), seen = new Uint8Array(N), order = new Int32Array(N), hp = new Heap(N);
  let m = 0;
  const valid = i => !Number.isNaN(f[i]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!valid(i)) continue;
    let edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
    for (let d = 0; !edge && d < 8; d++) if (!valid(i + DY[d] * W + DX[d])) edge = true;
    if (edge) { seen[i] = 1; hp.push(f[i], i) }
  }
  while (hp.n) {
    const c = hp.pop(); order[m++] = c; const cx = c % W, cy = (c - cx) / W;
    for (let d = 0; d < 8; d++) {
      const nx = cx + DX[d], ny = cy + DY[d]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = ny * W + nx; if (seen[n] || !valid(n)) continue;
      seen[n] = 1; if (f[n] <= f[c]) f[n] = f[c] + 1e-4; hp.push(f[n], n);
    }
  }
  const dir = new Int8Array(N).fill(-1);
  for (let k = 0; k < m; k++) {
    const i = order[k], x = i % W, y = (i - x) / W; let best = 0, bd = -1;
    for (let d = 0; d < 8; d++) {
      const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = ny * W + nx; if (!valid(n)) continue;
      const s = (f[i] - f[n]) / DL[d]; if (s > best) { best = s; bd = d }
    }
    dir[i] = bd;
  }
  return { dir, order: order.subarray(0, m), filled: f };
}
// พื้นที่รับน้ำ (จำนวนเซลล์ รวมตัวเอง) — ไล่จากต้นน้ำ (ท้ายของ order) ลงปลายน้ำ
function accum(dir, order, W) {
  const a = new Float64Array(dir.length);
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k]; a[i] += 1; const d = dir[i]; if (d < 0) continue;
    a[i + DY[d] * W + DX[d]] += a[i];
  }
  return a;
}
// ลำดับ Strahler เฉพาะเซลล์ลำน้ำ (st = Uint8 1 = ลำน้ำ)
function strahler(dir, order, st, W) {
  const o = new Uint8Array(dir.length), mx = new Uint8Array(dir.length), cnt = new Uint8Array(dir.length);
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k]; if (!st[i]) continue;
    o[i] = mx[i] === 0 ? 1 : (cnt[i] >= 2 ? mx[i] + 1 : mx[i]);
    const d = dir[i]; if (d < 0) continue; const n = i + DY[d] * W + DX[d]; if (!st[n]) continue;
    if (o[i] > mx[n]) { mx[n] = o[i]; cnt[n] = 1 } else if (o[i] === mx[n]) cnt[n]++;
  }
  return o;
}
// แยกเส้น: เริ่มที่ต้นน้ำ/จุดบรรจบ/จุดที่ลำดับหรือการอยู่ในเขต (ins) เปลี่ยน ไล่ลงจนถึงจุดตัดถัดไป → [{o, p:[เซลล์…]}] (เฉพาะส่วนในเขต)
function links(dir, st, ord, ins, W) {
  const N = dir.length, up = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (st[i] && dir[i] >= 0) { const n = i + DY[dir[i]] * W + DX[dir[i]]; if (st[n]) up[n]++ }
  const head = i => up[i] !== 1 || (() => { /* ต้นน้ำทางเดียว: ตัดเมื่อเปลี่ยนลำดับ/เขต */
    for (let d = 0; d < 8; d++) { const n = i - DY[d] * W - DX[d]; if (n >= 0 && n < N && st[n] && dir[n] === d) return ord[n] !== ord[i] || ins[n] !== ins[i] } return false })();
  const out = [];
  for (let i = 0; i < N; i++) {
    if (!st[i] || !head(i)) continue;
    const p = [i]; let c = i;
    for (;;) {
      const d = dir[c]; if (d < 0) break; const n = c + DY[d] * W + DX[d]; if (!st[n]) break;
      p.push(n); if (head(n)) break; c = n;
    }
    if (ins[i] && p.length >= 2) out.push({ o: ord[i], p: ins[p[p.length - 1]] ? p : p.slice(0, -1) });
  }
  return out.filter(l => l.p.length >= 2);
}
function dp(pts, tol) { /* Douglas–Peucker ([[x,y]…]) */
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]], t2 = tol * tol;
  while (st.length) {
    const [a, b] = st.pop(); const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
    let mi = -1, md = t2;
    for (let i = a + 1; i < b; i++) { const [px, py] = pts[i]; let t = ((px - ax) * dx + (py - ay) * dy) / L; t = Math.max(0, Math.min(1, t)); const ex = ax + t * dx - px, ey = ay + t * dy - py, e = ex * ex + ey * ey; if (e > md) { md = e; mi = i } }
    if (mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]) }
  }
  return pts.filter((_, i) => keep[i]);
}
// ระบายรูปหลายเหลี่ยม (lon/lat) ลงตาราง (scanline even-odd) → Uint8 1 = ในเขต
function rasterize(features, W, H, X0, Y0, z) {
  const m = new Uint8Array(W * H);
  for (const f of features) {
    const g = f.geometry, P = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    for (const poly of P) {
      const rings = poly.map(r => r.map(([lo, la]) => [lon2x(lo, z) - X0, lat2y(la, z) - Y0]));
      const ys = rings.flat().map(p => p[1]), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
      for (let y = y0; y <= y1; y++) {
        const cy = y + 0.5, xs = [];
        for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > cy) !== (yj > cy)) xs.push(xi + (cy - yi) / (yj - yi) * (xj - xi)) }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.max(0, Math.ceil(xs[k] - 0.5)), b = Math.min(W - 1, Math.floor(xs[k + 1] - 0.5)); for (let x = a; x <= b; x++) m[y * W + x] ^= 1 }
      }
    }
  }
  return m;
}
module.exports = { Heap, flow, accum, strahler, links, dp, rasterize, lon2x, lat2y, x2lon, y2lat };

if (require.main === module) (async () => {
  const { readPNG } = require('./lib/png');
  const Z = +arg('z', 12), KM2 = +arg('km2', 0.5), DIR = path.join(ROOT, 'data', 'dem15', String(Z));
  const T = []; for (const x of fs.readdirSync(DIR)) for (const f of fs.readdirSync(path.join(DIR, x))) T.push([+x, parseInt(f)]);
  const tx0 = Math.min(...T.map(t => t[0])), tx1 = Math.max(...T.map(t => t[0])), ty0 = Math.min(...T.map(t => t[1])), ty1 = Math.max(...T.map(t => t[1]));
  const W = (tx1 - tx0 + 1) * 256, H = (ty1 - ty0 + 1) * 256, X0 = tx0 * 256, Y0 = ty0 * 256;
  console.log(`ไทล์ ${T.length} แผ่น ตาราง ${W}×${H}`);
  const z = new Float32Array(W * H).fill(NaN);
  for (const [tx, ty] of T) {
    const { w, rgba } = readPNG(fs.readFileSync(path.join(DIR, String(tx), ty + '.png')));
    const ox = (tx - tx0) * 256, oy = (ty - ty0) * 256;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = (y * w + x) * 4; z[(oy + y) * W + ox + x] = rgba[k] * 256 + rgba[k + 1] + rgba[k + 2] / 256 - 32768 }
  }
  const t0 = Date.now(), F = flow(z, W, H); console.log('ทิศการไหล', ((Date.now() - t0) / 1e3).toFixed(1), 'วิ');
  const A = accum(F.dir, F.order, W);
  const cons = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'geo.json'), 'utf8')).cons.features;
  /* + พื้นที่เฝ้าระวังพิเศษ (data/watch.json — จปร.; 13 ธ.ค. 69 ผู้ใช้สั่ง "เพิ่มลำน้ำใน จปร. ด้วย") */
  let wa = []; try { wa = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'watch.json'), 'utf8')).areas || [] } catch (e) { }
  const ins = rasterize([...cons, ...wa.map(a => ({ geometry: { type: 'MultiPolygon', coordinates: a.c } }))], W, H, X0, Y0, Z);
  const st = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const y = Math.floor(i / W), lat = y2lat(Y0 + y + 0.5, Z), px = 40075016.7 * Math.cos(lat * Math.PI / 180) / (256 * 2 ** Z);
    if (A[i] * px * px / 1e6 >= KM2) st[i] = 1;
  }
  const ord = strahler(F.dir, F.order, st, W), L = links(F.dir, st, ord, ins, W);
  const P = i => { const x = i % W, y = (i - x) / W; return [X0 + x + 0.5, Y0 + y + 0.5] };
  const r5 = v => Math.round(v * 1e5) / 1e5;
  const feats = L.map(l => ({ type: 'Feature', properties: { o: l.o }, geometry: { type: 'LineString', coordinates: dp(l.p.map(P), 0.6).map(([x, y]) => [r5(x2lon(x, Z)), r5(y2lat(y, Z))]) } }));
  // ชื่อจาก OSM (ป้ายชื่อ) — แม่น้ำ/ลำห้วยที่มีชื่อ เฉพาะส่วนในเขต
  let nm = [];
  try {
    let j; const of = arg('osm');
    if (of) j = JSON.parse(fs.readFileSync(of, 'utf8'));
    else {
      const b = [ty1 + 1, tx0, ty0, tx1 + 1].map((v, k) => k % 2 ? x2lon(v * 256, Z) : y2lat(v * 256, Z));
      const q = `[out:json][timeout:170];way["waterway"~"^(river|stream)$"]["name"](${b.map(v => v.toFixed(3)).join(',')});out tags geom;`;
      const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'User-Agent': 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)' }, signal: AbortSignal.timeout(200e3) });
      if (!r.ok) throw new Error('Overpass HTTP ' + r.status); j = await r.json();
    }
    for (const e of j.elements || []) {
      const n = e.tags && (e.tags['name:th'] || e.tags.name); if (!n || !e.geometry || !/[ก-๙]/.test(n)) continue;
      let seg = [];
      const push = () => { if (seg.length >= 2) nm.push({ type: 'Feature', properties: { n, w: e.tags.waterway === 'river' ? 1 : 0 }, geometry: { type: 'LineString', coordinates: seg } }); seg = [] };
      for (const g of e.geometry) {
        const x = Math.floor(lon2x(g.lon, Z) - X0), y = Math.floor(lat2y(g.lat, Z) - Y0);
        if (x >= 0 && y >= 0 && x < W && y < H && ins[y * W + x]) seg.push([r5(g.lon), r5(g.lat)]); else push();
      }
      push();
    }
  } catch (e) { console.error('ชื่อจาก OSM ไม่ได้:', e.message) }
  const out = { type: 'FeatureCollection', src: 'คำนวณจากความสูง GEM-15 (Google) ซูม ' + Z + ' · ป้ายชื่อ © OpenStreetMap contributors', km2: KM2, built: new Date().toISOString().slice(0, 10), features: [...feats, ...nm.map(f => ({ ...f, properties: { ...f.properties, l: 1 } }))] };
  const D = path.join(ROOT, 'data', 'streams'); fs.mkdirSync(D, { recursive: true });
  const s = JSON.stringify(out); fs.writeFileSync(path.join(D, 'streams.json'), s);
  const km = feats.reduce((t, f) => { const c = f.geometry.coordinates; for (let i = 1; i < c.length; i++) { const dx = (c[i][0] - c[i - 1][0]) * 111.32 * Math.cos(c[i][1] * Math.PI / 180), dy = (c[i][1] - c[i - 1][1]) * 110.57; t += Math.hypot(dx, dy) } return t }, 0);
  const byO = {}; for (const f of feats) byO[f.properties.o] = (byO[f.properties.o] || 0) + 1;
  console.log(`ลำน้ำ ${feats.length} ช่วง ยาวรวม ${Math.round(km)} กม. ลำดับ ${JSON.stringify(byO)} · ชื่อ OSM ${nm.length} ช่วง · ไฟล์ ${(s.length / 1048576).toFixed(2)} MB`);
})().catch(e => { console.error('build_streams:', e.stack || e.message); process.exit(1) });
