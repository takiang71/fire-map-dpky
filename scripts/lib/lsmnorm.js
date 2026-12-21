// ค่าปกติ (สถิติย้อนหลังช่วงวันเดียวกัน) ของอุณหภูมิผิวดิน LST และดัชนีน้ำในดิน SWI รายพื้นที่อนุรักษ์ — ผู้ใช้สั่ง 21 ธ.ค. 69
// ใช้กับ scripts/build_lst_norm.js (NASA GIBS, รันบนเครื่อง) และ scripts/build_swi_norm.js (Copernicus, รันบน Actions)
// คิดแบบเดียวกับตาราง 7 วันในหน้าเว็บ (lz-lm lmMask/lmStat): พิกเซลของไทล์ระดับชุด (LST z7 · SWI z6) ที่จุดกลางอยู่ในแนวเขต
// พิกเซลที่ทับกันเป็นของพื้นที่แรกตามลำดับ K (ตรงกับลำดับ FWA ในหน้าเว็บ) · 'all' = ทุกพื้นที่ · 'allx' = ไม่รวม ขสป.ดงใหญ่
const fs = require('fs'), path = require('path');

const K = { ky: 'เขาใหญ่', tl: 'ทับลาน', ps: 'ปางสีดา', tp: 'ตาพระยา', dy: 'ดงใหญ่', ks: 'โคกสูง', kc: 'เขาฉกรรจ์' };
const KEYS = ['all', 'allx', ...Object.keys(K)];

