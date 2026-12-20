// เทียบความสูงบนเว็บ (data/dem15 = GEM-15 DTM, data/chm15 = เรือนยอด) กับ Lidar ICESat-2 ATL08 ที่โหลดด้วย icesat2_get.js — รันมือ ใช้ภายใน ไม่ขึ้นเว็บ
//   ครั้งแรก: npm i h5wasm@0.11.1 --ignore-scripts --prefix D:/cache/icesat2/lib   (ตัวอ่าน HDF5 ไม่ใส่ใน repo)
//   node scripts/icesat2_cmp.js [--dir D:/cache/icesat2] [--extract]   --extract = อ่าน .h5 และสุ่มค่าใหม่ (ปกติใช้ points.json ที่ทำไว้)
// ความสูง ATL08 = ทรงรี WGS84 → ลบจีออยด์ EGM96 (กริด 15' ของ NGA จาก cdn.proj.org) ให้ตรงกับ GEM-15/Terrarium
// ค่าต่าง d = เว็บ − Lidar (บวก = เว็บสูงกว่า)
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { pathToFileURL } = require('url');
const { lon2x, lat2y, consFeatures, watchFeatures, maskFn, pool } = require('./lib/gem15');
const { parseHeader } = require('./lib/cog'), { readPNG } = require('./lib/png'), { llToUTM } = require('./lib/tiff');
const ROOT = path.join(__dirname, '..'), BAD = 1e5, RAD = Math.PI / 180;

// ---------- จีออยด์: TIFF ไทล์ float32 deflate predictor 3 ของ PROJ (จุดกริดอยู่ที่มุมพิกเซล = PixelIsPoint) ----------
function unpred3(d, w, h) {
  const st = w * 4, o = new Float32Array(w * h), b = Buffer.alloc(4);
  for (let y = 0; y < h; y++) {
    const r = d.subarray(y * st, y * st + st);
    for (let i = 1; i < st; i++) r[i] = (r[i] + r[i - 1]) & 255;
    for (let x = 0; x < w; x++) { for (let k = 0; k < 4; k++) b[k] = r[x + w * k]; o[y * w + x] = b.readFloatBE(0) }
  }
  return o;
}
async function openGeoid(get) {
  const H = parseHeader(await get(0, 262144)), v = async t => H.inl(H.T[t]) ? H.val(H.T[t]) : H.val(H.T[t], await get(H.T[t].at, H.bytes(H.T[t])), H.T[t].at);
  const w = (await v(256))[0], tw = (await v(322))[0], th = (await v(323))[0], sc = await v(33550), tie = await v(33922), off = await v(324), cnt = await v(325), ntx = Math.ceil(w / tw), C = {};
  const px = async (x, y) => { const i = Math.floor(y / th) * ntx + Math.floor(x / tw), t = C[i] || (C[i] = unpred3(zlib.inflateSync(await get(off[i], cnt[i])), tw, th)); return t[(y % th) * tw + x % tw] };
  return async (lon, lat) => {
    const fx = (lon - tie[3]) / sc[0], fy = (tie[4] - lat) / sc[1], x = Math.floor(fx), y = Math.floor(fy), a = fx - x, b = fy - y;
    return (await px(x, y)) * (1 - a) * (1 - b) + (await px(x + 1, y)) * a * (1 - b) + (await px(x, y + 1)) * (1 - a) * b + (await px(x + 1, y + 1)) * a * b;
  };
}

