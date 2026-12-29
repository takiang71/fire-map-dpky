#!/usr/bin/env node
// ความสูง GEM-15 (Google, DTM 15 ม.) ซูม 14 (~9 ม./พิกเซล) ใช้เฉพาะเงาภูเขาของแผนที่ออฟไลน์ (source 'hsd' ใน index.html) — ผู้ใช้ขอ 29 ธ.ค. 69 "เงาไม่คมชัด"
//   แยกชุดจาก data/dem15 (ซูม 6–13) เพราะ: คนที่เก็บ dem15 ไว้แล้วไม่ต้องโหลดใหม่ · ความลาดชัน/โปรไฟล์/เส้นชั้นความสูงยังใช้ซูม 13 เท่าเดิม
//   ต้นฉบับ 15 ม. = ซูม 14 คือละเอียดสุดที่ข้อมูลมีจริง (ซูม 15 ขึ้นไปไม่ได้รายละเอียดเพิ่ม)
// รันมือ (ไม่อยู่ใน workflow): node scripts/build_dem14.js [--out data/dem14] [--cache D:/cache/gem15] [--buf 1] [--q 0.25] [--jobs 3] [--limit N] [--dry]
//   ไทล์ที่มีไฟล์แล้ว = ข้าม (หยุดกลางทางแล้วรันต่อได้) · เริ่มใหม่ทั้งชุด = ลบโฟลเดอร์ผลก่อน
// ผล: <out>/14/{x}/{y}.png (Terrarium) เฉพาะไทล์ที่ห่างแนวเขต + พื้นที่เฝ้าระวังพิเศษ ≤ --buf กม. + index.json รูปแบบเดียวกับ dem15 (zmin = zmax = 14)
//   สุ่มค่าแบบ Catmull-Rom (bilinear ทำให้เงาเป็นเหลี่ยมเมื่อขยาย) · พิกเซลที่ GEM-15 ไม่มีค่า (ผิวน้ำ) = ค่าจากไทล์ dem15 ซูม 13 (เติม AWS ไว้แล้ว)
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { readPNG, rgbPNG, terrariumRGB } = require('./lib/png');
const { llToUTM } = require('./lib/tiff');
const { consFeatures, watchFeatures, tileSet, gemSrc, loadFor, x2lon, y2lat, pool } = require('./lib/gem15');

const ROOT = path.join(__dirname, '..'), Z = 14;
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] };

/* Catmull-Rom 4×4 จากแผ่นที่โหลดแล้ว · มีช่องว่างในกรอบ = bilinear ถ่วงเฉพาะช่องที่มีค่า · ไม่มีเลย = NaN */
const cr = t => { const a = t * t, b = a * t; return [(-b + 2 * a - t) / 2, (3 * b - 5 * a + 2) / 2, (-3 * b + 4 * a + t) / 2, (b - a) / 2] };
function sampler(c, L) {
  let kk = null, kt = null;
  const px = (X, Y) => { const tx = Math.floor(X / c.tw), ty = Math.floor(Y / c.th), k = tx * 65536 + ty; if (k !== kk) { kk = k; kt = L.get(tx + ',' + ty) } return kt ? kt[((Y - ty * c.th) * c.tw + (X - tx * c.tw)) * c.spp] : NaN };
  return (E, N) => {
    const fx = (E - c.e0) / c.px - .5, fy = (c.n0 - N) / c.py - .5, ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy, wx = cr(ax), wy = cr(ay);
    let s = 0;
    for (let j = 0; j < 4; j++) { let r = 0; for (let i = 0; i < 4; i++) r += wx[i] * px(ix + i - 1, iy + j - 1); s += wy[j] * r }
    if (Number.isFinite(s)) return s;
    let v = 0, w = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const q = px(ix + i, iy + j); if (!Number.isFinite(q)) continue; const k = (i ? ax : 1 - ax) * (j ? ay : 1 - ay); v += q * k; w += k }
    return w > .25 ? v / w : NaN;
  };
}
/* พิกัด UTM ของพิกเซล: คำนวณจริงทุก 16 พิกเซล แล้วประมาณเชิงเส้นระหว่างกลาง (คลาด < 1 ซม.) */
function utmGrid(z, x, y, zone) {
  const G = [];
  for (let j = 0; j <= 16; j++) for (let i = 0; i <= 16; i++) G.push(llToUTM(x2lon(x + (i * 16 + .5) / 256, z), y2lat(y + (j * 16 + .5) / 256, z), zone));
  return (i, j) => { const a = i >> 4, b = j >> 4, u = (i & 15) / 16, v = (j & 15) / 16, p = G[b * 17 + a], q = G[b * 17 + a + 1], r = G[b * 17 + a + 17], s = G[b * 17 + a + 18];
    return [0, 1].map(k => (p[k] * (1 - u) + q[k] * u) * (1 - v) + (r[k] * (1 - u) + s[k] * u) * v) };
}
/* ค่าของไทล์ซูม 14 จากไทล์แม่ซูม 13 (bilinear) */
function fromParent(d, x, y) {
  const at = (i, j) => { i = Math.max(0, Math.min(255, i)); j = Math.max(0, Math.min(255, j)); const k = (j * 256 + i) * 4; return d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768 };
  return (i, j) => { const fx = (x & 1) * 128 + (i + .5) / 2 - .5, fy = (y & 1) * 128 + (j + .5) / 2 - .5, a = Math.floor(fx), b = Math.floor(fy), u = fx - a, v = fy - b;
    return (at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v };
}
async function tile(src, x, y, dem15) {
  const per = await loadFor(src, Z, x, y), e = new Float32Array(65536).fill(NaN), T = {};
  for (const [k, p] of per) T[k] = { s: sampler(p.c, p.L), g: utmGrid(Z, x, y, p.c.zone) };
  const la = Array.from({ length: 256 }, (_, j) => Math.floor(y2lat(y + (j + .5) / 256, Z))), lo = Array.from({ length: 256 }, (_, i) => Math.floor(x2lon(x + (i + .5) / 256, Z)));
  let nan = 0, up = null;
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const t = T[lo[i] + ',' + la[j]]; let v = NaN;
    if (t) { const [E, N] = t.g(i, j); v = t.s(E, N) }
    if (!Number.isFinite(v)) { nan++; if (!up) up = fromParent(readPNG(fs.readFileSync(path.join(dem15, '13', String(x >> 1), (y >> 1) + '.png'))).rgba, x, y); v = up(i, j) }
    e[j * 256 + i] = v;
  }
  return { e, nan };
}
const rowsOf = L => { const R = {}; for (const [x, y] of [...L].sort((a, b) => a[1] - b[1] || a[0] - b[0])) { const r = R[y] = R[y] || []; if (r.length && r[r.length - 1] === x - 1) r[r.length - 1] = x; else r.push(x, x) } return R };

