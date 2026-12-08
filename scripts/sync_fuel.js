// แหล่งเชื้อเพลิง (SAVI) รายเดือนจากระบบ "ตามรอยเผา" (tamroypao.hii.or.th) เฉพาะในแนวเขตกลุ่มป่า → ไทล์ภาพ PNG + สถิติไร่
//  + เดือนที่ตามรอยเผาไม่มี (หยุดเผยแพร่หลัง ม.ค. 69) คำนวณเองจาก Sentinel-2 ด้วยสูตรเดียวกัน (scripts/lib/s2.js — ตรวจเทียบไฟล์ ม.ค. 69 ระดับตรง 99%)
// ใช้: node scripts/sync_fuel.js [--redo] [--max <จำนวนเดือน S2 ต่อรอบ, 2>] [--budget <นาที, 30>] [--month YYYYMM] [--grids 47PQS,...] [--no-hii] [--out <โฟลเดอร์ทดลอง>]
//  - เดือนปัจจุบัน (ยังไม่จบ) ทำจากภาพถึงวันนี้ ติด part:1 · คำนวณใหม่เมื่อมีภาพใหม่และห่างรอบก่อน ≥ PART_DAYS วัน · เดือนจบแล้วคำนวณใหม่เมื่อรายการภาพเปลี่ยน
//  - ตามรอยเผามีเดือนใด ใช้ของตามรอยเผาเดือนนั้น (src: 'hii') · ที่เหลือ src: 's2'
//  - ต้นทาง: https://tamroypao.hii.or.th/product/SAVI2/<ปี>/SAVI_<กริด>_20M_<YYYYMM>.tif (GeoTIFF รายกริด UTM 20 ม., ~68 MB/ไฟล์)
//    ค่า = SAVI × 10000 (ดัชนีพืชพรรณปรับค่าดิน) · -9999 และ 32767 = ไม่มีข้อมูล (เช่น เมฆ)
//    ระบบตามรอยเผาจัดระดับทุก 1000: 1000 = สูงมาก (Very High) … 10000 = ต่ำมาก (Very Low) — ค่า SAVI ต่ำ (พืชพรรณโปร่ง/แห้ง) = ระดับเชื้อเพลิงสูง
//    หน้านี้ใช้ระดับ 1–10 = floor(ค่า/1000) (ต่ำกว่า 1000 นับเป็น 1, ตั้งแต่ 10000 นับเป็น 10)
//  - ไทล์ data/fuel/<YYYYMM>/<z>/<x>/<y>.png ซูม 8–12 (ซูม 12 ≈ 37 ม./พิกเซล) วาดเฉพาะในพื้นที่อนุรักษ์/พื้นที่รับผิดชอบสถานีฯ + พื้นที่เฝ้าระวังพิเศษ
//    ซูม 12 สุ่มค่าจาก 20 ม. ที่กลางพิกเซล · ซูมต่ำกว่าใช้ค่าที่พบบ่อยสุดของ 2×2 พิกเซลจากซูมถัดไป
//  - data/fuel/index.json: months[] = { m, grids, sig, tiles: {z: ["x_y", …]}, s: {"ar|st": [ไร่ ระดับ 1–10]}, wa: {พื้นที่เฝ้าระวังพิเศษ: [ไร่]} } (คิดจาก 20 ม. ไม่นับซ้ำส่วนกริดซ้อน)
//  - เก็บ KEEP เดือนล่าสุด + เดือนล่าสุดของตามรอยเผาแม้เก่ากว่า (ไทล์ ~ไม่กี่ MB/เดือน) · ทำซ้ำเมื่อขนาด/เวลาไฟล์ต้นทางเปลี่ยน
const fs = require('fs'), path = require('path');
const { readTiff, utmToLL, llToUTM } = require('./lib/tiff');
const { SRC, GRIDS, RAI, writeSafe, get, listing, ARN, STN, isWA, rasterize, gridCenter, owner } = require('./lib/tamroypao');
const { GEO, WATCH } = require('./lib/area');
const { palettePNG } = require('./lib/png');
const S2 = require('./lib/s2');
const crypto = require('crypto');