// ---------- ไทล์ซูม 13 สุ่มแบบ bilinear (พิกเซลที่ไม่มีค่าถูกข้าม) ----------
function sampler(load) {
  const C = new Map(), tile = (x, y) => { const k = x + ',' + y; if (!C.has(k)) C.set(k, load(x, y)); return C.get(k) };
  return (lon, lat) => {
    const fx = lon2x(lon, 13) * 256 - .5, fy = lat2y(lat, 13) * 256 - .5, x = Math.floor(fx), y = Math.floor(fy), a = fx - x, b = fy - y; let s = 0, w = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const X = x + i, Y = y + j, t = tile(X >> 8, Y >> 8); if (!t) continue;
      const v = t[(Y & 255) * 256 + (X & 255)], k = (i ? a : 1 - a) * (j ? b : 1 - b); if (Number.isFinite(v)) { s += v * k; w += k }
    }
    return w > .5 ? s / w : NaN;
  };
}
const terr = b => { const d = readPNG(b).rgba, e = new Float32Array(65536); for (let i = 0; i < 65536; i++) e[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; return e };
const gray = b => { const d = readPNG(b).rgba, e = new Float32Array(65536); for (let i = 0; i < 65536; i++) e[i] = d[i * 4] === 255 ? NaN : d[i * 4]; return e };
const file = (dir, dec) => (x, y) => { let b; try { b = fs.readFileSync(path.join(dir, '13', String(x), y + '.png')) } catch (e) { return null } return dec(b) };

function ftype() {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ftype/ftype.json'), 'utf8')), R = j.r.map(r => { const o = new Uint8Array(j.w); let x = 0; for (let i = 0; i < r.length; i += 2) { o.fill(r[i + 1], x, x + r[i]); x += r[i] } return o });
  return (lon, lat) => { const [E, N] = llToUTM(lon, lat, j.z), x = Math.floor((E - j.x0) / j.px), y = Math.floor((j.y0 - N) / j.px); return x < 0 || y < 0 || x >= j.w || y >= j.h ? '' : j.cn[R[y][x] & 15] || '' };
}

// ---------- อ่าน .h5: เก็บเฉพาะช่วงในแนวเขต ----------
const COL = ['f', 'b', 'lon', 'lat', 'dx', 'dy', 'area', 'strong', 'night', 'cloud', 'water', 'te', 'med', 'teu', 'nte', 'teq', 'ref', 'hc', 'hm', 'hcu', 'nca', 'caq', 'yr'];
async function extract({ dir, files, lib }) {
  const h5 = await import(pathToFileURL(path.join(lib, 'node_modules/h5wasm/dist/node/hdf5_hl.js'))); await h5.ready;
  const F = consFeatures(ROOT).concat(watchFeatures(ROOT)), mk = maskFn(F), M = new Map(), out = [];
  const area = (lon, lat) => { const X = lon2x(lon, 13) * 256, Y = lat2y(lat, 13) * 256, x = Math.floor(X), y = Math.floor(Y), k = (x >> 8) + ',' + (y >> 8); if (!M.has(k)) M.set(k, mk(x >> 8, y >> 8)); return M.get(k)[(y & 255) * 256 + (x & 255)] };
  for (const [fi, f] of files) {
    const h = new h5.File(path.join(dir, 'atl08', f), 'r'), so = h.get('orbit_info/sc_orient').value[0];
    for (let b = 0; b < 6; b++) {
      const g = 'gt' + (1 + (b >> 1)) + (b & 1 ? 'r' : 'l') + '/land_segments/', v = q => { const d = h.get(g + q); return d ? d.value : null }, la = v('latitude'); if (!la) continue;
      const lo = v('longitude'), V = ['night_flag', 'cloud_flag_atm', 'segment_watermask', 'terrain/h_te_best_fit', 'terrain/h_te_median', 'terrain/h_te_uncertainty', 'terrain/n_te_photons', 'terrain/te_quality_score', 'h_dif_ref', 'canopy/h_canopy', 'canopy/h_mean_canopy', 'canopy/h_canopy_uncertainty', 'canopy/n_ca_photons', 'canopy/can_quality_score'].map(v);
      for (let i = 0; i < la.length; i++) {
        const a = area(lo[i], la[i]); if (a < 0) continue;
        /* ทิศแนวโคจร (หน่วยเมตร) จากช่วงข้างเคียงที่ห่างไม่เกิน ~1 กม. */
        let p = i > 0 && Math.abs(la[i - 1] - la[i]) < .01 ? i - 1 : i, q = i + 1 < la.length && Math.abs(la[i + 1] - la[i]) < .01 ? i + 1 : i, ex = (lo[q] - lo[p]) * Math.cos(la[i] * RAD), ey = la[q] - la[p], n = Math.hypot(ex, ey);
        if (!n) { ex = 0; ey = 1; n = 1 }
        /* ยาน backward (0) ลำแรงคือซ้าย · forward (1) ลำแรงคือขวา · 2 = กำลังหมุน */
        out.push([fi, b, lo[i], la[i], ex / n, ey / n, a, so === (b & 1) ? 1 : 0, ...V.map(x => x && Math.abs(x[i]) < BAD ? x[i] : null), +f.slice(6, 10)]);
      }
    }
    h.close();
  }
  return out;
}

async function points(dir) {
  const files = fs.readdirSync(path.join(dir, 'atl08')).filter(f => f.endsWith('.h5')).sort().map((f, i) => [i, f]), n = 6;
  const P = (await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => new Worker(__filename, { workerData: { dir, lib: path.join(dir, 'lib'), files: files.filter(x => x[0] % n === k) } }).on('message', ok).on('error', no))))).flat();
  const C = Object.fromEntries(COL.map((c, i) => [c, i]));
  /* ไทล์ AWS Terrarium (ชุดเดิมก่อนใช้ GEM-15) แคชในเครื่อง */
  const need = new Set(); for (const p of P) { const X = lon2x(p[C.lon], 13) * 256, Y = lat2y(p[C.lat], 13) * 256; for (const a of [-1, 1]) for (const b of [-1, 1]) need.add(((X + a) >> 8) + ',' + ((Y + b) >> 8)) }
  const aw = path.join(dir, 'aws');
  await pool([...need], 12, async k => {
    const [x, y] = k.split(','), f = path.join(aw, '13', x, y + '.png'); if (fs.existsSync(f)) return;
    for (let i = 0; ; i++) try { const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/${x}/${y}.png`, { signal: AbortSignal.timeout(30e3) }); if (!r.ok) throw Error('AWS ' + r.status); const b = Buffer.from(await r.arrayBuffer()); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); return } catch (e) { if (i > 2) throw e }
  });
  const gf = fs.readFileSync(path.join(dir, 'egm96_15.tif')), geo = await openGeoid(async (a, n) => gf.subarray(a, a + n));
  const dem = sampler(file(path.join(ROOT, 'data/dem15'), terr)), aws = sampler(file(aw, terr)), chm = sampler(file(path.join(ROOT, 'data/chm15'), gray)), ft = ftype();
  const names = consFeatures(ROOT).concat(watchFeatures(ROOT)).map(f => f.name), rows = [];
  for (const p of P) {
    const o = Object.fromEntries(COL.map((c, i) => [c, p[i]])), kx = 1 / (111320 * Math.cos(o.lat * RAD)), ky = 1 / 110574, off = (fn, e, n) => fn(o.lon + e * kx, o.lat + n * ky);
    o.N = await geo(o.lon, o.lat); o.g = dem(o.lon, o.lat); o.a = aws(o.lon, o.lat);
    /* เฉลี่ยตามแนว 100 ม. ของช่วง (7 จุด) */
    const L = fn => { let s = 0, n = 0; for (let k = -3; k <= 3; k++) { const v = off(fn, o.dx * 15 * k, o.dy * 15 * k); if (Number.isFinite(v)) { s += v; n++ } } return n >= 5 ? s / n : null };
    o.gl = L(dem); o.c = L(chm);
    let mx = null; for (let k = -3; k <= 3; k++) { const v = off(chm, o.dx * 15 * k, o.dy * 15 * k); if (Number.isFinite(v)) mx = Math.max(mx ?? 0, v) } o.cx = mx;
    o.sl = Math.atan(Math.hypot(off(dem, 45, 0) - off(dem, -45, 0), off(dem, 0, 45) - off(dem, 0, -45)) / 90) / RAD;
    o.ft = ft(o.lon, o.lat); o.area = names[o.area]; rows.push(o);
  }
  return rows;
}

// ---------- สถิติ ----------
const qt = (s, p) => { const i = (s.length - 1) * p, a = Math.floor(i); return s[a] + (s[Math.min(a + 1, s.length - 1)] - s[a]) * (i - a) };
function stat(d) {
  const s = Float64Array.from(d).sort(); if (!s.length) return { n: 0 };
  const m = qt(s, .5), ab = s.map(v => Math.abs(v - m)).sort(), a2 = s.map(Math.abs).sort();
  return { n: s.length, med: m, nmad: 1.4826 * qt(ab, .5), rmse: Math.sqrt(s.reduce((t, v) => t + v * v, 0) / s.length), p90: qt(a2, .9) };
}
function corr(X, Y) { const n = X.length, a = X.reduce((s, v) => s + v, 0) / n, b = Y.reduce((s, v) => s + v, 0) / n; let p = 0, q = 0, r = 0; for (let i = 0; i < n; i++) { p += (X[i] - a) * (Y[i] - b); q += (X[i] - a) ** 2; r += (Y[i] - b) ** 2 } return p / Math.sqrt(q * r) }
// ช่วงเชื่อมั่น 95% ของมัธยฐาน: สุ่มซ้ำทีละ "รอบดาวเทียม" (จุดในแนวเดียวกันไม่เป็นอิสระต่อกัน)
function ci(R, fn, n = 200) {
  const G = new Map(); for (const r of R) (G.get(r.f) || G.set(r.f, []).get(r.f)).push(fn(r)); const K = [...G.values()], out = []; let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < n; i++) { const a = []; for (let k = 0; k < K.length; k++) for (const v of K[Math.floor(rnd() * K.length)]) a.push(v); out.push(qt(Float64Array.from(a).sort(), .5)) }
  out.sort((a, b) => a - b); return [qt(out, .025), qt(out, .975)];
}
const f1 = v => v == null || !Number.isFinite(v) ? '-' : v.toFixed(1), line = (n, s) => `${n.padEnd(44)} n=${String(s.n).padStart(6)} กลาง ${f1(s.med).padStart(6)} · กระจาย ${f1(s.nmad).padStart(5)} · RMSE ${f1(s.rmse).padStart(5)} · 90% ≤ ${f1(s.p90)}`;
const ground = r => r.te - r.N;
// เกณฑ์กรองหลัก: ลำแรง กลางคืน เมฆ ≤1 ชั้น ไม่ใช่น้ำ โฟตอนพื้นดิน ≥20 และไม่หลุดจาก DEM อ้างอิงของ NASA เกิน 50 ม.
// (ตั้งไว้ 50 ตอนแรก แต่ป่าดิบ/เบญจพรรณเหลือ 508 ช่วง จึงลดเป็น 20 หลังเห็นผล — ข้อสรุปเหมือนกันที่ 10/20/50 · ปรับได้ด้วย --nte)
let NTE = 20;
const good = r => r.strong && r.night && r.cloud <= 1 && !r.water && r.te != null && r.nte >= NTE && r.ref != null && Math.abs(r.ref) <= 50 && Number.isFinite(r.g) && Number.isFinite(r.a);
// เรือนยอด: รวมช่วงที่ไม่มีเรือนยอดด้วย (ตัดออก = เอียงไปทางป่า) · cov = สัดส่วนโฟตอนเรือนยอด · Hm = ความสูงเฉลี่ยรวมช่องว่าง (ใกล้ความหมายของ chm15 ที่สุด แต่ไม่ใช่นิยามเดียวกัน)
const goodC = r => good(r) && r.c != null && (r.hc == null || r.hc <= 60);
const lidC = r => { const cov = (r.nca || 0) / ((r.nca || 0) + r.nte); return { cov, H: r.hc || 0, Hm: (r.hm || 0) * cov } };
const isOpen = r => { const l = lidC(r); return l.H < 5 || l.cov < .1 };

module.exports = { unpred3, openGeoid, sampler, stat, ci, corr, good, goodC, lidC, isOpen, ground, COL };

if (!isMainThread && workerData && workerData.files) extract(workerData).then(r => parentPort.postMessage(r));
else if (require.main === module) (async () => {
  const A = process.argv.slice(2), i = A.indexOf('--dir'), dir = i >= 0 ? A[i + 1] : 'D:/cache/icesat2', pf = path.join(dir, 'points.json');
  let R; if (!A.includes('--extract') && fs.existsSync(pf)) R = JSON.parse(fs.readFileSync(pf, 'utf8')); else { R = await points(dir); fs.writeFileSync(pf, JSON.stringify(R)) }
  if (A.includes('--nte')) NTE = +A[A.indexOf('--nte') + 1];
  const G = R.filter(good), by = (L, key, fn) => { const m = new Map(); for (const r of L) { const k = key(r); (m.get(k) || m.set(k, []).get(k)).push(r) } for (const [k, v] of [...m].sort((a, b) => a[0] < b[0] ? -1 : 1)) if (v.length >= 100) console.log(line('  ' + (k || 'ไม่ใช่ป่า'), stat(v.map(fn)))) };
  const dg = r => r.g - ground(r), da = r => r.a - ground(r), cls = (v, T) => { let k = 0; while (k < T.length && v >= T[k]) k++; return `${k}: ${k ? T[k - 1] : 0}–${T[k] ?? '+'}` };
  console.log(`ช่วงในแนวเขต ${R.length} · ผ่านเกณฑ์ ${G.length} จาก ${new Set(G.map(r => r.f)).size} รอบ · จีออยด์ ${f1(Math.min(...G.map(r => r.N).slice(0, 1e5)))} ถึง ${f1(Math.max(...G.map(r => r.N).slice(0, 1e5)))} ม.\n\n== พื้นดิน (ม.) เว็บ − Lidar`);
  console.log(line('GEM-15 (เว็บ)', stat(G.map(dg))), 'CI กลาง', ci(G, dg).map(f1).join(' ถึง ')); console.log(line('Terrarium (ชุดเดิม)', stat(G.map(da))), 'CI กลาง', ci(G, da).map(f1).join(' ถึง '));
  for (const [n, k] of [['พื้นที่', r => r.area], ['ชนิดป่า', r => r.ft], ['ความลาดชัน (องศา)', r => cls(r.sl, [5, 15, 25, 35])], ['เรือนยอด Lidar (ม.)', r => r.hc == null ? 'ไม่มีเรือนยอด' : cls(r.hc, [5, 10, 20, 30])]]) { console.log('\n-- GEM-15 ตาม' + n); by(G, k, dg); console.log('-- Terrarium ตาม' + n); by(G, k, da) }
  const W = G.filter(r => r.ft); console.log('\n-- เฉพาะในป่า (ชั้นชนิดป่า)'); console.log(line('  GEM-15', stat(W.map(dg))), 'CI กลาง', ci(W, dg).map(f1).join(' ถึง ')); console.log(line('  Terrarium', stat(W.map(da))), 'CI กลาง', ci(W, da).map(f1).join(' ถึง '), `· GEM-15 ใกล้ Lidar กว่า ${(100 * W.filter(r => Math.abs(dg(r)) < Math.abs(da(r))).length / W.length).toFixed(0)}%`);
  const C = R.filter(goodC).map(r => Object.assign(r, lidC(r))), dc = r => r.c - r.Hm, med = (L, fn, p = .5) => f1(qt(Float64Array.from(L.map(fn)).sort(), p));
  console.log(`\n== เรือนยอด (ม.) เว็บ − Lidar เฉลี่ยรวมช่องว่าง · ${C.length} ช่วง · r ${corr(C.map(r => r.c), C.map(r => r.Hm)).toFixed(2)}`); console.log(line('ทั้งหมด', stat(C.map(dc)))); by(C, r => r.ft, dc);
  for (const [n, L] of [['ในป่า', C.filter(r => r.ft)], ['ไม่ใช่ป่า', C.filter(r => !r.ft)]]) { console.log('\n-- ชั้นความสูงบนเว็บ → Lidar ' + n); for (const [a, b] of [[0, 2], [2, 5], [5, 10], [10, 15], [15, 20], [20, 99]]) { const l = L.filter(r => r.c >= a && r.c < b); if (l.length >= 50) console.log(`  ${a}–${b} ม. n=${l.length} · ยอดไม้ 25/50/75% ${[.25, .5, .75].map(p => med(l, r => r.H, p)).join(' / ')} · เฉลี่ยรวมช่องว่าง ${med(l, r => r.Hm)} · โล่งจริง ${(100 * l.filter(isOpen).length / l.length).toFixed(0)}%`) } }
})().catch(e => { console.error('❌', e); process.exitCode = 1 });
