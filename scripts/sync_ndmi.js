// ความแห้งของพืช NDMI จาก Sentinel-2 รายครึ่งเดือน (ผู้ใช้สั่ง 12 ธ.ค. 69) → ไทล์ PNG + สถิติไร่ใน data/ndmi
// ใช้: node scripts/sync_ndmi.js [--redo] [--max <จำนวนรอบต่อครั้ง, 2>] [--budget <นาที, 30>] [--period YYYYMMa|b] [--grids 47PQS,...] [--out <โฟลเดอร์ทดลอง>]
//  - รอบ = ครึ่งเดือน (a = 1–15, b = 16–สิ้นเดือน) · ค่าของพิกเซล = NDMI ของภาพใส (SCL 4/5) ล่าสุดในช่วง 30 วันที่จบวันสุดท้ายของรอบ (รอบปัจจุบัน = ถึงวันนี้)
//    ใช้ "ภาพล่าสุด" ไม่ใช่ค่ามากสุดแบบ SAVI — ค่ามากสุดคือวันที่ชื้นที่สุด จะซ่อนความแห้งที่เพิ่งเกิด
//  - ภาพ B8A + B11 + SCL 20 ม. (Earth Search sentinel-2-c1-l2a, lib/s2.js) อ่านเฉพาะแผ่น 512 ที่มีพิกเซลในแนวเขตซึ่งกริดนั้นเป็นเจ้าของ
//  - ต่างจากค่าปกติ: data/ndmi_base/ (scripts/build_ndmi_base.js — มัธยฐานหลายปีรายเดือน 80 ม.) ถ่วงตามจำนวนวันของช่วงที่ตกในแต่ละเดือน · ไม่มีค่าปกติ = ไม่ทำชั้นนี้
//  - ไทล์ data/ndmi/<รอบ>/v|a/<z>/<x>/<y>.png ซูม 8–12 (v = ระดับความชื้น 5 ระดับ, a = ต่างจากปกติ 5 ระดับ)
//  - index.json: periods[] = { p, d0, d1, part, n, last, grids, sig, at, bat, tiles: {v, a}, s / sa: {"ar|st": [ไร่ 5 ระดับ]}, wa / waa: {พื้นที่เฝ้าระวังพิเศษ: [ไร่]} }
//  - เก็บ KEEP รอบล่าสุด · รอบปัจจุบันคำนวณใหม่เมื่อรายการภาพเปลี่ยนและห่างรอบก่อน ≥ PART_DAYS วัน · ค่าปกติเปลี่ยน (bat) = คำนวณใหม่
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { utmToLL, llToUTM } = require('./lib/tiff');
const { GRIDS, RAI, writeSafe, ARN, STN, isWA, rasterize, owner, gridCenter } = require('./lib/tamroypao');
const S2 = require('./lib/s2'), N = require('./lib/ndmi'), R = require('./lib/rcanvas');

const AV = process.argv, arg = (k, d) => { const i = AV.indexOf(k); return i > 0 ? AV[i + 1] : d };
const ROOT = path.join(__dirname, '..'), DIR = arg('--out', '') ? path.resolve(arg('--out')) : path.join(ROOT, 'data', 'ndmi'), IDX = path.join(DIR, 'index.json'), BDIR = path.join(ROOT, 'data', 'ndmi_base');
const REDO = AV.includes('--redo'), KEEP = 4, ZMAX = 12, ZMIN = 8, PART_DAYS = 2, MAX = +arg('--max', 2), BUDGET = +arg('--budget', 30) * 6e4,
  ONLY = arg('--period', ''), GSEL = arg('--grids', '') ? arg('--grids').split(',') : GRIDS;

// ค่าปกติ (ถ้ามี) → { I, m: {เดือน: Int8Array}, C: ผืนภาพซูม 11 สำหรับหาตำแหน่ง }
function loadBase() {
  try {
    const I = JSON.parse(fs.readFileSync(path.join(BDIR, 'index.json'), 'utf8')), m = {};
    for (let k = 1; k <= 12; k++) { const f = path.join(BDIR, 'm' + String(k).padStart(2, '0') + '.bin.gz'); if (fs.existsSync(f)) m[k] = new Int8Array(zlib.gunzipSync(fs.readFileSync(f)).buffer.slice(0)) }
    const C = { z: I.z, x0: I.x0, y0: I.y0, W: I.W, H: I.H };
    if (!Object.keys(m).length) return null;
    return { I, m, C, sig: I.at + ':' + I.years.join(',') };
  } catch (e) { return null }
}

