// สร้างชั้น "แผนที่ภูมิประเทศ L7018" (กรมแผนที่ทหาร) จากไฟล์ .img ของผู้ใช้ → ไฟล์ PMTiles ไฟล์เดียว (ไทล์ WebP) สำหรับอัปโหลดเข้าฐาน D1 ด้วย scripts/upload_topo.js
// ผู้ใช้สั่ง 12 ธ.ค. 69: แบบ B (เฉพาะสมาชิก ส่งผ่าน Worker ที่ตรวจล็อกอิน) · ตัดตามแนวเขตพื้นที่อนุรักษ์ (geo.cons) + พื้นที่เฝ้าระวังพิเศษ (data/watch.json) + กันชน 2 กม. นอกนั้นโปร่งใส
// รันมือ (ไม่อยู่ใน Actions — ต้นฉบับ 21 GB อยู่ในเครื่องผู้ใช้):
//   node scripts/build_topo.js [--src D:\TOPO_L7018] [--out D:\TOPO_L7018\web\topo-l7018.pmtiles] [--buf 2] [--minz 10] [--maxz 15] [--q 0.75] [--only 13]
// ขั้นตอน: หน้ากากระยะจากแนวเขต (กริด ~44 ม. + distance transform) → ระวางที่ต้องใช้ → ไทล์ Web Mercator ที่แตะหน้ากาก → เรนเดอร์ RGBA
//   (ซูมสูงสุด bilinear · ซูมต่ำเฉลี่ยหลายจุดต่อพิกเซล) → เข้ารหัส WebP ด้วย Chrome headless ในเครื่อง (Node ไม่มีตัวเข้ารหัส WebP · ไม่เพิ่ม dependency)
//   → scripts/lib/pmtiles.js รวมเป็นไฟล์เดียว · ไฟล์ผลลัพธ์ไม่เข้า repo (repo สาธารณะ + ลิขสิทธิ์กรมแผนที่ทหาร)
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), { spawn } = require('child_process');
const { hfaInfo, hfaBounds, hfaRead } = require('./lib/hfa');
const { pmWrite, pmHeader } = require('./lib/pmtiles');
const { watchFeatures } = require('./lib/gem15');

const ROOT = path.join(__dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d };
const SRC = arg('src', 'D:/TOPO_L7018'), OUT = arg('out', path.join(SRC, 'web', 'topo-l7018.pmtiles'));
const BUF = +arg('buf', 2) * 1000, MINZ = +arg('minz', 10), MAXZ = +arg('maxz', 15), Q = +arg('q', 0.75), ONLY = arg('only', null);
const FEATHER = 60; /* ขอบโปร่งใสค่อยๆ จาง (ม.) */