function loadCons(root) {
  const h = fs.readFileSync(path.join(root || path.join(__dirname, '..', '..'), 'index.html'), 'utf8'), a = h.indexOf('id="geo">') + 9;
  return JSON.parse(h.slice(a, h.indexOf('</script>', a))).cons.features;
}
const rings = g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat();
/* จุดอยู่ในรูป (คู่-คี่ ข้ามทุกวงของทุกรูปย่อย เหมือน fill('evenodd') ของหน้าเว็บ) */
function inside(R, lo, la) {
  let c = false;
  for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > la) !== (yj > la) && lo < (xj - xi) * (la - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const lon = (X, n) => X / n * 360 - 180, lat = (Y, n) => Math.atan(Math.sinh(Math.PI * (1 - 2 * Y / n))) * 180 / Math.PI;
/* พิกเซลของแต่ละพื้นที่ที่ระดับ z: {key: [[X,Y] พิกเซลรวมทั้งโลก]} + กรอบไทล์ {tx0,tx1,ty0,ty1} */
function areaPixels(feats, z) {
  const F = Object.entries(K).map(([k, n]) => { const f = feats.find(f => f.properties.name.includes(n)); if (!f) throw new Error('ไม่พบแนวเขต ' + n); return [k, rings(f.geometry)] });
  const n = 256 * 2 ** z, X = lo => (lo + 180) / 360 * n, Y = la => (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n;
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (const [, R] of F) for (const r of R) for (const [lo, la] of r) { a = Math.min(a, lo); b = Math.max(b, lo); c = Math.min(c, la); d = Math.max(d, la) }
  const P = Object.fromEntries(Object.keys(K).map(k => [k, []])), x0 = Math.floor(X(a)), x1 = Math.floor(X(b)), y0 = Math.floor(Y(d)), y1 = Math.floor(Y(c));
  for (let y = y0; y <= y1; y++) { const la = lat(y + .5, n); for (let x = x0; x <= x1; x++) { const lo = lon(x + .5, n); for (const [k, R] of F) if (inside(R, lo, la)) { P[k].push([x, y]); break } } }
  return { P, tx0: x0 >> 8, tx1: x1 >> 8, ty0: y0 >> 8, ty1: y1 >> 8 };
}
/* ค่าของวัน: val(X,Y) → ตัวเลขหรือ NaN · คืน {key: [ผลรวม, จำนวนที่มีค่า, จำนวนทั้งหมด]} รวม all/allx */
function dayStat(P, val) {
  const o = {}, all = [0, 0, 0], allx = [0, 0, 0];
  for (const k in P) {
    const s = [0, 0, P[k].length];
    for (const [x, y] of P[k]) { const v = val(x, y); if (v === v) { s[0] += v; s[1]++ } }
    o[k] = s; for (let i = 0; i < 3; i++) { all[i] += s[i]; if (k !== 'dy') allx[i] += s[i] }
  }
  o.all = all; o.allx = allx; return o;
}
/* ค่าเฉลี่ยรายวันแบบกระชับ: {key: [ค่าเฉลี่ย (ทศนิยม 2), สัดส่วนที่มีค่า (ทศนิยม 2)] หรือ null} */
const compact = S => Object.fromEntries(KEYS.map(k => { const [s, n, t] = S[k]; return [k, n ? [Math.round(s / n * 100) / 100, Math.round(n / t * 100) / 100] : null] }));

/* ลำดับวันในปี (ปีอธิกสุรทิน 2024 เป็นแม่แบบ 0–365) */
const doy = d => Math.round((Date.UTC(2024, +d.slice(5, 7) - 1, +d.slice(8, 10)) - Date.UTC(2024, 0, 1)) / 864e5);
/* ค่าปกติ: series {'YYYY-MM-DD': {key: [mean, cov]}} → {key: [[p10,p50,p90,n] | 0 ×366]}
   หน้าต่าง ±half วันรอบวันเดียวกันทุกปี (วนข้ามปี) · ใช้วันที่ cov ≥ minCov · ต้องมี ≥ minN ค่า ไม่งั้น 0 */
function norms(series, { half = 7, minCov = .5, minN = 20, dp = 1 } = {}) {
  const B = Object.fromEntries(KEYS.map(k => [k, Array.from({ length: 366 }, () => [])]));
  for (const d in series) { const i = doy(d), s = series[d]; for (const k of KEYS) { const v = s[k]; if (v && v[1] >= minCov) B[k][i].push(v[0]) } }
  const r = x => Math.round(x * 10 ** dp) / 10 ** dp, q = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
  return Object.fromEntries(KEYS.map(k => [k, B[k].map((_, i) => {
    const a = []; for (let j = -half; j <= half; j++) a.push(...B[k][(i + j + 366) % 366]);
    if (a.length < minN) return 0; a.sort((x, y) => x - y); return [r(q(a, .1)), r(q(a, .5)), r(q(a, .9)), a.length];
  })]));
}

/* สีไทล์ GIBS → ค่า: ตารางสี [[r,g,b,ค่ากลางช่อง]] (เหมือน lmCM ในหน้าเว็บ) */
function parseColormap(x) {
  const a = [...x.matchAll(/rgb="(\d+),(\d+),(\d+)" transparent="false"[^>]*?value="[\[(]([-\d.]+),([-\d.+INF]+)[\])]"/g)].map(m => { const lo = +m[4], hi = m[5].includes('INF') ? lo : +m[5]; return [+m[1], +m[2], +m[3], (lo + hi) / 2] });
  if (a.length < 50) throw new Error('ตารางสีไม่ครบ'); return a;
}
function nearest(CM, r, g, b) { let bd = 1e9, v = NaN; for (const e of CM) { const d = (e[0] - r) ** 2 + (e[1] - g) ** 2 + (e[2] - b) ** 2; if (d < bd) { bd = d; v = e[3] } } return v }

/* SWI ที่พิกัด (แทรกเชิงเส้นสองทางระหว่างกลางช่อง ข้ามช่องว่าง — เหมือน lmwAt ในหน้าเว็บ) · G {x0,y0,d,nx,ny} · a Uint8 ค่า×2 (>200 ไม่มีค่า) */
function swiAt(G, a, lo, la) {
  const u = (lo - G.x0) / G.d - .5, v = (G.y0 - la) / G.d - .5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j; let sw = 0, sv = 0;
  for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) {
    const x = i + p, y = j + q; if (x < 0 || y < 0 || x >= G.nx || y >= G.ny) continue;
    const b = a[y * G.nx + x], w = (p ? fu : 1 - fu) * (q ? fv : 1 - fv); if (b > 200 || !(w > 0)) continue; sw += w; sv += b / 2 * w;
  }
  return sw < .25 ? NaN : sv / sw;
}

module.exports = { K, KEYS, loadCons, inside, areaPixels, dayStat, compact, doy, norms, parseColormap, nearest, swiAt, lon, lat };