async function main() {
  const OUT = path.resolve(ROOT, arg('out', 'data/dem14')), CACHE = arg('cache', process.env.GEM15_CACHE || path.join(os.tmpdir(), 'gem15')),
    BUF = +arg('buf', 1), Q = +arg('q', 0.25), JOBS = +arg('jobs', 3), LIMIT = +arg('limit', 0), part = arg('part', null), dem15 = path.join(ROOT, 'data', 'dem15');
  let L = [...tileSet([...consFeatures(ROOT), ...watchFeatures(ROOT)], BUF, Z)].map(k => k.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  if (LIMIT) L = L.slice(L.length >> 1, (L.length >> 1) + LIMIT);
  const F = ([x, y]) => path.join(OUT, String(Z), String(x), y + '.png');
  if (part != null) { /* งานย่อย: ช่วงแถวต่อเนื่องกัน (ใช้แผ่นต้นทางร่วมกัน) */
    const p = +part, M = L.slice(Math.floor(L.length * p / JOBS), Math.floor(L.length * (p + 1) / JOBS)).filter(k => !fs.existsSync(F(k))), src = gemSrc('dtm', { cache: CACHE, max: 60 });
    let n = 0, nan = 0; const t0 = Date.now();
    await pool(M, 4, async k => { const r = await tile(src, k[0], k[1], dem15), f = F(k); nan += r.nan; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', rgbPNG(256, 256, terrariumRGB(r.e, Q))); fs.renameSync(f + '.tmp', f);
      if (++n % 50 === 0) console.log(`  งาน ${p}: ${n}/${M.length} · ${((Date.now() - t0) / 1000).toFixed(0)} วิ`) });
    console.log(`  งาน ${p}: เสร็จ ${n} แผ่น · พิกเซลเติมจาก dem15 ${nan}`); return;
  }
  console.log(`ไทล์ซูม ${Z}: ${L.length} แผ่น (ห่างแนวเขต ≤${BUF} กม.)`);
  if (process.argv.includes('--dry')) return;
  const rc = await Promise.all(Array.from({ length: JOBS }, (_, p) => new Promise(ok => { const c = cp.spawn(process.execPath, [__filename, ...process.argv.slice(2), '--jobs', String(JOBS), '--part', String(p)], { stdio: 'inherit' }); try { os.setPriority(c.pid, os.constants.priority.PRIORITY_LOW) } catch (e) { } c.on('exit', ok) })));
  if (rc.some(c => c)) throw new Error('งานย่อยล้ม — รันซ้ำเพื่อทำต่อ');
  const by = L.reduce((s, k) => s + fs.statSync(F(k)).size, 0);
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ v: 1, src: 'GEM-15 v1 DTM (Google, CC-BY 4.0)', built: new Date().toISOString().slice(0, 10), q: Q, buf: BUF, zmin: Z, zmax: Z, n: L.length, mb: +(by / 1048576).toFixed(1), rows: rowsOf(L) }));
  console.log(`รวม ${L.length} แผ่น ${(by / 1048576).toFixed(1)} MB (เฉลี่ย ${(by / 1024 / L.length).toFixed(0)} KB)`);
}
module.exports = { cr, sampler, utmGrid, fromParent, rowsOf };
if (require.main === module) main().catch(e => { console.error(e); process.exit(1) });
