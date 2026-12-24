#!/usr/bin/env node
// สร้างไทล์ความสูง Terrarium (PNG 256 px, Web Mercator) ของกลุ่มป่าจาก GEM-15 ของ Google (DTM = พื้นดินไม่รวมยอดไม้ 15 ม.)
// ที่มา: https://developers.google.com/earth-engine/datasets/catalog/projects_climate-and-sustainability_assets_gem-15_v1
//   ไฟล์ COG สาธารณะ gs://climate-and-sustainability/gem-15 (storage.googleapis.com) · CC-BY 4.0 "This dataset is produced by Google"
//   ความสูงอ้างอิงจีออยด์ EGM96 เท่ากับ Terrarium (SRTM) ที่เว็บใช้เดิม
// รันมือ (ไม่อยู่ใน workflow): node scripts/build_dem15.js [--out data/dem15] [--cache <โฟลเดอร์>] [--buf 4] [--blend 96] [--q 0.25] [--zmin 10] [--limit N] [--dry]
//   ครั้งแรกดึงแผ่น DTM ~300 MB เก็บใน --cache (ค่าเริ่มต้น <tmp>/gem15, ไม่ commit) ครั้งต่อไปใช้แคช
// ผล: <out>/{z}/{x}/{y}.png ซูม zmin–13 เฉพาะไทล์ที่ห่างแนวเขตพื้นที่อนุรักษ์ (data/geo.json) + พื้นที่เฝ้าระวังพิเศษ (data/watch.json) ไม่เกิน --buf กม. + <out>/index.json
//   ขอบชุดไทล์ ค่อยๆ ผสมกับ Terrarium (AWS) ในระยะ --blend พิกเซลซูม 13 (ไม่เกิดขั้นบันไดตรงรอยต่อ) · พิกเซลที่ GEM-15 ไม่มีค่า (ผิวน้ำ) ใช้ค่า AWS
// --ext (20 ธ.ค. 69) = ทำเฉพาะไทล์ซูมต่ำนอกชุด: ซูม 6–10 จาก Terrarium (AWS) ที่ยังไม่มีในชุด + ช่อง ext ใน index.json (ไม่แตะ built = คนที่เก็บออฟไลน์ไว้ไม่ต้องโหลดใหม่ทั้งชุด)
//   → ออฟไลน์แล้วเงาภูเขายังครบตอนซูมออก และนอกแนวเขตเห็นแบบหยาบ (MapLibre ขยายจากซูม 10) · รันเต็มทำให้อัตโนมัติท้ายงาน
//   25 ธ.ค. 69: ขยายช่วงเป็น EXT_R = ทุกไทล์ที่หน้าแรกขอ (จอ 320–2560 px รวมแท็บเล็ตและโทรศัพท์แนวนอน) → เปิดเว็บครั้งแรกไม่ต้องรอ AWS (เดิมรอ 9–12 แผ่น ~1.7 วิ/แผ่น)
//   หน้าเว็บ: demURL()/โปรโตคอล dem15:// เลือกไทล์ในชุดนี้ก่อน นอกชุดใช้ AWS → docs/arch/data-sources.md
const fs = require('fs'), path = require('path'), os = require('os');
const { readPNG, rgbPNG, terrariumRGB } = require('./lib/png');
const { consFeatures, watchFeatures, tileSet: tileSetOf, gemSrc, loadFor, at, pool } = require('./lib/gem15');

const ROOT = path.join(__dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] };
const OUT = path.resolve(ROOT, arg('out', 'data/dem15')), CACHE = arg('cache', process.env.GEM15_CACHE || path.join(os.tmpdir(), 'gem15')),
  BUF = +arg('buf', 4), BLEND = +arg('blend', 96), Q = +arg('q', 0.25), ZMIN = +arg('zmin', 10), LIMIT = +arg('limit', 0), DRY = process.argv.includes('--dry'), ZMAX = 13;
const AWS = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/';
const tileSet = () => tileSetOf([...consFeatures(ROOT), ...watchFeatures(ROOT)], BUF, ZMAX); /* + พื้นที่เฝ้าระวังพิเศษ (20 พ.ย. 69) */
const src = gemSrc('dtm', { cache: CACHE });