const AV = process.argv, arg = (k, d) => { const i = AV.indexOf(k); return i > 0 ? AV[i + 1] : d };
const ROOT = path.join(__dirname, '..'), DIR = arg('--out', '') ? path.resolve(arg('--out')) : path.join(ROOT, 'data', 'fuel'), IDX = path.join(DIR, 'index.json');
const REDO = AV.includes('--redo'), KEEP = 6, ZMAX = 12, ZMIN = 8, PART_DAYS = 2, MAXS2 = +arg('--max', 2), BUDGET = +arg('--budget', 30) * 6e4,
  ONLY = arg('--month', ''), GSEL = arg('--grids', '') ? arg('--grids').split(',') : GRIDS, NOHII = AV.includes('--no-hii');
// สีตามระบบตามรอยเผา (สูงมาก แดง → ต่ำมาก เขียวเข้ม) ไล่ 10 ระดับ · ลำดับ 0 = โปร่งใส
const PAL = ['#000000', '#e10000', '#e13f00', '#e17d00', '#f0af00', '#ffe100', '#80e150', '#00e100', '#00b400', '#008200', '#005000'];
const lvl = v => v < 0 || v >= 32000 ? 0 : Math.min(10, Math.max(1, Math.floor(v / 1000)));

// กรอบแนวเขต + พื้นที่เฝ้าระวังพิเศษ (ป้ายท้าย STN — วาดบนไทล์ แต่ยอด s ไม่รวม ดู wa) และช่วงไทล์ซูม 12
const BB = [...GEO.cons.features, ...GEO.resp.features, ...WATCH.map(a => ({ geometry: { coordinates: a.c } }))].reduce((b, f) => { f.geometry.coordinates.forEach(p => p[0].forEach(([x, y]) => { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y) })); return b }, [1e9, 1e9, -1e9, -1e9]);
const lon2t = (lo, z) => (lo + 180) / 360 * 2 ** z, lat2t = (la, z) => (1 - Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / Math.PI) / 2 * 2 ** z;
const t2lon = (x, z) => x / 2 ** z * 360 - 180, t2lat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI;

async function scan() {
  const per = {};
  for (const y of listing(await get(SRC + 'SAVI2/')).filter(r => /\/SAVI2\/\d{4}\/$/.test(r.href))) {
    const u = new URL(y.href, SRC).href;
    for (const f of listing(await get(u))) {
      const k = f.href.match(/SAVI_(\w{5})_20M_(\d{6})\.tif$/);
      if (k && GRIDS.includes(k[1])) (per[k[2]] = per[k[2]] || {})[k[1]] = { url: new URL(f.href, u).href, s: f.size, m: f.mod };
    }
  }
  return per;
}