/* ---------- หน้ากากระยะจากแนวเขต ---------- */
const DY = 0.0004, LAT0 = 14.1, MLAT = 110600, MLON = 111320 * Math.cos(LAT0 * Math.PI / 180), CELL = DY * MLAT, DX = CELL / MLON;
function ringsOf(geo) { const R = []; for (const f of geo.cons.features) { const g = f.geometry; for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) for (const r of p) R.push(r) } return R }
function buildMask(rings, buf) {
  let W = 1e9, E = -1e9, S = 1e9, N = -1e9; for (const r of rings) for (const [x, y] of r) { W = Math.min(W, x); E = Math.max(E, x); S = Math.min(S, y); N = Math.max(N, y) }
  const pad = (buf + 3 * CELL) / MLAT; W -= pad * MLAT / MLON; E += pad * MLAT / MLON; S -= pad; N += pad;
  const nx = Math.ceil((E - W) / DX), ny = Math.ceil((N - S) / DY), INF = 1e20, f = new Float64Array(nx * ny).fill(INF);
  /* เติมด้านใน (even-odd ทุก ring — รูในรูปหลายเหลี่ยมถูกเว้นตามกติกาเดียวกับ GeoJSON) */
  for (let j = 0; j < ny; j++) {
    const y = N - (j + .5) * DY, xs = [];
    for (const r of rings) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const [xi, yi] = r[i], [xk, yk] = r[k]; if ((yi > y) !== (yk > y)) xs.push(xi + (y - yi) * (xk - xi) / (yk - yi)) }
    xs.sort((a, b) => a - b);
    for (let t = 0; t + 1 < xs.length; t += 2) { const a = Math.max(0, Math.ceil((xs[t] - W) / DX - .5)), b = Math.min(nx - 1, Math.floor((xs[t + 1] - W) / DX - .5)); for (let i = a; i <= b; i++) f[j * nx + i] = 0 }
  }
  /* distance transform แบบยุคลิด (Felzenszwalb) — แถวแล้วคอลัมน์ หน่วยช่อง → เมตร */
  const dt1 = (get, set, n) => {
    const v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n); for (let q = 0; q < n; q++) g[q] = get(q);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) { let s; do { const p = v[k]; s = ((g[q] + q * q) - (g[p] + p * p)) / (2 * q - 2 * p); if (s <= z[k]) k--; else break } while (k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const p = v[k]; set(q, (q - p) * (q - p) + g[p]) }
  };
  for (let j = 0; j < ny; j++) dt1(i => f[j * nx + i], (i, v) => { f[j * nx + i] = v }, nx);
  for (let i = 0; i < nx; i++) dt1(j => f[j * nx + i], (j, v) => { f[j * nx + i] = v }, ny);
  const d = new Float32Array(nx * ny); for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(f[i]) * CELL;
  /* ตารางผลรวมสะสม (ช่องที่อยู่ในระยะ) ไว้ถามว่ากรอบใดแตะหน้ากากไหม */
  const sat = new Uint32Array((nx + 1) * (ny + 1));
  for (let j = 0; j < ny; j++) { let row = 0; for (let i = 0; i < nx; i++) { row += d[j * nx + i] <= buf + FEATHER ? 1 : 0; sat[(j + 1) * (nx + 1) + i + 1] = sat[j * (nx + 1) + i + 1] + row } }
  return { W, N, S, E, nx, ny, d, sat, buf };
}
/* ความทึบ 0–1 ที่ lon/lat (bilinear ของระยะ) */
function maskA(M, lon, lat) {
  const fx = (lon - M.W) / DX - .5, fy = (M.N - lat) / DY - .5, i = Math.floor(fx), j = Math.floor(fy);
  if (i < 0 || j < 0 || i + 1 >= M.nx || j + 1 >= M.ny) return 0;
  const tx = fx - i, ty = fy - j, o = j * M.nx + i, d = (M.d[o] * (1 - tx) + M.d[o + 1] * tx) * (1 - ty) + (M.d[o + M.nx] * (1 - tx) + M.d[o + M.nx + 1] * tx) * ty;
  return d <= M.buf ? 1 : d >= M.buf + FEATHER ? 0 : 1 - (d - M.buf) / FEATHER;
}
function maskHits(M, W, S, E, N) {
  const i0 = Math.max(0, Math.floor((W - M.W) / DX)), i1 = Math.min(M.nx, Math.ceil((E - M.W) / DX)), j0 = Math.max(0, Math.floor((M.N - N) / DY)), j1 = Math.min(M.ny, Math.ceil((M.N - S) / DY));
  if (i0 >= i1 || j0 >= j1) return false; const w = M.nx + 1;
  return M.sat[j1 * w + i1] - M.sat[j0 * w + i1] - M.sat[j1 * w + i0] + M.sat[j0 * w + i0] > 0;
}

/* ---------- ระวาง ---------- */
function listSheets(src) {
  const out = [];
  for (const d of fs.readdirSync(src)) { const p = path.join(src, d); if (!fs.statSync(p).isDirectory()) continue;
    for (const f of fs.readdirSync(p)) if (/^\d{5}\.img$/i.test(f)) { const file = path.join(p, f), I = hfaInfo(file), B = hfaBounds(I);
      if (!/WGS 84/.test(I.datum || '') || !/Geographic/.test(I.mapInfo.pro)) { console.warn('ข้าม (ไม่ใช่ WGS 84 ภูมิศาสตร์):', file); continue }
      out.push({ code: f.slice(0, 5), file, I, ...B }) } }
  return out;
}
const SH = new Map(); let shOrder = [];
function sheetPix(s) {
  if (SH.has(s.code)) { shOrder = shOrder.filter(c => c !== s.code); shOrder.push(s.code); return SH.get(s.code) }
  const b = hfaRead(s.file, s.I); SH.set(s.code, b); shOrder.push(s.code);
  while (shOrder.length > 8) SH.delete(shOrder.shift());
  return b;
}

