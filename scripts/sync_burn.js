// เก็บพื้นที่เผาไหม้จากระบบ "ตามรอยเผา" (tamroypao.hii.or.th, สสน. + ม.เกษตรศาสตร์) เฉพาะในแนวเขตกลุ่มป่า
// ใช้: node scripts/sync_burn.js [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--redo] [--only b4|c] [--grid 47PQR] [--ob]
//  --grid G = ทำเฉพาะกริด G ของรอบที่มีอยู่แล้ว แล้วรวมเข้ากับไฟล์รอบเดิม (กริดอื่นคงเดิม, ยอดคิดใหม่จากแถวพิกเซล) — ใช้เติมพื้นที่ใหม่โดยไม่ดาวน์โหลดทุกกริด
//  - ต้นทาง: https://tamroypao.hii.or.th/product/<ผลิตภัณฑ์>/<ปี>/[<เดือน>/]BURNSCAR_<กริด>_20M_<ช่วง>_<ผลิตภัณฑ์>.tif
//    GeoTIFF รายกริด Sentinel-2 (~110×110 กม., UTM, 20 ม./พิกเซล, LZW, int16)
//    ชุด b4 = B4 ราย 7 วัน: แบนด์ 1 = จำนวนครั้งที่ตรวจพบรอยเผาไหม้ในรอบ (แบนด์ 2 = จำนวนภาพที่ผ่าน)
//      ปี 2025 รอบละ 15 วัน, ตั้งแต่ 2026 รอบละ 7 วัน · ออกช้ากว่าวันสุดท้ายของรอบ ~9 วัน · มีตั้งแต่ 1 ม.ค. 2025
//    ชุด c = แยกประเภทพื้นที่: B2F/B2A รายเดือน (YYYYMM) และ B3F/B3A รายฤดูฝุ่น ธ.ค.–เม.ย. (YYYY12_YYYY+104)
//      F: 6000 = ป่าไม้ตามกฎหมาย · A: 1101 ข้าว, 1203 อ้อย, 1202 ข้าวโพด, 1201 พืชผสม (ป่ากับเกษตรไม่ซ้อนกัน) → ค่า 1–5 ตาม CLS
//      มีตั้งแต่ ธ.ค. 2023 (บางเดือนช่วงฤดูฝนไม่มี)
//  - กริดที่ทับแนวเขต: 47PQR 47PQS 47PRR 47PRS 48PTA 48PTB 48PUA — กริดซ้อนกันตามขอบ จึงให้แต่ละพิกเซลเป็นของกริดที่ศูนย์กลางใกล้ที่สุด (ไม่นับซ้ำ)
//  - เก็บเฉพาะพิกเซลเผาไหม้ที่อยู่ในพื้นที่อนุรักษ์/พื้นที่รับผิดชอบสถานีฯ (GEO ใน index.html เหมือนจุดความร้อน)
//    + พื้นที่เฝ้าระวังพิเศษ (wdata, ป้ายท้าย st[] — ผู้ใช้ขอ 19 พ.ย. 69) ซึ่ง**ไม่นับ**ใน rai/ar/st/c ของรอบ แต่แยกไว้ที่ wa {ชื่อป้าย: ไร่}
//  - ผลลัพธ์: data/burn/index.json (periods = b4, cls = c: รายการรอบ + พื้นที่ไร่ แยกพื้นที่อนุรักษ์/สถานีฯ/ประเภท)
//    และ data/burn/<b4|c>/<รอบ>.json แถวพิกเซลแบบ run-length ต่อกริด: r = [dy, dx, ยาว, ค่า, ar, st, …]
//    (dy = แถวห่างจากรันก่อน, dx = คอลัมน์ห่างจากท้ายรันก่อนถ้าแถวเดียวกัน ไม่งั้นนับจาก 0,
//    ค่า = b4: จำนวนครั้งที่ตรวจพบ (สูงสุด 9) / c: ประเภท 1–5 ตาม CLS, ar/st = ลำดับใน index.json ar[]/st[] — หน้าเว็บใช้คิดพื้นที่แบบไม่นับซ้ำ และตัดดงใหญ่ตามปุ่ม)
//  - รอบที่ประมวลผลแล้วจะทำซ้ำเมื่อขนาด/เวลาไฟล์ต้นทางเปลี่ยน หรือมีกริดเพิ่ม
//  - ob ของรอบ b4 = {ลำดับพื้นที่อนุรักษ์: % พื้นที่ที่มีภาพใช้ได้อย่างน้อย 1 ภาพ} จากแบนด์ 2 (1 ม.ค. 70) — พื้นที่ที่ไม่มีภาพ (เมฆ/ดาวเทียมไม่ผ่าน) ได้ 0 ไร่ทั้งที่อาจไหม้
//    --ob = เติมเฉพาะ ob ให้รอบเดิมที่ยังไม่มี (ใช้กับ --from) ไม่แตะยอด/แถวพิกเซล
//  - จบแล้วสร้าง data/burn/rep.json (พื้นที่เผาซ้ำซาก) ใหม่ด้วย scripts/burn_rep.js
const fs = require('fs'), path = require('path');
const { readTiff, utmToLL, llToUTM } = require('./lib/tiff');
const { GEO } = require('./lib/area');
const { SRC, GRIDS, RAI, writeSafe, get, listing, ARN, STN, isWA, rasterize, gridCenter, owner } = require('./lib/tamroypao');