async function month(m, files) {
  const t0 = Date.now(), gs = Object.keys(files).sort(), cen = gs.map(g => gridCenter(g));
  // ผืนภาพซูม 12 ครอบแนวเขต: ลำดับกริดเจ้าของต่อพิกเซล (กริดที่ศูนย์กลางใกล้สุด) แล้วเติมระดับทีละกริด
  const tx0 = Math.floor(lon2t(BB[0], ZMAX)), tx1 = Math.floor(lon2t(BB[2], ZMAX)), ty0 = Math.floor(lat2t(BB[3], ZMAX)), ty1 = Math.floor(lat2t(BB[1], ZMAX));
  const W = (tx1 - tx0 + 1) * 256, H = (ty1 - ty0 + 1) * 256, cv = new Uint8Array(W * H), own = new Uint8Array(W * H);
  const LON = Float64Array.from({ length: W }, (_, i) => t2lon(tx0 + (i + .5) / 256, ZMAX)), LAT = Float64Array.from({ length: H }, (_, j) => t2lat(ty0 + (j + .5) / 256, ZMAX));
  const gl = gs.map((g, i) => [i, cen[i]]);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) own[j * W + i] = owner(LON[i], LAT[j], gl);
  const S = {};
  for (const [gi, g] of gs.entries()) {
    const t = files[g].load ? await files[g].load(gs.map(k => [k, cen[gs.indexOf(k)]])) : readTiff(await get(files[g].url, true));
    const zone = t.epsg - 32600, b = t.band(0), M = t.M || rasterize(t, zone), gg = gs.map(k => [k, cen[gs.indexOf(k)]]);
    // สถิติไร่จากพิกเซล 20 ม. (เฉพาะส่วนที่กริดนี้เป็นเจ้าของ)
    for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
      const i = y * t.w + x, a = M.ar[i], s = M.st[i];
      if (!(a || s)) continue;
      const l = lvl(b[i]); if (!l) continue;
      const [lo, la] = utmToLL(t.x0 + (x + .5) * t.px[0], t.y0 - (y + .5) * t.px[1], zone);
      if (owner(lo, la, gg) !== g) continue;
      const K = isWA(STN[s]) ? '~' + STN[s] : a + '|' + s; (S[K] = S[K] || new Array(10).fill(0))[l - 1] += RAI;
    }
    // พิกเซลซูม 12 ที่กริดนี้เป็นเจ้าของ → ค่าจากพิกเซล 20 ม. ที่ตรงกลาง
    let n = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i; if (own[k] !== gi) continue;
      const [E, N] = llToUTM(LON[i], LAT[j], zone), x = Math.floor((E - t.x0) / t.px[0]), y = Math.floor((t.y0 - N) / t.px[1]);
      if (x < 0 || y < 0 || x >= t.w || y >= t.h) continue;
      const q = y * t.w + x; if (!(M.ar[q] || M.st[q])) continue;
      const l = lvl(b[q]); if (l) { cv[k] = l; n++ }
    }
    console.log(`  ${m} ${g}: ${n.toLocaleString()} พิกเซลบนไทล์`);
  }
  // เขียนไทล์ทุกซูม (ซูมต่ำ = ค่าที่พบบ่อยสุดของ 2×2)
  const out = path.join(DIR, m); fs.rmSync(out, { recursive: true, force: true });
  const tiles = {}, A = PAL.map((_, i) => i ? 255 : 0);
  let L = { z: ZMAX, x0: tx0, y0: ty0, W, H, px: cv }, bytes = 0;
  for (; ;) {
    const nx = L.W / 256, ny = L.H / 256, list = tiles[L.z] = [];
    for (let ty = 0; ty < ny; ty++) for (let tx = 0; tx < nx; tx++) {
      const p = new Uint8Array(65536); let any = false;
      for (let y = 0; y < 256; y++) { const r = L.px.subarray((ty * 256 + y) * L.W + tx * 256, (ty * 256 + y) * L.W + tx * 256 + 256); p.set(r, y * 256); if (!any && r.some(v => v)) any = true }
      if (!any) continue;
      const d = path.join(out, String(L.z), String(L.x0 + tx)); fs.mkdirSync(d, { recursive: true });
      const png = palettePNG(256, 256, p, PAL, A); fs.writeFileSync(path.join(d, (L.y0 + ty) + '.png'), png); bytes += png.length;
      list.push((L.x0 + tx) + '_' + (L.y0 + ty));
    }
    if (L.z === ZMIN) break;
    // ซูมถัดลง: จัดให้ตรงขอบไทล์ (ต้นทางอาจเริ่มที่ไทล์เลขคี่)
    const x0 = L.x0 >> 1, y0 = L.y0 >> 1, ox = (L.x0 - x0 * 2) * 256, oy = (L.y0 - y0 * 2) * 256;
    const W2 = (((L.x0 + nx - 1) >> 1) - x0 + 1) * 256, H2 = (((L.y0 + ny - 1) >> 1) - y0 + 1) * 256, px = new Uint8Array(W2 * H2), c = new Uint8Array(11);
    for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) {
      c.fill(0); let best = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const sx = i * 2 + dx - ox, sy = j * 2 + dy - oy; if (sx < 0 || sy < 0 || sx >= L.W || sy >= L.H) continue;
        const v = L.px[sy * L.W + sx]; if (v && ++c[v] > c[best]) best = v;
      }
      px[j * W2 + i] = best;
    }
    L = { z: L.z - 1, x0, y0, W: W2, H: H2, px };
  }
  console.log(`${m}: ${Object.values(tiles).reduce((s, l) => s + l.length, 0)} ไทล์ ${(bytes / 1048576).toFixed(1)} MB · ${((Date.now() - t0) / 1000).toFixed(0)} วิ`);
  // s = ยอดของกลุ่มป่า · wa = {ชื่อป้ายพื้นที่เฝ้าระวังพิเศษ: [ไร่ระดับ 1–10]} (ไม่รวมในยอด)
  const E = Object.entries(S).map(([k, a]) => [k, a.map(Math.round)]);
  return { tiles, s: Object.fromEntries(E.filter(([k]) => k[0] !== '~')), wa: Object.fromEntries(E.filter(([k]) => k[0] === '~').map(([k, a]) => [k.slice(1), a])) };
}