// ---------- Terrarium (AWS) สำหรับเติม/ผสมขอบ ----------
async function aws(z, x, y) {
  const f = path.join(CACHE, 'aws', `${z}_${x}_${y}.png`);
  let buf; try { buf = fs.readFileSync(f) } catch (e) {
    for (let k = 0; ; k++) {
      try { const r = await fetch(`${AWS}${z}/${x}/${y}.png`, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error('HTTP ' + r.status); buf = Buffer.from(await r.arrayBuffer()); break }
      catch (e) { if (k >= 3) throw e; await new Promise(r => setTimeout(r, 2000 * (k + 1))) }
    }
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf);
  }
  const d = readPNG(buf).rgba, e = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) e[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
  return e;
}

// ---------- ไทล์ซูม 13 ----------
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
async function tile13(x, y, S, st) {
  const z = ZMAX, e = new Float32Array(65536);
  const per = await loadFor(src, z, x, y);
  let nan = 0;
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const v = at(per, z, x, y, i, j); e[j * 256 + i] = v; if (!Number.isFinite(v)) nan++ }
  // น้ำหนัก GEM-15: ระยะ (พิกเซล) ถึงไทล์เพื่อนบ้านที่ไม่อยู่ในชุด
  const out = []; for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) if ((dx || dy) && !S.has((x + dx) + ',' + (y + dy))) out.push([dx, dy]);
  const wgt = (i, j) => { let m = Infinity; for (const [dx, dy] of out) { const ex = dx < 0 ? i + .5 : dx > 0 ? 255.5 - i : 0, ey = dy < 0 ? j + .5 : dy > 0 ? 255.5 - j : 0; m = Math.min(m, dx && dy ? Math.hypot(ex, ey) : dx ? ex : ey) } return smooth(m / BLEND) };
  const edge = out.length > 0 && BLEND > 0, A = nan || edge ? await aws(z, x, y) : null;
  if (A) for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const k = j * 256 + i, w = edge ? wgt(i, j) : 1, v = e[k];
    e[k] = Number.isFinite(v) ? w * v + (1 - w) * A[k] : A[k];
  }
  st.nan += nan; if (A) st.aws++;
  return e;
}

// ---------- ซูมต่ำลง: เฉลี่ย 2×2 จากไทล์ลูก (ลูกที่ไม่อยู่ในชุดใช้ค่า AWS ซูมเดียวกับแม่) ----------
async function parentTile(z, x, y, kids) {
  const e = new Float32Array(65536); let A = null;
  for (let q = 0; q < 4; q++) {
    const cx = 2 * x + (q & 1), cy = 2 * y + (q >> 1), c = kids.get(cx + ',' + cy), ox = (q & 1) * 128, oy = (q >> 1) * 128;
    if (!c && !A) A = await aws(z, x, y);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const k = (oy + j) * 256 + ox + i;
      e[k] = c ? (c[(2 * j) * 256 + 2 * i] + c[(2 * j) * 256 + 2 * i + 1] + c[(2 * j + 1) * 256 + 2 * i] + c[(2 * j + 1) * 256 + 2 * i + 1]) / 4 : A[k];
    }
  }
  return e;
}

// ---------- ไทล์ซูมต่ำนอกชุด (ออฟไลน์) ----------
const EXT_BB = [100.9, 13.45, 103.45, 14.85], EXT_Z = [6, 10]; /* กรอบเดียวกับแผนที่ฐานในแอป (app_basemap.js BBOX) */
const EXT_R = { 7: [98, 101, 57, 60], 8: [197, 202, 115, 121], 9: [397, 404, 233, 238], 10: [797, 807, 468, 474] }; /* [x0,x1,y0,y1] ที่หน้าแรกขอจริง ครอบกรอบ EXT_BB ด้วย */
const EXT_Q = z => z > 9 ? 0.5 : z > 8 ? 1 : 2; /* ปัดความสูง (ม.) ตามซูม: พิกเซลซูม 9 = 300 ม. ซูม 8 = 600 ม. — เงาภูเขาต่างกันมองไม่เห็น ไฟล์เล็กลง */
async function extTiles() {
  const F = path.join(OUT, 'index.json'), ix = JSON.parse(fs.readFileSync(F, 'utf8')), L = [], ext = {};
  const X = (lo, z) => Math.floor((lo + 180) / 360 * 2 ** z), Y = (la, z) => { const r = la * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z) };
  const has = new Set(); for (const y in ix.rows) { const R = ix.rows[y]; for (let i = 0; i < R.length; i += 2) for (let x = R[i]; x <= R[i + 1]; x++) for (let z = ix.zmin; z <= EXT_Z[1]; z++) has.add([z, x >> (ix.zmax - z), y >> (ix.zmax - z)].join('/')) }
  for (let z = EXT_Z[0]; z <= EXT_Z[1]; z++) {
    const b = [X(EXT_BB[0], z), X(EXT_BB[2], z), Y(EXT_BB[3], z), Y(EXT_BB[1], z)], r = EXT_R[z] || b, e = ext[z] = [Math.min(b[0], r[0]), Math.max(b[1], r[1]), Math.min(b[2], r[2]), Math.max(b[3], r[3])];
    for (let x = e[0]; x <= e[1]; x++) for (let y = e[2]; y <= e[3]; y++) if (!has.has([z, x, y].join('/'))) L.push([z, x, y]);
  }
  let bytes = 0;
  await pool(L, 4, async ([z, x, y]) => { const b = rgbPNG(256, 256, terrariumRGB(await aws(z, x, y), EXT_Q(z))), f = path.join(OUT, String(z), String(x), y + '.png'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); bytes += b.length });
  ix.ext = ext; fs.writeFileSync(F, JSON.stringify(ix));
  console.log(`ไทล์ซูมต่ำนอกชุด (ext) ซูม ${EXT_Z.join('–')}: ${L.length} แผ่น ${(bytes / 1048576).toFixed(1)} MB`);
}