const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'data', 'burn'), IDX = path.join(DIR, 'index.json');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null };
const FROM = (arg('--from') || '').replace(/-/g, ''), TO = (arg('--to') || '9999').replace(/-/g, ''), REDO = process.argv.includes('--redo'), ONLY = arg('--only'), GRID = arg('--grid');
if (GRID && !GRIDS.includes(GRID)) throw new Error('--grid ต้องเป็นหนึ่งใน ' + GRIDS.join(' '));
// ประเภทพื้นที่ของชุด c (ลำดับ = ค่าในไฟล์ เริ่ม 1)
const CLS = ['ป่าไม้', 'ข้าว', 'อ้อย', 'ข้าวโพด', 'พืชผสม'], ACODE = { 1101: 2, 1203: 3, 1202: 4, 1201: 5 };
const SETS = {
  b4: { idx: 'periods', prods: ['B4'], from: '20250101', re: /BURNSCAR_(\w{5})_20M_(\d{8})_(\d{8})_(B4)\.tif$/, val: () => v => v > 0 ? Math.min(v, 9) : 0 },
  c: { idx: 'cls', prods: ['B2F', 'B2A', 'B3F', 'B3A'], from: '202312', re: /BURNSCAR_(\w{5})_20M_(\d{6})(?:_(\d{6}))?_(B[23][FA])\.tif$/,
    val: p => /F$/.test(p) ? v => v === 6000 ? 1 : 0 : v => ACODE[v] || 0 },
};

// --- รายการไฟล์ต้นทาง จัดกลุ่มตามรอบ: per[รอบ][กริด] = [{url, s, m, prod}] (ชุด c มีไฟล์ป่า + เกษตร) ---
// โฟลเดอร์ปี → (B4 มีโฟลเดอร์เดือนอีกชั้น) → ไฟล์
async function scan(S) {
  const per = {}, from = FROM || S.from;
  const walk = async (u, depth) => {
    for (const f of listing(await get(u))) {
      const url = new URL(f.href, u).href;
      if (/\/\d{2}(\d{2})?\/$/.test(f.href)) { if (url.length > u.length && depth < 2) await walk(url, depth + 1); continue }
      const k = f.href.match(S.re);
      if (!k || !GRIDS.includes(k[1]) || k[2] < from.slice(0, k[2].length) || k[2] > TO.slice(0, k[2].length)) continue;
      const p = k[3] ? k[2] + '_' + k[3] : k[2];
      ((per[p] = per[p] || {})[k[1]] = per[p][k[1]] || []).push({ url, s: f.size, m: f.mod, prod: k[4] });
    }
  };
  for (const pr of S.prods) await walk(SRC + pr + '/', 0);
  return per;
}