// Sentinel-2: ตัวโหลดของกริด g ในเดือน m (ภาพ sc) — อ่านเฉพาะแผ่น 512×512 ที่มีพิกเซลในแนวเขตซึ่งกริดนี้เป็นเจ้าของ
function s2Loader(g, sc) {
  return async gg => {
    const t0 = Date.now(), info = await S2.gridInfo(sc[0]), zone = info.epsg - 32600, M = rasterize(info, zone), nd = new Uint8Array(S2.NB * S2.NB);
    for (let y = 0; y < info.h; y += 4) for (let x = 0; x < info.w; x += 4) {
      const q = y * info.w + x, k = Math.floor(y / S2.TB) * S2.NB + Math.floor(x / S2.TB);
      if (nd[k] || !(M.ar[q] || M.st[q])) continue;
      const [lo, la] = utmToLL(info.x0 + (x + .5) * 20, info.y0 - (y + .5) * 20, zone);
      if (owner(lo, la, gg) === g) nd[k] = 1;
    }
    const { C, st, jobs } = await S2.composite(sc, (bx, by) => nd[by * S2.NB + bx], { conc: 12, log: console.log });
    console.log(`    ${g}: ภาพ ${sc.length} · แผ่น ${jobs} (ใช้ ${st.tiles} ข้ามเพราะเมฆ ${st.skip}) · ${((Date.now() - t0) / 1000).toFixed(0)} วิ`);
    return { ...S2.asTiff(info, C), M };
  };
}
const ym = d => d.toISOString().slice(0, 7).replace('-', ''), mEnd = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(4, 6), 0)).toISOString().slice(0, 10);