(async () => {
  if (process.argv.includes('--ext')) return extTiles();
  const t0 = Date.now(), S = tileSet();
  let L = [...S].map(k => k.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  console.log(`ไทล์ซูม 13 ในชุด ${L.length} แผ่น (ห่างแนวเขต ≤${BUF} กม.)`);
  if (LIMIT) L = L.slice(Math.floor(L.length / 2), Math.floor(L.length / 2) + LIMIT);
  if (DRY) return;
  const st = { nan: 0, aws: 0, bytes: {}, n: {} }, write = (z, x, y, e) => {
    const b = rgbPNG(256, 256, terrariumRGB(e, Q)), f = path.join(OUT, String(z), String(x), y + '.png');
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); st.bytes[z] = (st.bytes[z] || 0) + b.length; st.n[z] = (st.n[z] || 0) + 1;
  };
  if (fs.existsSync(OUT) && !LIMIT) fs.rmSync(OUT, { recursive: true });
  let lvl = new Map(), done = 0, row = null;
  await pool(L, 6, async ([x, y]) => {
    const e = await tile13(x, y, S, st); lvl.set(x + ',' + y, e); write(ZMAX, x, y, e);
    if (++done % 50 === 0) console.log(`  ซูม 13: ${done}/${L.length} · ${((Date.now() - t0) / 1000).toFixed(0)} วิ`);
    if (row !== y) { row = y; if (done % 200 === 0) for (const p of src.all()) { const c = await p; c && c.drop() } }
  });
  const ix = { v: 1, src: 'GEM-15 v1 DTM (Google, CC-BY 4.0)', built: new Date().toISOString().slice(0, 10), q: Q, buf: BUF, blend: BLEND, zmin: ZMIN, zmax: ZMAX, rows: {} };
  for (const [x, y] of L) (ix.rows[y] = ix.rows[y] || []).push(x);
  for (const y in ix.rows) { const X = ix.rows[y].sort((a, b) => a - b), R = []; for (const x of X) { if (R.length && R[R.length - 1] === x - 1) R[R.length - 1] = x; else R.push(x, x) } ix.rows[y] = R }
  for (let z = ZMAX - 1; z >= ZMIN; z--) {
    const P = new Map(); for (const k of lvl.keys()) { const [x, y] = k.split(',').map(Number); P.set((x >> 1) + ',' + (y >> 1), 1) }
    const next = new Map();
    await pool([...P.keys()], 6, async k => { const [x, y] = k.split(',').map(Number), e = await parentTile(z, x, y, lvl); next.set(k, e); write(z, x, y, e) });
    lvl = next;
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(ix));
  if (!LIMIT) await extTiles();
  const kb = n => (n / 1024).toFixed(0);
  for (const z of Object.keys(st.n)) console.log(`ซูม ${z}: ${st.n[z]} แผ่น ${kb(st.bytes[z])} KB (เฉลี่ย ${kb(st.bytes[z] / st.n[z])} KB)`);
  console.log(`รวม ${(Object.values(st.bytes).reduce((a, b) => a + b, 0) / 1048576).toFixed(1)} MB · พิกเซลไม่มีค่า (ใช้ AWS) ${st.nan} · ไทล์ที่ใช้ AWS ${st.aws} · ${((Date.now() - t0) / 1000).toFixed(0)} วิ`);
})().catch(e => { console.error(e); process.exit(1) });