/* ---------- ไทล์ ---------- */
const lonOf = (x, z) => x / 2 ** z * 360 - 180, latOf = (y, z) => { const n = Math.PI - 2 * Math.PI * y / 2 ** z; return 180 / Math.PI * Math.atan(Math.sinh(n)) };
const tx = (lo, z) => Math.floor((lo + 180) / 360 * 2 ** z), ty = (la, z) => { const r = la * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z) };
function tileList(M, sheets) {
  const L = [];
  for (let z = MINZ; z <= MAXZ; z++) {
    if (ONLY != null && z !== +ONLY) continue;
    for (let x = tx(M.W, z); x <= tx(M.E, z); x++) for (let y = ty(M.N, z); y <= ty(M.S, z); y++) {
      const W = lonOf(x, z), E = lonOf(x + 1, z), N = latOf(y, z), S = latOf(y + 1, z);
      if (!maskHits(M, W, S, E, N)) continue;
      if (!sheets.some(s => s.W < E && s.E > W && s.S < N && s.N > S)) continue;
      L.push({ z, x, y });
    }
  }
  return L;
}
function renderTile(t, M, sheets) {
  const { z, x, y } = t, out = Buffer.alloc(256 * 256 * 4), mpp = 156543.03 * Math.cos(LAT0 * Math.PI / 180) / 2 ** z;
  const W = lonOf(x, z), E = lonOf(x + 1, z), N = latOf(y, z), S = latOf(y + 1, z);
  const loc = sheets.filter(s => s.W < E && s.E > W && s.S < N && s.N > S);
  const srcM = loc.length ? loc[0].I.mapInfo.px * MLON : 5.5, n = Math.max(1, Math.min(6, Math.round(mpp / srcM)));
  const lats = new Float64Array(256 * n); for (let j = 0; j < 256 * n; j++) lats[j] = latOf(y + (j + .5) / (256 * n), z);
  const P = loc.map(s => ({ s, px: sheetPix(s), m: s.I.mapInfo, w: s.I.layers[0].w, h: s.I.layers[0].h }));
  let any = false;
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const lonC = W + (i + .5) / 256 * (E - W), latC = lats[j * n + (n >> 1)], a = maskA(M, lonC, latC);
    if (a <= 0) continue;
    let r = 0, g = 0, b = 0, c = 0;
    for (let sj = 0; sj < n; sj++) for (let si = 0; si < n; si++) {
      const lon = W + (i + (si + .5) / n) / 256 * (E - W), lat = lats[j * n + sj];
      const p = P.find(q => lon >= q.s.W && lon < q.s.E && lat > q.s.S && lat <= q.s.N); if (!p) continue;
      const fx = (lon - p.m.ulx) / p.m.px, fy = (p.m.uly - lat) / p.m.py;
      if (n === 1) { /* bilinear */
        const i0 = Math.max(0, Math.min(p.w - 2, Math.floor(fx))), j0 = Math.max(0, Math.min(p.h - 2, Math.floor(fy))), ax = Math.min(1, Math.max(0, fx - i0)), ay = Math.min(1, Math.max(0, fy - j0)), o = j0 * p.w + i0;
        const bl = A => (A[o] * (1 - ax) + A[o + 1] * ax) * (1 - ay) + (A[o + p.w] * (1 - ax) + A[o + p.w + 1] * ax) * ay;
        r += bl(p.px[0]); g += bl(p.px[1]); b += bl(p.px[2]);
      } else { const o = Math.max(0, Math.min(p.h - 1, Math.round(fy))) * p.w + Math.max(0, Math.min(p.w - 1, Math.round(fx))); r += p.px[0][o]; g += p.px[1][o]; b += p.px[2][o] }
      c++;
    }
    if (!c) continue;
    const k = (j * 256 + i) * 4; out[k] = Math.round(r / c); out[k + 1] = Math.round(g / c); out[k + 2] = Math.round(b / c); out[k + 3] = Math.round(255 * a * c / (n * n)); any = true;
  }
  return any ? out : null;
}

