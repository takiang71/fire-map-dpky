// ระดับอันตรายไฟป่า FDRS ของกรมอุทยานแห่งชาติ สัตว์ป่า และพันธุ์พืช — http://www2.dnp.go.th/gis/FDRS/FDRS.php
// ผู้ใช้สั่ง 2 ธ.ค. 69 "ใช้แทน TFDRS" (แทนทั้งหมด เลิก TFDRS · แสดงชั้นแผนที่ 6 วัน + ชั้นรายสถานีฯ จาก Excel)
//   ระบบต้นแบบพยากรณ์ระดับชั้นอันตรายของไฟ (กรอบ Canadian FDRS ปรับเกณฑ์ด้วยจุดความร้อน MODIS 10 ปี) พัฒนาโดย JGSEE มจธ.
//   ดำเนินการโดยส่วนควบคุมไฟป่า + ส่วนภูมิสารสนเทศ กรมอุทยานฯ · ออกวันละครั้ง ~07:15–07:25 น. · HTTP อย่างเดียว ไม่มี CORS
// ต้นทางให้เฉพาะ "ชั้น" 4 ระดับ ไม่มีค่าตัวเลข:
//   FWI  1 ต่ำ (น้ำเงิน) 2 ปานกลาง (เขียว) 3 สูง (เหลือง) 4 รุนแรง (แดง)
//   FFMC 1 ยาก        2 ปานกลาง         3 ง่าย          4 ง่ายมาก  (การติดไฟของเชื้อเพลิงละเอียด)
//   - PNG/<YYYYMM>/<YYYYMMDD>/14.jpeg/{ffmc,fwi}_{2..7}.kmz = GroundOverlay ภาพ JPEG ~4400×4200 (86.3–123.075°E, 2.45–31.56°N)
//     _2 = วันของรอบ, _3 = +1 (2 วันแรกกริด 3 กม.), _4.._7 = +2..+5 (กริด 9 กม.)
//     → ถอด JPEG ด้วย Chrome headless (scripts/lib/chimg.js) แล้วจัดสีเข้าชั้นที่ใกล้สุด (ภาพ JPEG ขอบสีเพี้ยนเล็กน้อย) ฐานนิยมต่อช่อง STEP
//   - PNG/<…>/16.fire_sign/fsign_today_<YYYYMMDD>.xls = ชั้น FFMC/FWI ของวันนั้นรายหน่วยงานควบคุมไฟป่า (316 หน่วยทั่วประเทศ) — อ่านด้วย scripts/lib/xls.js
// ผล data/dfr/index.json {v,src,upd,run,lm,box,step,cls,days:[{d,k (0..5),km,a:{all|ky|…:{FWI:[ส่วน 1..4],FFMC:[…]}}}],st:[{n,o,t,a,p,la,lo,FWI,FFMC,k (1 = ใกล้กลุ่มป่า ≤10 กม.)}],stD}
//    + data/dfr/g/<วันที่>.json {d,run,km,x0,y0 (กลางช่องมุมบนซ้าย),dx,dy (<0),nx,ny,v:{FWI:"0123…",FFMC:"…"}} (0 = ไม่มีข้อมูล, แถวเหนือ→ใต้)
//    + data/dfr/daily.json สะสมวันของรอบ (k 0) สำหรับรายงานรายเดือน
// ใช้: node scripts/sync_dnpfwi.js [--force]   (env DFR_URL ทดสอบ, DFR_NOW จำลองเวลา)
'use strict';
if (process.env.GITHUB_ACTIONS) { const ce = console.error; console.error = (...a) => { ce(...a); ce('::error title=sync_dnpfwi::' + a.map(x => x && x.message || String(x)).join(' ').replace(/\s+/g, ' ').slice(0, 300)) } }
const fs = require('fs'), path = require('path');
const { GEO } = require('./lib/area'), { unzip } = require('./lib/xlsx'), { readXls } = require('./lib/xls'), { withPage } = require('./lib/chimg');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'data', 'dfr'), GD = path.join(OUT, 'g'), IDX = path.join(OUT, 'index.json'), DAILY = path.join(OUT, 'daily.json');
const SRC = process.env.DFR_URL || 'http://www2.dnp.go.th/gis/FDRS';
const NOW = process.env.DFR_NOW ? Date.parse(process.env.DFR_NOW) : Date.now(), FORCE = process.argv.includes('--force') || process.env.DFR_FORCE === '1';
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)';
const BOX = [100.4, 12.9, 104.0, 15.4], STEP = 0.025; /* ≈2.7 กม. ใกล้กริด 3 กม. ของต้นทาง */
const PAL = [[30, 60, 255], [0, 220, 0], [230, 220, 50], [250, 40, 40]]; /* สีชั้น 1..4 ตามคำอธิบายสีในภาพ PNG ของต้นทาง */
const VARS = { FWI: 'fwi', FFMC: 'ffmc' };
const CLS = { FWI: ['ต่ำ', 'ปานกลาง', 'สูง', 'รุนแรง'], FFMC: ['ยาก', 'ปานกลาง', 'ง่าย', 'ง่ายมาก'] };
const XL = { low: 1, difficult: 1, moderate: 2, high: 3, easy: 3, extreme: 4, 'very easy': 4, 'very_easy': 4, veryeasy: 4 };
const LNK = { ky: 'อุทยานแห่งชาติเขาใหญ่', tl: 'อุทยานแห่งชาติทับลาน', ps: 'อุทยานแห่งชาติปางสีดา', tp: 'อุทยานแห่งชาติตาพระยา', dy: 'เขตรักษาพันธุ์สัตว์ป่าดงใหญ่', ks: 'เตรียมประกาศเป็นเขตห้ามล่าสัตว์ป่าโคกสูง', kc: 'เตรียมประกาศเป็นเขตห้ามล่าสัตว์ป่าเขาฉกรรจ์' };
const addD = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const ymd = d => d.replace(/-/g, '');
const dirOf = d => `${SRC}/PNG/${ymd(d).slice(0, 6)}/${ymd(d)}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, head) {
  for (let a = 0; ; a++) {
    try {
      const r = await fetch(encodeURI(url), { method: head ? 'HEAD' : 'GET', headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60e3) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return { b: head ? null : Buffer.from(await r.arrayBuffer()), lm: r.headers.get('last-modified') };
    } catch (e) { if (a >= 2) throw e; await sleep(3000 * (a + 1)) }
  }
}
const inside = (q, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > q[1]) !== (r[j][1] > q[1]) && q[0] < (r[j][0] - r[i][0]) * (q[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c };
const inFeat = (q, f) => f.geometry.coordinates.some(p => inside(q, p[0]) && !p.slice(1).some(r => inside(q, r)));
function samples() { /* จุดตัวอย่างทุก 0.02° ในแต่ละพื้นที่อนุรักษ์ — all = ทั้งกลุ่มป่า (รวมดงใหญ่ เหมือนชุด TFDRS เดิม) */
  const A = { all: [] };
  for (const [k, nm] of Object.entries(LNK)) {
    const f = GEO.cons.features.find(f => f.properties.name === nm); if (!f) continue;
    const bb = [1e9, 1e9, -1e9, -1e9]; f.geometry.coordinates.forEach(p => p[0].forEach(([x, y]) => { bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y) }));
    const P = []; for (let x = Math.ceil(bb[0] / .02) * .02; x <= bb[2]; x += .02) for (let y = Math.ceil(bb[1] / .02) * .02; y <= bb[3]; y += .02) if (inFeat([x, y], f)) P.push([x, y]);
    if (!P.length) P.push([(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2]);
    A[k] = P; A.all.push(...P);
  }
  return A;
}
/* หน่วยงานใกล้กลุ่มป่า (k:1) = ห่างแนวเขตพื้นที่อนุรักษ์/พื้นที่รับผิดชอบสถานีฯ ≤ NEAR กม. (ใช้ในสรุปประจำวัน) */
const NEAR = 10, VX = []; for (const c of ['cons', 'resp']) for (const f of GEO[c].features) for (const p of f.geometry.coordinates) p.forEach(ring => ring.forEach((v, i) => { if (i % 3 === 0) VX.push(v) }));
const nearKm = (la, lo) => { let m = 1e9; const k = Math.cos(la * Math.PI / 180); for (const [x, y] of VX) { const d = ((x - lo) * k) ** 2 + (y - la) ** 2; if (d < m) m = d } return Math.sqrt(m) * 111.2 };
const inCx = (lo, la) => GEO.cons.features.some(f => inFeat([lo, la], f)) || GEO.resp.features.some(f => inFeat([lo, la], f));
const NX = Math.round((BOX[2] - BOX[0]) / STEP), NY = Math.round((BOX[3] - BOX[1]) / STEP);
const X0 = BOX[0] + STEP / 2, Y0 = BOX[3] - STEP / 2;
const at = (s, x, y) => { const i = Math.floor((x - BOX[0]) / STEP), j = Math.floor((BOX[3] - y) / STEP); return i < 0 || j < 0 || i >= NX || j >= NY ? 0 : +s[j * NX + i] };
function stats(G, A) {
  const out = {};
  for (const [k, P] of Object.entries(A)) {
    const o = {};
    for (const v of Object.keys(VARS)) { const s = G[v]; if (!s) continue; const c = [0, 0, 0, 0]; let n = 0; for (const [x, y] of P) { const z = at(s, x, y); if (z) { c[z - 1]++; n++ } } if (n) o[v] = c.map(x => Math.round(x / n * 1000) / 1000) }
    out[k] = o;
  }
  return out;
}

/* ในหน้า Chrome: ถอด JPEG แล้วจัดชั้นต่อช่อง STEP (ฐานนิยมของพิกเซลในช่อง; ขาว/ดำ/สีห่างทุกชั้น = 0) */
const PAGE = `async (b64, q, box, step, nx, ny, pal) => {
  const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const bm = await createImageBitmap(new Blob([u], { type: 'image/jpeg' })), W = bm.width, H = bm.height;
  const lo0 = q[0], lo1 = q[2], la0 = q[1], la1 = q[3];
  const px = x => (x - lo0) / (lo1 - lo0) * W, py = y => (la1 - y) / (la1 - la0) * H;
  const c0 = Math.max(0, Math.floor(px(box[0])) - 2), c1 = Math.min(W, Math.ceil(px(box[2])) + 2), r0 = Math.max(0, Math.floor(py(box[3])) - 2), r1 = Math.min(H, Math.ceil(py(box[1])) + 2);
  const cv = new OffscreenCanvas(c1 - c0, r1 - r0), cx = cv.getContext('2d'); cx.drawImage(bm, c0, r0, c1 - c0, r1 - r0, 0, 0, c1 - c0, r1 - r0);
  const D = cx.getImageData(0, 0, c1 - c0, r1 - r0).data, w = c1 - c0;
  const cls = (r, g, b) => { if (r > 235 && g > 235 && b > 235) return 0; if (r + g + b < 160) return 0; let k = 0, best = 1e9; for (let i = 0; i < 4; i++) { const p = pal[i], d = (r - p[0]) ** 2 + (g - p[1]) ** 2 + (b - p[2]) ** 2; if (d < best) { best = d; k = i + 1 } } return best < 90 * 90 ? k : 0 };
  let s = '', n = [0, 0, 0, 0, 0];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x0 = box[0] + i * step, x1 = x0 + step, y1 = box[3] - j * step, y0 = y1 - step;
    const a0 = Math.floor(px(x0)) - c0, a1 = Math.max(a0 + 1, Math.floor(px(x1)) - c0), b0 = Math.floor(py(y1)) - r0, b1 = Math.max(b0 + 1, Math.floor(py(y0)) - r0);
    const h = [0, 0, 0, 0, 0];
    for (let b = b0; b < b1; b++) for (let a = a0; a < a1; a++) { const o = (b * w + a) * 4; h[cls(D[o], D[o + 1], D[o + 2])]++ }
    let k = 0, m = 0; for (let t = 1; t <= 4; t++) if (h[t] > m) { m = h[t]; k = t }
    /* ไม่นับพิกเซลที่จัดชั้นไม่ได้ (เส้นบาง/สีผสมที่ขอบชั้นของภาพ JPEG) — ช่อง = 0 เฉพาะเมื่อไม่มีพิกเซลสีชั้นเลย
       (เดิมพิกเซลจัดไม่ได้เกินครึ่ง = 0 → มีช่องว่างสีขาวกระจายในแนวเขต ผู้ใช้แจ้ง 2 ธ.ค. 69) */
    s += k; n[k]++;
  }
  return { s, n, W, H };
}`;

(async () => {
  fs.mkdirSync(GD, { recursive: true });
  const today = new Date(NOW + 7 * 36e5).toISOString().slice(0, 10);
  // รอบล่าสุด: วันนี้ (ออก ~07:20 น.) ไม่งั้นเมื่อวาน/2 วันก่อน
  let run = null, lm = null;
  for (let k = 0; k < 3 && !run; k++) { const d = addD(today, -k), h = await get(`${dirOf(d)}/14.jpeg/fwi_2.kmz`, 1); if (h) { run = d; lm = h.lm } }
  if (!run) { console.error('ไม่พบรอบ FDRS กรมอุทยานฯ ย้อนหลัง 3 วัน (ต้นทางหยุด/นอกฤดู/เชื่อมต่อไม่ได้) — คงข้อมูลเดิม'); process.exit(1) }
  const prev = fs.existsSync(IDX) ? JSON.parse(fs.readFileSync(IDX, 'utf8')) : null;
  if (prev && prev.run === run && prev.lm === lm && !FORCE) return console.log('FDRS กรมอุทยานฯ รอบ', run, 'มีอยู่แล้ว ไม่ดึงใหม่');
  if (lm && NOW - Date.parse(lm) < 5 * 6e4 && !FORCE) return console.log('ไฟล์รอบ', run, 'เพิ่งเขียน (' + lm + ') รอให้ต้นทางเขียนครบก่อน');
  console.log('ดึง FDRS กรมอุทยานฯ รอบ', run, '·', lm);
  // KMZ 2 ดัชนี × 6 วัน
  const J = [];
  for (let k = 2; k <= 7; k++) for (const [v, f] of Object.entries(VARS)) {
    const r = await get(`${dirOf(run)}/14.jpeg/${f}_${k}.kmz`); if (!r) { console.log('  ไม่มี', f + '_' + k + '.kmz'); continue }
    const z = unzip(r.b), kml = Object.keys(z).find(n => /\.kml$/i.test(n)), jpg = Object.keys(z).find(n => /\.jpe?g$/i.test(n));
    if (!kml || !jpg) throw new Error(`${f}_${k}.kmz ไม่มี kml/jpg`);
    const c = (z[kml].toString('utf8').match(/<coordinates>([\s\S]*?)<\/coordinates>/) || [])[1];
    if (!c) throw new Error(`${f}_${k}.kmz ไม่มีพิกัดกรอบ`);
    const P = c.trim().split(/\s+/).map(t => t.split(',').map(Number)), xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    J.push({ k: k - 2, v, q: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], b64: z[jpg].toString('base64') });
    await sleep(300);
  }
  if (!J.some(j => j.k === 0 && j.v === 'FWI')) { console.error('รอบ ' + run + ' ไม่มี FWI วันของรอบ — คงข้อมูลเดิม'); process.exit(1) }
  const G = {}; /* G[k][v] = สตริงชั้น */
  await withPage(async run_ => { for (const j of J) { const r = await run_(PAGE, j.b64, j.q, BOX, STEP, NX, NY, PAL); (G[j.k] = G[j.k] || {})[j.v] = r.s; console.log(`  ${j.v} +${j.k} ภาพ ${r.W}×${r.H} ช่อง: ว่าง ${r.n[0]} · ${CLS[j.v].map((x, i) => x + ' ' + r.n[i + 1]).join(' · ')}`) } });
  const A = samples(), days = [];
  const dx = +STEP.toFixed(4), keep = new Set();
  for (const k of Object.keys(G).map(Number).sort((a, b) => a - b)) {
    const d = addD(run, k), km = k <= 1 ? 3 : 9, f = d + '.json'; keep.add(f);
    fs.writeFileSync(path.join(GD, f), JSON.stringify({ d, run, km, x0: +X0.toFixed(4), y0: +Y0.toFixed(4), dx, dy: -dx, nx: NX, ny: NY, v: G[k] }));
    const a = stats(G[k], A); days.push({ d, k, km, a });
    const s = a.all.FWI; if (s) console.log(`  ${d} (+${k}, ${km} กม.) FWI กลุ่มป่า: ${CLS.FWI.map((x, i) => x + ' ' + Math.round(s[i] * 100) + '%').join(' · ')}`);
  }
  for (const f of fs.readdirSync(GD)) if (!keep.has(f)) fs.unlinkSync(path.join(GD, f));
  // ชั้นรายหน่วยงาน (Excel) — เฉพาะหน่วยในกรอบรอบกลุ่มป่า
  let st = prev && prev.stD === run ? prev.st : [], stD = prev && prev.stD === run ? run : (prev && prev.stD) || null;
  try {
    const r = await get(`${dirOf(run)}/16.fire_sign/fsign_today_${ymd(run)}.xls`);
    if (r) {
      const R = readXls(r.b), h = R.findIndex(x => x && x.some(c => /หน่วยงานควบคุมไฟป่า/.test(String(c)))); if (h < 0) throw new Error('ไม่พบหัวตาราง');
      const H = R[h].map(c => String(c || '')), ci = re => H.findIndex(c => re.test(c));
      const C = { n: ci(/หน่วยงานควบคุมไฟป่า/), o: ci(/สังกัด/), t: ci(/ตำบล/), a: ci(/อำเภอ/), p: ci(/จังหวัด/), la: ci(/ที่ใช้Lat/i), lo: ci(/ที่ใช้Lon/i), FFMC: ci(/ffmc/i), FWI: ci(/fwi/i) };
      if (Object.values(C).some(i => i < 0)) throw new Error('หัวตารางไม่ครบ ' + JSON.stringify(C));
      const lv = s => { const m = String(s || '').toLowerCase().split('_').pop().trim(); return XL[m] || XL[m.replace(/\s+/g, ' ')] || 0 };
      const S = [];
      for (const x of R.slice(h + 1)) {
        const la = +x[C.la], lo = +x[C.lo]; if (!(la >= BOX[1] - .3 && la <= BOX[3] + .3 && lo >= BOX[0] - .3 && lo <= BOX[2] + .3)) continue;
        S.push({ n: String(x[C.n] || '').trim(), o: String(x[C.o] || '').trim(), t: String(x[C.t] || '').trim(), a: String(x[C.a] || '').trim(), p: String(x[C.p] || '').trim(), la: +la.toFixed(5), lo: +lo.toFixed(5), FWI: lv(x[C.FWI]), FFMC: lv(x[C.FFMC]), ...(inCx(lo, la) || nearKm(la, lo) <= NEAR ? { k: 1 } : {}) });
      }
      st = S; stD = run; console.log('  ตาราง Excel รายหน่วยงาน:', S.length, 'หน่วยในกรอบรอบกลุ่มป่า');
    } else console.log('  ไม่มีไฟล์ Excel รายหน่วยงานของวันที่', run);
  } catch (e) { console.log('  อ่าน Excel รายหน่วยงานไม่ได้:', e.message) }
  const idx = { v: 1, src: SRC + '/FDRS.php', upd: new Date().toISOString(), run, lm, box: BOX, step: STEP, cls: CLS, days, st, stD };
  fs.writeFileSync(IDX + '.tmp', JSON.stringify(idx)); fs.renameSync(IDX + '.tmp', IDX);
  // สะสมวันของรอบ (ใช้ในรายงานรายเดือน) — เก็บ ~400 วัน
  let D = {}; try { D = JSON.parse(fs.readFileSync(DAILY, 'utf8')) } catch (e) { }
  const d0 = days.find(x => x.k === 0); if (d0) { D[d0.d] = d0.a; const ks = Object.keys(D).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - 400))) delete D[k]; fs.writeFileSync(DAILY, JSON.stringify(D)) }
  console.log(`เขียน data/dfr รอบ ${run} · ${days.length} วัน · ${st.length} หน่วยงาน`);
})().catch(e => { console.error(e); process.exit(1) });