(async () => {
  const T0 = Date.now();
  fs.mkdirSync(DIR, { recursive: true });
  let idx = { months: [] };
  try { idx = JSON.parse(fs.readFileSync(IDX, 'utf8')) } catch (e) {}
  const old = Object.fromEntries((idx.months || []).map(x => [x.m, x]));
  // เดือนที่เก็บ = KEEP เดือนปฏิทินล่าสุดถึงเดือนปัจจุบัน (เวลาไทย)
  const bkk = new Date(Date.now() + 7 * 36e5), today = bkk.toISOString().slice(0, 10), cur = ym(bkk);
  const ms = Array.from({ length: KEEP }, (_, k) => ym(new Date(Date.UTC(bkk.getUTCFullYear(), bkk.getUTCMonth() - KEEP + 1 + k, 1))));
  // ตามรอยเผา (ต้นทางล่มไม่เป็นไร — ใช้ Sentinel-2 ต่อ)
  let per = {}, hiiOk = false;
  if (!NOHII) try { per = await scan(); hiiOk = true } catch (e) { console.log('อ่านสารบัญตามรอยเผาไม่ได้:', e.message) }
  const sig = o => Object.keys(o).sort().map(g => `${g}:${o[g].s}:${o[g].m}`).join('|');
  // เดือนล่าสุดที่ตามรอยเผาเผยแพร่ เก็บไว้ให้เลือกเสมอแม้เก่ากว่า KEEP (ผู้ใช้สั่ง 8 ธ.ค. 69) · ต้นทางออกเดือนใหม่เมื่อใดก็แทนเดือนเดิม
  const HL = Object.keys(per).sort().at(-1) || idx.srcLatest || null;
  if (HL && !ms.includes(HL)) ms.unshift(HL);
  console.log(`ตามรอยเผา SAVI: ${Object.keys(per).length} เดือน (ล่าสุด ${HL || '–'}) · เดือนที่เก็บ ${ms.join(' ')}`);
  let changed = false, nS2 = 0;
  // บันทึกหลังทำเสร็จแต่ละเดือน — ขั้นใน workflow หมดเวลากลางทางก็ยังได้เดือนที่เสร็จแล้ว
  const save = () => writeSafe(IDX, JSON.stringify({ v: 1, src: 'ตามรอยเผา (tamroypao.hii.or.th) SAVI + คำนวณเองจาก Sentinel-2 (Earth Search sentinel-2-c1-l2a) สูตรเดียวกัน', zmin: ZMIN, zmax: ZMAX, pal: PAL, ar: ARN, st: STN, upd: new Date().toISOString(), checked: hiiOk ? today : idx.checked, srcLatest: Object.keys(per).sort().at(-1) || idx.srcLatest || null, months: Object.values(old).filter(x => ONLY || ms.includes(x.m)).sort((a, b) => a.m < b.m ? -1 : 1) }));
  for (const m of ONLY ? [ONLY] : ms.slice().reverse()) {
    if (Date.now() - T0 > BUDGET) { console.log('หมดเวลาที่ตั้งไว้ — เดือนที่เหลือทำรอบถัดไป'); break }
    if (per[m]) {
      if (!REDO && old[m] && old[m].sig === sig(per[m])) continue;
      old[m] = { m, src: 'hii', grids: Object.keys(per[m]).sort(), sig: sig(per[m]), ...(await month(m, per[m])) }; changed = true; save(); continue;
    }
    // Sentinel-2 (เดือนตามรอยเผาที่อยู่นอกช่วง KEEP: ต้นทางล่มรอบนี้ก็คงของเดิม ไม่คำนวณ S2 แทน)
    if (m === HL && !per[m]) continue;
    const d1 = m === cur ? today : mEnd(m), files = {}, ids = [];
    let last = '';
    for (const g of GSEL) {
      const sc = (await S2.search(g, m.slice(0, 4) + '-' + m.slice(4) + '-01', d1)).filter(x => x.cc == null || x.cc < 95);
      if (sc.length) { files[g] = { load: s2Loader(g, sc) }; ids.push(...sc.map(x => x.id)); last = sc.reduce((a, x) => x.dt > a ? x.dt : a, last) }
    }
    if (!ids.length) { console.log(`${m}: ยังไม่มีภาพ Sentinel-2`); continue }
    const sg = 's2:' + ids.length + ':' + crypto.createHash('md5').update(ids.sort().join(',')).digest('hex').slice(0, 12), part = m === cur, o = old[m];
    const age = o && o.at ? (Date.parse(today) - Date.parse(o.at)) / 864e5 : 1e9;
    const need = REDO || !o || o.src !== 's2' || (o.sig !== sg && (!part || age >= PART_DAYS));
    if (!need) {
      if (o.part && !part) { delete o.part; changed = true }   /* จบเดือนแล้วแต่ไม่มีภาพเพิ่ม */
      continue;
    }
    if (nS2 >= MAXS2) { console.log(`${m}: รอรอบถัดไป (ทำได้ ${MAXS2} เดือนต่อรอบ)`); continue }
    nS2++;
    console.log(`${m}: Sentinel-2 ${ids.length} ภาพ ${Object.keys(files).length} กริด ถึง ${last}${part ? ' (เดือนนี้ยังไม่จบ)' : ''}`);
    const r = await month(m, files);
    old[m] = { m, src: 's2', grids: Object.keys(files).sort(), sig: sg, n: ids.length, d1: last, at: today, ...(part ? { part: 1 } : {}), ...r }; changed = true; save();
  }
  // ลบเดือนที่เกิน KEEP (ยกเว้นเดือนล่าสุดของตามรอยเผา HL)
  if (!ONLY) {
    for (const m of Object.keys(old)) if (!ms.includes(m)) { delete old[m]; changed = true }
    for (const d of fs.readdirSync(DIR)) if (/^\d{6}$/.test(d) && !old[d]) fs.rmSync(path.join(DIR, d), { recursive: true, force: true });   /* รวมโฟลเดอร์ค้างจากรอบที่หมดเวลา */
  }
  // A6: checked = วันที่ (เวลาไทย) ที่ตรวจต้นทางล่าสุด · srcLatest = เดือนล่าสุดที่ตามรอยเผามี — เขียนทุกรอบแต่เฉพาะเมื่อค่าเปลี่ยน (วันละครั้ง, ไม่ commit เปล่าทุกรอบ)
  const checked = today, srcLatest = Object.keys(per).sort().at(-1) || idx.srcLatest || null;
  if (!changed) {
    if (hiiOk && (idx.checked !== checked || idx.srcLatest !== srcLatest)) { writeSafe(IDX, JSON.stringify({ ...idx, checked, srcLatest })); console.log('บันทึกวันที่ตรวจต้นทาง', checked, '· ล่าสุด', srcLatest) }
    return;
  }
  save();
  console.log('บันทึก data/fuel/index.json');
})().catch(e => { console.error('ผิดพลาด:', e.stack || e); process.exit(1) });