// ภาพรวมของกริด: ค่า NDMI ของภาพใสล่าสุดต่อพิกเซล (Int16 × 1000) เฉพาะแผ่นที่ต้องใช้
async function composite(sc, need) {
  const W = S2.W, C = new Int16Array(W * W).fill(N.NONE), D = new Uint8Array(W * W), jobs = [], st = { tiles: 0, skip: 0 };
  sc.forEach((s, k) => { for (let by = 0; by < S2.NB; by++) for (let bx = 0; bx < S2.NB; bx++) if (need[by * S2.NB + bx]) jobs.push([k, bx, by]) });
  let nx = 0;
  const work = async () => {
    while (nx < jobs.length) {
      const [k, bx, by] = jobs[nx++], s = sc[k], scl = await S2.tile(s.scl, bx, by);
      if (!scl || !scl.some(c => N.OK[c])) { st.skip++; continue }
      const [n, w] = await Promise.all([S2.tile(s.nir, bx, by), S2.tile(s.sw, bx, by)]);
      if (!n || !w) { st.skip++; continue }
      st.tiles++;
      const x0 = bx * S2.TB, y0 = by * S2.TB, ww = Math.min(S2.TB, W - x0), hh = Math.min(S2.TB, W - y0);
      for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) {
        const i = y * S2.TB + x, q = (y0 + y) * W + x0 + x;
        if (!N.OK[scl[i]] || D[q] > k) continue;   /* ภาพที่ใหม่กว่า (ลำดับมากกว่า) ชนะ — งานขนานเสร็จไม่ตามลำดับ */
        const v = N.nd(n[i], w[i]); if (v === N.NONE) continue;
        C[q] = v; D[q] = k + 1;
      }
    }
  };
  await Promise.all(Array.from({ length: 12 }, work));
  return { C, st, jobs: jobs.length };
}

async function period(p, files, B, wts) {
  const t0 = Date.now(), gs = Object.keys(files).sort(), gg = gs.map(g => [g, gridCenter(g)]);
  const CV = R.canvas(ZMAX), own = R.owners(CV, gs), cv = new Uint8Array(CV.W * CV.H), ca = new Uint8Array(CV.W * CV.H);
  const S = {}, SA = {};
  const bAt = (lo, la) => { if (!B) return N.NONE; const k = R.at(B.C, lo, la); return k < 0 ? N.NONE : N.baseAt(wts, m => B.m[m] ? B.m[m][k] : -128) };
  for (const [gi, g] of gs.entries()) {
    const sc = files[g], info = await S2.gridInfo(sc[0]), zone = info.epsg - 32600, M = rasterize(info, zone), W = S2.W, nd = new Uint8Array(S2.NB * S2.NB);
    for (let y = 0; y < W; y += 4) for (let x = 0; x < W; x += 4) {
      const q = y * W + x, k = Math.floor(y / S2.TB) * S2.NB + Math.floor(x / S2.TB);
      if (nd[k] || !(M.ar[q] || M.st[q])) continue;
      const [lo, la] = utmToLL(info.x0 + (x + .5) * 20, info.y0 - (y + .5) * 20, zone);
      if (owner(lo, la, gg) === g) nd[k] = 1;
    }
    const { C, st, jobs } = await composite(sc, nd);
    // สถิติไร่จากพิกเซล 20 ม. ที่กริดนี้เป็นเจ้าของ
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const q = y * W + x, a = M.ar[q], s = M.st[q];
      if (!(a || s) || C[q] === N.NONE) continue;
      const [lo, la] = utmToLL(info.x0 + (x + .5) * 20, info.y0 - (y + .5) * 20, zone);
      if (owner(lo, la, gg) !== g) continue;
      const K = isWA(STN[s]) ? '~' + STN[s] : a + '|' + s;
      (S[K] = S[K] || [0, 0, 0, 0, 0])[N.lvV(C[q]) - 1] += RAI;
      const b = bAt(lo, la); if (b !== N.NONE) (SA[K] = SA[K] || [0, 0, 0, 0, 0])[N.lvA(C[q] - b) - 1] += RAI;
    }
    // พิกเซลซูม 12 ที่กริดนี้เป็นเจ้าของ → ค่าจากพิกเซล 20 ม. ที่ตรงกลาง
    let n = 0;
    for (let j = 0; j < CV.H; j++) for (let i = 0; i < CV.W; i++) {
      const k = j * CV.W + i; if (own[k] !== gi) continue;
      const [E, No] = llToUTM(CV.LON[i], CV.LAT[j], zone), x = Math.floor((E - info.x0) / 20), y = Math.floor((info.y0 - No) / 20);
      if (x < 0 || y < 0 || x >= W || y >= W) continue;
      const q = y * W + x; if (!(M.ar[q] || M.st[q]) || C[q] === N.NONE) continue;
      cv[k] = N.lvV(C[q]); n++;
      const b = bAt(CV.LON[i], CV.LAT[j]); if (b !== N.NONE) ca[k] = N.lvA(C[q] - b);
    }
    console.log(`  ${p} ${g}: ภาพ ${sc.length} · แผ่น ${jobs} (ใช้ ${st.tiles} ข้ามเพราะเมฆ ${st.skip}) · ${n.toLocaleString()} พิกเซลบนไทล์ · ${((Date.now() - t0) / 1000).toFixed(0)} วิ`);
  }
  const out = path.join(DIR, p); fs.rmSync(out, { recursive: true, force: true });
  const V = R.pyramid(path.join(out, 'v'), CV, cv, ZMIN, N.PALV), A = B ? R.pyramid(path.join(out, 'a'), CV, ca, ZMIN, N.PALA) : { tiles: {}, bytes: 0 };
  console.log(`${p}: ไทล์ ${Object.values(V.tiles).flat().length} + ${Object.values(A.tiles).flat().length} · ${((V.bytes + A.bytes) / 1048576).toFixed(1)} MB · ${((Date.now() - t0) / 1000).toFixed(0)} วิ`);
  const sp = o => { const E = Object.entries(o).map(([k, a]) => [k, a.map(Math.round)]); return [Object.fromEntries(E.filter(([k]) => k[0] !== '~')), Object.fromEntries(E.filter(([k]) => k[0] === '~').map(([k, a]) => [k.slice(1), a]))] };
  const [s, wa] = sp(S), [sa, waa] = sp(SA);
  return { tiles: { v: V.tiles, a: A.tiles }, s, wa, ...(B ? { sa, waa } : {}) };
}

