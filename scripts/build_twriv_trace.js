#!/usr/bin/env node
// ลากเส้นลำน้ำช่วงที่ OpenStreetMap ขาด (ฝั่งกัมพูชาติดสระแก้ว) จากภาพ Sentinel-2 (20 ธ.ค. 69 ผู้ใช้สั่งเติมเส้นที่ไหลออกนอกประเทศ)
//   จุดนำ (WP) อ่านด้วยตาจากภาพผสม B08/B11/B04 วันที่ 1 ก.พ. 69 (นาแห้ง เห็นแนวไม้/น้ำในร่องชัด) → ทางค่าผ่านต่ำสุดบนความชื้น NDMI 10 ม. ภายใน 250 ม. จากแนวจุดนำ
//   ผล scripts/twriv_trace.json = way รูปแบบเดียวกับ Overpass ปลายใช้โหนด OSM เดิม (กราฟต่อกันเอง) ใส่เป็นไฟล์แรกของ build_twriv --osm
//   node scripts/build_twriv_trace.js <osm_near.json>      (~20 วิ)
'use strict';
const fs = require('fs'), path = require('path'), S = require('./lib/s2'), { km, dp, lenKm } = require('./build_twriv');
/* a/b = [way OSM, 'first'|'last'|'mid'] จุดต่อต้นน้ำ/ปลายน้ำ (mid = โหนดใกล้จุดนำตัวแรก/สุดท้ายที่สุด) */
const WP = [
  { id: -1, n: 'คลองลำสะโตน–สตึงสวายเจก', a: [1419754066, 'last'], b: [544600523, 'first'], w: [[102.908, 14.025], [102.9118, 14.0192], [102.9135, 14.0167], [102.917, 14.0137], [102.9178, 14.0096], [102.921, 14.0079], [102.925, 14.006], [102.9277, 14.011], [102.93, 14.0092], [102.9324, 14.0075], [102.9315, 14.0042], [102.935, 14.0008], [102.9367, 13.9979], [102.937, 13.9925], [102.941, 13.988], [102.94, 13.9846], [102.9436, 13.9854]] },
  { id: -2, n: 'คลองโอปะเจือน', a: [1424722782, 'last'], b: [1424880974, 'first'], w: [[102.7371, 13.7662], [102.7372, 13.7638]] },
  { id: -3, n: 'คลองโอปะเจือน', a: [1424880974, 'last'], b: [51931525, 'first'], w: [[102.765, 13.7495], [102.7747, 13.7483], [102.7825, 13.745], [102.785, 13.7408], [102.789, 13.737], [102.81, 13.739], [102.819, 13.736], [102.822, 13.7325], [102.8236, 13.7275], [102.8296, 13.725], [102.8356, 13.7233], [102.844, 13.7196], [102.85, 13.718], [102.8545, 13.7158], [102.8566, 13.7129], [102.8596, 13.694], [102.866, 13.684], [102.8699, 13.6767], [102.876, 13.671], [102.883, 13.668], [102.885, 13.6629], [102.891, 13.663], [102.9007, 13.6595], [102.9086, 13.6567], [102.9144, 13.652], [102.9213, 13.6433], [102.9286, 13.636], [102.927, 13.629], [102.927, 13.6224], [102.9277, 13.618], [102.9252, 13.611], [102.922, 13.6062], [102.9213, 13.6014]] },
  { id: -4, n: 'ห้วยพรมโหด–สตึงธม', a: [716890210, 'mid', [102.6364, 13.5992]], b: [487854563, 'mid', [102.646, 13.598]], w: [[102.639, 13.5985], [102.642, 13.5987]] },
  { id: -5, n: 'สตึงธม', a: [1472942467, 'last'], b: [51931526, 'first'], w: [[102.7288, 13.5952], [102.7297, 13.5925], [102.738, 13.5908], [102.7424, 13.5885], [102.7427, 13.5845], [102.757, 13.5854], [102.768, 13.583], [102.776, 13.58], [102.7823, 13.5808], [102.7862, 13.5854], [102.795, 13.586], [102.8028, 13.583], [102.809, 13.5792], [102.8107, 13.5723], [102.8147, 13.5654], [102.8234, 13.567], [102.8313, 13.5646], [102.8376, 13.5577], [102.8424, 13.5523], [102.8463, 13.5462], [102.8526, 13.54], [102.8594, 13.5363], [102.864, 13.5337], [102.8705, 13.536], [102.8716, 13.539], [102.877, 13.5384], [102.8813, 13.541], [102.8865, 13.5434]] },
];
const DATE = ['2026-02-01', '2026-02-01'], GRID = '48PTA', W10 = 10980, WID = 25; /* พิกเซล 10 ม. */
/* lon/lat → UTM โซน 48N (ซีรีส์ Snyder คลาด < 1 ม. ในโซน) และกลับด้วยนิวตัน */
function utm48(lon, lat) {
  const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), k0 = 0.9996, r = Math.PI / 180, p = lat * r, l = (lon - 105) * r, s = Math.sin(p), c = Math.cos(p), t = Math.tan(p), N = a / Math.sqrt(1 - e2 * s * s), ep = e2 / (1 - e2), T = t * t, C = ep * c * c, A = l * c;
  const M = a * ((1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p) + (15 * e2 * e2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - 35 * e2 ** 3 / 3072 * Math.sin(6 * p));
  return [k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5 / 120) + 5e5, k0 * (M + N * t * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6 / 720))];
}
function inv48(E, N) { let lon = 103, lat = 13.8; for (let i = 0; i < 8; i++) { const [e, n] = utm48(lon, lat), h = 1e-4, [ex, nx] = utm48(lon + h, lat), [ey, ny] = utm48(lon, lat + h), a = (ex - e) / h, b = (ey - e) / h, c = (nx - n) / h, d = (ny - n) / h, D = a * d - b * c, u = E - e, v = N - n; lon += (d * u - b * v) / D; lat += (a * v - c * u) / D } return [lon, lat] }
/* ทางค่าผ่านต่ำสุด 8 ทิศ ในกรอบ w×h จาก s ไป t (ดัชนี) · cost(i) ≥ 1 หรือ Infinity */
function lcp(w, h, cost, s, t) {
  const D = new Float64Array(w * h).fill(Infinity), P = new Int32Array(w * h).fill(-1), B = []; const put = (d, i) => { const k = Math.floor(d * 2); (B[k] = B[k] || []).push(i) };
  D[s] = 0; put(0, s);
  for (let k = 0; k < B.length; k++) { const q = B[k]; if (!q) continue; for (let z = 0; z < q.length; z++) { const i = q[z]; if (Math.floor(D[i] * 2) < k) continue; if (i === t) { const o = []; for (let j = t; j >= 0; j = P[j]) o.unshift(j); return o }
    const x = i % w, y = (i / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X, c = cost(j); if (c === Infinity) continue; const nd = D[i] + c * (dx && dy ? Math.SQRT2 : 1); if (nd < D[j]) { D[j] = nd; P[j] = i; put(nd, j) } } } }
  return null;
}
module.exports = { utm48, inv48, lcp };
if (require.main === module) (async () => {
  const way = new Map(); for (const e of JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).elements) if (e.type === 'way') way.set(e.id, e);
  const end = ([id, k, q]) => { const e = way.get(id); if (!e) throw new Error('ไม่มี way ' + id); let i = k === 'first' ? 0 : e.nodes.length - 1; if (k === 'mid') { let b = 1e9; e.geometry.forEach((p, j) => { const d = km([p.lon, p.lat], q); if (d < b) { b = d; i = j } }) } return { nd: e.nodes[i], p: [e.geometry[i].lon, e.geometry[i].lat], i, e } };
  const sc = (await S.search(GRID, ...DATE))[0], U = [sc.nir, sc.sw]; if (!sc) throw new Error('ไม่พบภาพ');
  const b08 = U[0].replace(/B8A\.tif$/, 'B08.tif'), L8 = await S.lvlW(b08, W10), L11 = await S.lvlW(U[1], 5490), G0 = await S.gridInfo(sc), T = new Map();
  const px = ([lon, lat]) => { const [E, N] = utm48(lon, lat); return [(E - G0.x0) / 10, (G0.y0 - N) / 10] }, get = (u, L, w, c, r) => { const k = u + Math.floor(c / L.tb) + '_' + Math.floor(r / L.tb), t = T.get(k); return t ? t[(r % L.tb) * L.tb + c % L.tb] : 0 };
  const out = [];
  for (const R of WP) {
    const A = end(R.a), B = end(R.b), G = [A.p, ...R.w, B.p], Q = G.map(px), x0 = Math.floor(Math.min(...Q.map(q => q[0]))) - WID - 2, y0 = Math.floor(Math.min(...Q.map(q => q[1]))) - WID - 2, w = Math.ceil(Math.max(...Q.map(q => q[0]))) + WID + 2 - x0, h = Math.ceil(Math.max(...Q.map(q => q[1]))) + WID + 2 - y0;
    const need = new Set(); for (let r = y0; r < y0 + h; r += 64) for (let c = x0; c < x0 + w; c += 64) for (const [C, Y] of [[c, r], [x0 + w - 1, r], [c, y0 + h - 1], [x0 + w - 1, y0 + h - 1]]) { need.add('8|' + Math.floor(C / L8.tb) + '_' + Math.floor(Y / L8.tb)); need.add('1|' + Math.floor(C / 2 / L11.tb) + '_' + Math.floor(Y / 2 / L11.tb)) }
    await Promise.all([...need].map(async k => { const [b, xy] = k.split('|'), [x, y] = xy.split('_').map(Number), u = b === '8' ? 'n' : 's'; if (!T.has(u + xy)) T.set(u + xy, await S.tileW(b === '8' ? b08 : U[1], b === '8' ? W10 : 5490, x, y)) }));
    const M = new Float32Array(w * h), I = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { const n = get('n', L8, 0, x0 + x, y0 + y), q = get('s', L11, 0, (x0 + x) >> 1, (y0 + y) >> 1), v = M[y * w + x] = n + q ? (n - q) / (n + q) : 0; s += v; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s } }
    const seg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]) };
    let path_ = [];
    for (let k = 0; k + 1 < Q.length; k++) { const a = [Q[k][0] - x0, Q[k][1] - y0], b = [Q[k + 1][0] - x0, Q[k + 1][1] - y0], id = q => Math.floor(q[1]) * w + Math.floor(q[0]);
      const cost = j => { const x = j % w, y = (j / w) | 0; if (seg([x, y], a, b) > WID) return Infinity; const r = 12, X0 = Math.max(0, x - r), Y0 = Math.max(0, y - r), X1 = Math.min(w, x + r + 1), Y1 = Math.min(h, y + r + 1), m = (I[Y1 * (w + 1) + X1] - I[Y0 * (w + 1) + X1] - I[Y1 * (w + 1) + X0] + I[Y0 * (w + 1) + X0]) / ((X1 - X0) * (Y1 - Y0)); return 1 + 8 * Math.exp(-Math.max(-0.05, M[j] - m) / 0.04) };
      /* จุดนำคลาดได้ ~50 ม. → ขยับไปพิกเซลชื้นสุดในรัศมี 5 พิกเซล (ยกเว้นปลายที่ต่อ OSM) */
      if (k + 2 < Q.length) { let bi = null, bv = -9; for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const j = id([b[0] + dx, b[1] + dy]); if (M[j] > bv) { bv = M[j]; bi = [b[0] + dx, b[1] + dy] } } b[0] = bi[0]; b[1] = bi[1]; Q[k + 1] = [b[0] + x0, b[1] + y0] }
      const r = lcp(w, h, cost, id(a), id(b)); if (!r) throw new Error('ไม่มีทาง ' + R.n + ' ' + k); path_.push(...(k ? r.slice(1) : r)) }
    /* ตัดส่วนที่เดินย้อนทับตัวเอง */ const at = new Map(), cl = []; for (const j of path_) { if (at.has(j)) { while (cl.length > at.get(j) + 1) at.delete(cl.pop()) } else { at.set(j, cl.length); cl.push(j) } }
    let g = cl.map(j => inv48(G0.x0 + (x0 + j % w + 0.5) * 10, G0.y0 - (y0 + ((j / w) | 0) + 0.5) * 10)); g = g.map((p, i) => i && i + 1 < g.length ? [0, 1].map(d => (g[i - 1][d] + 2 * p[d] + g[i + 1][d]) / 4) : p); g[0] = A.p; g[g.length - 1] = B.p; g = dp(g, 0.00006).map(p => p.map(v => Math.round(v * 1e6) / 1e6));
    out.push({ type: 'way', id: R.id, tags: { waterway: 'river', name: R.n, source: 'sentinel-2' }, nodes: g.map((_, i) => i === 0 ? A.nd : i === g.length - 1 ? B.nd : R.id * 1e5 - i), geometry: g.map(p => ({ lon: p[0], lat: p[1] })) });
    /* เส้น OSM ที่แยกกลางทาง: ตัดปลายเดิมทิ้ง (way ลงคลองตัน) ให้น้ำไหลเข้าเส้นที่ลาก */ if (R.a[1] === 'mid') out.push({ ...A.e, nodes: A.e.nodes.slice(0, A.i + 1), geometry: A.e.geometry.slice(0, A.i + 1) });
    console.log(R.n, lenKm(g).toFixed(1), 'กม.', g.length, 'จุด');
  }
  fs.writeFileSync(path.join(__dirname, 'twriv_trace.json'), JSON.stringify({ src: 'ลากจากภาพ Sentinel-2 L2A (Copernicus) ' + sc.id + ' ต่อกับ © OpenStreetMap contributors', elements: out }));
})().catch(e => { console.error(e); process.exit(1) });