// ช่วงวันที่ของรอบ (YYYYMMDD) — b4: เริ่ม_สิ้นสุด · c: YYYYMM หรือ YYYYMM_YYYYMM
const lastDay = ym => ym + String(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(4, 6), 0)).getUTCDate());
const span = p => p.length === 17 ? [p.slice(0, 8), p.slice(9)] : p.length === 6 ? [p + '01', lastDay(p)] : [p.slice(0, 6) + '01', lastDay(p.slice(7))];

// A6: checked = วันที่ (เวลาไทย) ที่ตรวจต้นทางล่าสุด · srcLatest[ชุด] = รอบล่าสุดที่ต้นทางมี — เขียนเฉพาะเมื่อค่าเปลี่ยน (กัน commit เปล่าทุกรอบ sync)
function mark(key, lat) {
  let o; try { o = JSON.parse(fs.readFileSync(IDX, 'utf8')) } catch (e) { return }
  const checked = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10), sl = { ...(o.srcLatest || {}) };
  if (lat) sl[key] = lat;
  if (o.checked === checked && JSON.stringify(sl) === JSON.stringify(o.srcLatest || {})) return;
  o.checked = checked; o.srcLatest = sl; writeSafe(IDX, JSON.stringify(o));
}

// ยอดของรอบจากแถวพิกเซลทุกกริด: n/ar/st/c = กลุ่มป่า (ไม่รวมพื้นที่เฝ้าระวังพิเศษ) · wa = {ชื่อป้าย: ไร่} ของพื้นที่เฝ้าระวังพิเศษ
function tally(G) {
  const T = { n: 0, ar: new Float64Array(ARN.length), st: new Float64Array(STN.length), c: new Float64Array(CLS.length + 1), wa: {} };
  for (const g in G) {
    const r = G[g].r;
    for (let i = 0; i < r.length; i += 6) {
      const n = r[i + 2], v = r[i + 3], a = r[i + 4], s = r[i + 5];
      if (isWA(STN[s])) { T.wa[STN[s]] = (T.wa[STN[s]] || 0) + n * RAI; continue }
      T.n += n; T.ar[a] += n * RAI; T.st[s] += n * RAI; T.c[v] += n * RAI;
    }
  }
  return T;
}

// สัดส่วนพื้นที่ที่มีภาพของรอบ: นับพิกเซลของแต่ละพื้นที่อนุรักษ์ที่แบนด์ 2 > 0 (เฉพาะกริดเจ้าของพิกเซล) ÷ พื้นที่จากแนวเขต (กริดที่ต้นทางไม่ได้ออก = ไม่มีภาพ)
const AREA_PX = (() => {
  const A = r => Math.abs(r.reduce((a, c, i) => { const p = llToUTM(c[0], c[1], 47), q = llToUTM(...r[(i + 1) % r.length], 47); return a + p[0] * q[1] - q[0] * p[1] }, 0) / 2);
  return [0, ...GEO.cons.features.map(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).reduce((a, p) => a + A(p[0]) - p.slice(1).reduce((b, h) => b + A(h), 0), 0) / 400)];
})();
const OWN = {};
function seen(t, g, M, grids, out) {
  if (t.spp < 2) return;
  out.ok = 1;
  const q = t.band(1), zone = t.epsg - 32600, k = g + '|' + grids.join(), gs = grids.map(x => [x, gridCenter(x)]);
  if (!OWN[k]) { const L = []; for (let i = 0; i < M.ar.length; i++) if (M.ar[i]) { const [lo, la] = utmToLL(t.x0 + (i % t.w + 0.5) * t.px[0], t.y0 - (Math.floor(i / t.w) + 0.5) * t.px[1], zone); if (owner(lo, la, gs) === g) L.push(i) } OWN[k] = Uint32Array.from(L) }
  for (const i of OWN[k]) if (q[i] > 0) out[M.ar[i]] = (out[M.ar[i]] || 0) + 1;
}
const obPct = o => !o || !o.ok ? undefined : Object.fromEntries(ARN.map((_, a) => a).slice(1).map(a => [a, Math.min(100, Math.round((o[a] || 0) / AREA_PX[a] * 100))]));
async function fillOb() {
  const per = await scan(SETS.b4), idx0 = JSON.parse(fs.readFileSync(IDX, 'utf8')), todo = idx0.periods.filter(p => !p.ob && per[p.p]).map(p => p.p), res = {};
  for (const g of GRIDS) {
    let M = null; const ps = todo.filter(p => per[p][g]), bufs = ps.map(() => null);
    for (let i = 0; i < ps.length; i++) {
      for (let j = i; j < Math.min(i + 3, ps.length); j++) bufs[j] = bufs[j] || get(per[ps[j]][g][0].url, true);
      const t = readTiff(await bufs[i]); bufs[i] = 1;
      if (!M || M.w !== t.w || M.x0 !== t.x0 || M.y0 !== t.y0) M = { ...rasterize(t, t.epsg - 32600), w: t.w, x0: t.x0, y0: t.y0 };
      seen(t, g, M, Object.keys(per[ps[i]]).sort(), res[ps[i]] = res[ps[i]] || {});
    }
    for (const k in OWN) delete OWN[k];
    console.log('ob', g, ps.length, 'รอบ');
  }
  const o = JSON.parse(fs.readFileSync(IDX, 'utf8'));
  o.periods.forEach(p => { if (res[p.p]) p.ob = obPct(res[p.p]) }); o.upd = new Date().toISOString();
  writeSafe(IDX, JSON.stringify(o));
  todo.forEach(p => console.log(p, JSON.stringify(obPct(res[p]))));
}