(async () => {
  const T0 = Date.now();
  fs.mkdirSync(DIR, { recursive: true });
  let idx = { periods: [] };
  try { idx = JSON.parse(fs.readFileSync(IDX, 'utf8')) } catch (e) {}
  const old = Object.fromEntries((idx.periods || []).map(x => [x.p, x]));
  const today = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10), ps = N.pList(today, KEEP), B = loadBase();
  console.log(`NDMI รอบที่เก็บ ${ps.join(' ')} · ค่าปกติ ${B ? 'ปี ' + B.I.years.join(' ') : 'ยังไม่มี (ไม่ทำชั้นต่างจากปกติ)'}`);
  let changed = false, done = 0;
  const save = () => writeSafe(IDX, JSON.stringify({ v: 1, src: 'NDMI คำนวณเองจาก Sentinel-2 L2A (Earth Search sentinel-2-c1-l2a) B8A/B11 20 ม. ภาพใสล่าสุดใน 30 วัน', zmin: ZMIN, zmax: ZMAX, palv: N.PALV, pala: N.PALA, vb: N.VB, ab: N.AB, ar: ARN, st: STN,
    base: B ? { years: B.I.years, at: B.I.at } : null, upd: new Date().toISOString(), periods: Object.values(old).filter(x => ONLY || ps.includes(x.p)).sort((a, b) => a.p < b.p ? -1 : 1) }));
  for (const p of ONLY ? [ONLY] : ps.slice().reverse()) {
    if (Date.now() - T0 > BUDGET) { console.log('หมดเวลาที่ตั้งไว้ — รอบที่เหลือทำครั้งถัดไป'); break }
    const w = N.pWin(p, today), files = {}, ids = [];
    let last = '';
    for (const g of GSEL) {
      const sc = (await S2.search(g, w.d0, w.d1)).filter(x => x.sw && (x.cc == null || x.cc < 95));
      if (sc.length) { files[g] = sc; ids.push(...sc.map(x => x.id)); last = sc.reduce((a, x) => x.dt > a ? x.dt : a, last) }
    }
    if (!ids.length) { console.log(`${p}: ยังไม่มีภาพ`); continue }
    const sg = ids.length + ':' + crypto.createHash('md5').update(ids.sort().join(',')).digest('hex').slice(0, 12), o = old[p], bat = B ? B.sig : '';
    const age = o && o.at ? (Date.parse(today) - Date.parse(o.at)) / 864e5 : 1e9;
    const need = REDO || !o || (o.bat || '') !== bat || (o.part && !w.part) || (o.sig !== sg && (!w.part || age >= PART_DAYS));
    if (!need) continue;
    if (done >= MAX) { console.log(`${p}: รอครั้งถัดไป (ทำได้ ${MAX} รอบต่อครั้ง)`); continue }
    done++;
    console.log(`${p}: ${w.d0} ถึง ${w.d1} · ภาพ ${ids.length} · ${Object.keys(files).length} กริด · ภาพล่าสุด ${last}${w.part ? ' (รอบนี้ยังไม่จบ)' : ''}`);
    const r = await period(p, files, B, N.baseW(w.d0, w.d1));
    old[p] = { p, d0: w.d0, d1: w.d1, ...(w.part ? { part: 1 } : {}), n: ids.length, last, grids: Object.keys(files).sort(), sig: sg, at: today, bat, ...r };
    changed = true; save();
  }
  if (!ONLY) {
    for (const p of Object.keys(old)) if (!ps.includes(p)) { delete old[p]; changed = true }
    for (const d of fs.readdirSync(DIR)) if (/^\d{6}[ab]$/.test(d) && !old[d]) fs.rmSync(path.join(DIR, d), { recursive: true, force: true });
  }
  if (changed) { save(); console.log('บันทึก', path.relative(ROOT, IDX)) } else console.log('ไม่มีรอบใหม่');
})().catch(e => { console.error('ผิดพลาด:', e.stack || e); process.exit(1) });