/* ---------- เข้ารหัส WebP ด้วย Chrome headless ---------- */
function chromePath() {
  const C = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'];
  for (const c of C) if (c && fs.existsSync(c)) return c;
  throw new Error('ไม่พบ Chrome/Edge (ตั้งตัวแปร CHROME)');
}
const PAGE = `<!doctype html><meta charset="utf-8"><script>
(async()=>{const go=async()=>{for(;;){const r=await fetch('/n');if(r.status===204)return;const b=new Uint8Array(await r.arrayBuffer()),id=new DataView(b.buffer).getUint32(0,true);
const c=new OffscreenCanvas(256,256),x=c.getContext('2d');x.putImageData(new ImageData(new Uint8ClampedArray(b.buffer,4,256*256*4),256,256),0,0);
const o=await c.convertToBlob({type:'image/webp',quality:Q});if(o.type!=='image/webp')throw new Error('no webp');await fetch('/p?i='+id,{method:'POST',body:o})}};
try{await Promise.all([go(),go(),go(),go()]);await fetch('/done',{method:'POST'})}catch(e){await fetch('/err',{method:'POST',body:String(e)})}})()</script>`;
function encodeAll(tiles, render) {
  return new Promise((ok, no) => {
    let next = 0, done = 0, t0 = Date.now(), chrome; const res = new Array(tiles.length);
    const srv = http.createServer((q, r) => {
      if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end(PAGE.replace('quality:Q', 'quality:' + Q)) }
      if (q.url === '/n') {
        while (next < tiles.length) { const i = next++, px = render(tiles[i]); if (!px) { res[i] = null; done++; continue } const h = Buffer.alloc(4); h.writeUInt32LE(i); return r.end(Buffer.concat([h, px])) }
        r.statusCode = 204; return r.end();
      }
      const b = []; q.on('data', d => b.push(d)); q.on('end', () => {
        r.end('ok');
        if (q.url.startsWith('/p?i=')) { res[+q.url.slice(5)] = Buffer.concat(b); if (++done % 500 === 0) console.log(`  ${done}/${tiles.length} ไทล์ (${Math.round((Date.now() - t0) / 1000)} วิ)`) }
        else if (q.url === '/done') { chrome.kill(); srv.close(); ok(res) }
        else if (q.url === '/err') { chrome.kill(); srv.close(); no(new Error('Chrome: ' + Buffer.concat(b))) }
      });
    }).listen(0, '127.0.0.1', () => {
      const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'topo-chrome-'));
      chrome = spawn(chromePath(), ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + prof, `http://127.0.0.1:${srv.address().port}/`], { stdio: 'ignore' });
      chrome.on('exit', c => { if (next < tiles.length) no(new Error('Chrome ปิดก่อนเสร็จ (' + c + ')')) });
    });
  });
}

async function main() {
  const geo = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'geo.json'), 'utf8'));
  /* แนวเขตพื้นที่อนุรักษ์ + พื้นที่เฝ้าระวังพิเศษ (data/watch.json สำเนา wdata เช่น จปร. — ผู้ใช้ขอเพิ่ม 12 ธ.ค. 69) */
  const WF = watchFeatures(ROOT);
  console.log('หน้ากากแนวเขต + พื้นที่เฝ้าระวังพิเศษ', WF.length, '(' + WF.map(f => f.name).join(', ') + ') + กันชน', BUF / 1000, 'กม.');
  const M = buildMask(ringsOf(geo).concat(WF.flatMap(f => f.rings)), BUF);
  const all = listSheets(SRC);
  const sheets = all.filter(s => maskHits(M, s.W, s.S, s.E, s.N));
  console.log('ระวางในโฟลเดอร์', all.length, '· ใช้', sheets.length, ':', sheets.map(s => s.code).sort().join(' '));
  const tiles = tileList(M, sheets).sort((a, b) => a.z - b.z || a.x - b.x || a.y - b.y);
  console.log('ไทล์ที่แตะหน้ากาก', tiles.length, 'ซูม', MINZ + '–' + MAXZ);
  const enc = await encodeAll(tiles, t => renderTile(t, M, sheets));
  const T = tiles.map((t, i) => ({ ...t, data: enc[i] })).filter(t => t.data);
  const b = [M.W, M.S, M.E, M.N].map(v => Math.round(v * 1e5) / 1e5);
  const buf = pmWrite(T, { name: 'แผนที่ภูมิประเทศ L7018', attribution: '© กรมแผนที่ทหาร', format: 'webp', buffer_km: BUF / 1000, watch: WF.map(f => f.name), sheets: sheets.map(s => s.code).sort(), built: new Date().toISOString() },
    { type: 4, bounds: [b[0], b[1], b[2], b[3]], center: [101.75, 14.2, 11] });
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, buf);
  const H = pmHeader(buf), byZ = {}; for (const t of T) byZ[t.z] = (byZ[t.z] || 0) + 1;
  console.log('เขียน', OUT, (buf.length / 1048576).toFixed(1), 'MB ·', T.length, 'ไทล์', JSON.stringify(byZ), '· bounds', H.bounds.join(','));
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1) });
module.exports = { buildMask, maskA, maskHits, ringsOf, tileList };