async function run(key) {
  const S = SETS[key];
  fs.mkdirSync(path.join(DIR, key), { recursive: true });
  let idx = { v: 1, src: 'ตามรอยเผา (tamroypao.hii.or.th)', ar: ARN, st: STN, cn: CLS, periods: [], cls: [] };
  try { const o = JSON.parse(fs.readFileSync(IDX, 'utf8')); idx = { ...idx, periods: o.periods || [], cls: o.cls || [] } } catch (e) {}
  const per = await scan(S), old = Object.fromEntries(idx[S.idx].map(p => [p.p, p]));
  const sig = o => Object.keys(o).sort().map(g => o[g].map(f => `${g}:${f.s}:${f.m}`).sort().join('|')).join('|');
  const todo = Object.keys(per).sort().filter(p => GRID ? old[p] && per[p][GRID] : REDO || !old[p] || old[p].sig !== sig(per[p]));
  console.log(`ตามรอยเผา ${key}: ${Object.keys(per).length} รอบ · ต้องประมวลผล ${todo.length} รอบ`);
  const lat = Object.keys(per).sort().at(-1) || null;
  if (!todo.length) { mark(key, lat); return }
  // วนทีละกริด (สร้างแนวเขตครั้งเดียวต่อกริด) แล้วค่อยรวมผลรายรอบ
  const res = Object.fromEntries(todo.map(p => [p, { g: {}, ob: {} }]));
  const cen = Object.fromEntries(GRIDS.map(g => [g, gridCenter(g)]));
  for (const g of GRID ? [GRID] : GRIDS) {
    const ps = todo.filter(p => per[p][g]);
    if (!ps.length) continue;
    let M = null, t0 = Date.now();
    for (const p of ps) {
      let t = null, vals = null;
      for (const f of per[p][g]) {
        const u = readTiff(await get(f.url, true)), b = u.band(0), V = S.val(f.prod);
        if (u.epsg < 32601 || u.epsg > 32660) throw new Error(g + ': ไม่ใช่ UTM เหนือ (EPSG ' + u.epsg + ')');
        if (t && (u.w !== t.w || u.x0 !== t.x0 || u.y0 !== t.y0)) throw new Error(g + ' ' + p + ': ไฟล์ในกริดเดียวกันขนาดไม่ตรงกัน');
        t = t || u; vals = vals || new Uint8Array(u.w * u.h);
        for (let i = 0; i < b.length; i++) { const v = V(b[i]); if (v) vals[i] = v }
      }
      const zone = t.epsg - 32600;
      if (!M || M.w !== t.w || M.x0 !== t.x0 || M.y0 !== t.y0) M = { ...rasterize(t, zone), w: t.w, x0: t.x0, y0: t.y0 };
      const gs = Object.keys(per[p]).map(k => [k, cen[k]]), R = res[p], r = [];
      let ly = 0, le = 0;
      for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
        const i = y * t.w + x, c = vals[i];
        if (!c || !(M.ar[i] || M.st[i])) continue;
        const [lon, lat] = utmToLL(t.x0 + (x + 0.5) * t.px[0], t.y0 - (y + 0.5) * t.px[1], zone);
        if (owner(lon, lat, gs) !== g) continue;
        const a = M.ar[i], s = M.st[i];
        // ต่อรันเดิมถ้าเป็นพิกเซลถัดไปที่ค่า/พื้นที่อนุรักษ์/สถานีฯ เดียวกัน
        const n = r.length;
        if (n && y === ly && x === le && r[n - 3] === c && r[n - 2] === a && r[n - 1] === s) { r[n - 4]++; le++; continue }
        r.push(y - ly, y === ly && n ? x - le : x, 1, c, a, s); ly = y; le = x + 1;
      }
      if (key === 'b4') seen(t, g, M, Object.keys(per[p]).sort(), R.ob);
      if (r.length) R.g[g] = { z: zone, x0: t.x0, y0: t.y0, px: t.px[0], r };
      console.log(`  ${g} ${p}: ${(r.length / 6) | 0} รัน`);
    }
    console.log(`${g}: ${ps.length} รอบ ${((Date.now() - t0) / 1000).toFixed(0)} วิ`);
  }
  for (const p of todo) {
    const F = path.join(DIR, key, p + '.json'), rnd = a => Object.fromEntries([...a].map((v, i) => [i, Math.round(v)]).filter(([, v]) => v > 0)), [d0, d1] = span(p);
    let G = res[p].g;
    if (GRID) { let o = {}; try { o = JSON.parse(fs.readFileSync(F, 'utf8')) } catch (e) {} G = { ...(o.g || {}) }; delete G[GRID]; if (res[p].g[GRID]) G[GRID] = res[p].g[GRID] }
    const T = tally(G);
    writeSafe(F, JSON.stringify({ p, g: G }));
    old[p] = { p, d0, d1, grids: Object.keys(per[p]).sort(), sig: GRID ? old[p].sig : sig(per[p]), rai: Math.round(T.n * RAI), ar: rnd(T.ar), st: rnd(T.st), ...(key === 'c' ? { c: rnd(T.c) } : GRID ? (old[p].ob ? { ob: old[p].ob } : {}) : { ob: obPct(res[p].ob) }), ...(Object.keys(T.wa).length ? { wa: Object.fromEntries(Object.entries(T.wa).map(([k, v]) => [k, Math.round(v * 100) / 100])) } : {}) };
  }
  // อ่าน index ใหม่ก่อนเขียน (อีกชุดอาจเพิ่งเขียนไป) แล้วแทนเฉพาะรายการของชุดนี้
  try { const o = JSON.parse(fs.readFileSync(IDX, 'utf8')); idx.periods = o.periods || idx.periods; idx.cls = o.cls || idx.cls; if (o.checked) idx.checked = o.checked; if (o.srcLatest) idx.srcLatest = o.srcLatest } catch (e) {}
  idx[S.idx] = Object.values(old).sort((a, b) => a.p < b.p ? -1 : 1);
  idx.upd = new Date().toISOString();
  writeSafe(IDX, JSON.stringify(idx)); mark(key, lat);
  const L = idx[S.idx], kb = L.reduce((s, p) => s + fs.statSync(path.join(DIR, key, p.p + '.json')).size, 0) / 1024;
  console.log(`บันทึก ${todo.length} รอบ · รวม ${L.length} รอบ ${kb.toFixed(0)} KB · ล่าสุด ${L.at(-1).p} = ${L.at(-1).rai.toLocaleString()} ไร่`);
}

(async () => { if (process.argv.includes('--ob')) return fillOb(); for (const k of Object.keys(SETS)) if (!ONLY || ONLY === k) await run(k); require('./burn_rep').build() })().catch(e => { console.error('ผิดพลาด:', e.stack || e); process.exit(1) });
