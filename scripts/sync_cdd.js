// ดึงแผนที่วันแล้งต่อเนื่อง (CDD) ของกรมอุตุนิยมวิทยา → data/cdd/ (ผู้ใช้ขอ 4 ธ.ค. 69 "เพิ่มชั้นข้อมูลวันแล้งต่อเนื่อง CDD ของกรมอุตุฯ")
// ต้นทาง: ภาพ GIF รายวัน http://www.arcims.tmd.go.th/AUTORUN/GIFMAP3hrs/DrySpellDDMMYY.gif (ออก ~09:10 น. ของวันถัดไป, http เท่านั้น ไม่เปิด CORS → เว็บดึงตรงไม่ได้)
// ถอดภาพเป็นตารางระดับด้วย scripts/lib/cdd.js แล้วเขียน
//   data/cdd/index.json  {src, def, upd, last, lm, grid, lb, col, ar, g:[วันที่ที่มีตาราง], st:{วันที่:[[มัธยฐาน,สูงสุด] ต่อพื้นที่]}, mg:{วันที่:[[ระดับต่ำ,ระดับสูง]…]}, bad:{วันที่:จำนวนช่องที่มีสี}}
//     mg = ระดับที่สีในภาพของวันนั้นซ้ำกันจนแยกไม่ได้ (ตัวอักษรพิมพ์ใหญ่ในตาราง = ช่วงรวม) — ดู lib/cdd.js
//   data/cdd/g/<วันที่>.txt  ตารางทั้งประเทศ 1 ตัวอักษร/ช่อง ('a'+ระดับ, 'A'+ระดับ = ช่วงรวม, '.' = ไม่มีข้อมูล) เก็บ KEEP วันล่าสุด
// st (สถิติรายพื้นที่) เก็บทุกวันตั้งแต่ ม.ค. 2564 สำหรับเทียบปีต่อปี
// รายสถานี (ผู้ใช้สั่ง 4 ธ.ค. 69 หลังเห็นแผนที่เพจฝ่าฝุ่นที่ใช้ตัวเลขรายสถานี): DryDay.xls (AUTORUN/RAINRT/) 124 สถานี จำนวนวันจริง
//   ไฟล์เขียนทับทุกวัน ไม่มีวันที่ข้างใน → วันที่ = วันของ Last-Modified (เวลาไทย) − 1 (แก้ 09:01 น. วันที่ 4 = ข้อมูลถึงวันที่ 3 ตรงกับภาพ)
//   data/cdd/stn.json {pos:{รหัส:[lon,lat,ชื่อ]}, d:{วันที่:{รหัส:วัน}}} เก็บ STN_KEEP วัน · ชื่อจาก data/rain/st.json (สถานีที่พิกัดห่าง ≤0.05° ไม่เจอ = 'สถานี <รหัส> จ.<จังหวัดของ WMO 48+3 หลักแรก>' — 3 หลักแรกไม่ใช่ WMO ของสถานีเสมอไป เช่น 436201 = บุรีรัมย์ 48437)
//   index.json sl = วันที่ล่าสุดของค่ารายสถานี · ต้นทางไม่มีย้อนหลัง พลาดวันไหนหายวันนั้น · ดึงไม่ได้ = เตือนแต่ไม่ล้มทั้งสคริปต์
// ใช้: node scripts/sync_cdd.js                 ดึงวันที่ยังไม่มี ตั้งแต่วันถัดจาก last ถึงเมื่อวาน (ไม่เกิน 14 วัน)
//      node scripts/sync_cdd.js --from 2021-01-01 [--to 2026-12-03]   เติมย้อนหลัง (ข้ามวันที่มีแล้ว, ไม่มีไฟล์ = ข้าม)
//      env CDD_URL ทดสอบ, CDD_NOW จำลองเวลา
const fs = require('fs'), path = require('path');
const C = require('./lib/cdd');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'data', 'cdd'), GD = path.join(DIR, 'g'), IDX = path.join(DIR, 'index.json');
const BASE = process.env.CDD_URL || 'http://www.arcims.tmd.go.th/AUTORUN/GIFMAP3hrs/';
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)';
const KEEP = 31, MAXNEW = 14, STN_KEEP = 400;
const STN_URL = process.env.CDD_STN_URL || BASE.replace(/GIFMAP3hrs\/?$/i, 'RAINRT/') + 'DryDay.xls';
const NOW = process.env.CDD_NOW ? Date.parse(process.env.CDD_NOW) : Date.now();
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null };
const addD = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const thToday = () => new Date(NOW + 7 * 36e5).toISOString().slice(0, 10);

async function get(d) { // Buffer + Last-Modified · null = ยังไม่มีไฟล์ (404)
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(BASE + C.fileOf(d), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30e3) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return { buf: Buffer.from(await r.arrayBuffer()), lm: r.headers.get('last-modified') };
    } catch (e) { if (k === 2) throw e; await new Promise(f => setTimeout(f, 3e3 * (k + 1))) }
  }
}

(async () => {
  let J; try { J = JSON.parse(fs.readFileSync(IDX, 'utf8')) } catch (e) { J = null }
  J = Object.assign({ st: {}, mg: {}, bad: {}, g: [] }, J || {}, {
    src: 'กรมอุตุนิยมวิทยา — แผนที่จำนวนวันแล้งต่อเนื่อง (arcims.tmd.go.th/dailydata/DryDays.php)',
    def: 'จำนวนวันที่ฝนรายวันน้อยกว่า 3 มม. ติดต่อกัน ถึงวันที่ของแผนที่',
    grid: C.GRID, lb: C.LB, col: C.COL, ar: C.AR.map(a => a[0]),
  });
  fs.mkdirSync(GD, { recursive: true });
  const yest = addD(thToday(), -1);
  const from = arg('--from'), to = arg('--to') || yest, back = !!from;
  let d0 = from || (J.last ? addD(J.last, 1) : addD(yest, -(KEEP - 1)));
  if (!back && Date.parse(yest) - Date.parse(d0) >= MAXNEW * 864e5) d0 = addD(yest, -(MAXNEW - 1));
  const keepFrom = addD(yest, -(KEEP - 1));
  let nNew = 0, miss = [];
  for (let d = d0; d <= to; d = addD(d, 1)) {
    if (back && (J.st[d] || J.bad[d]) && (d < keepFrom || fs.existsSync(path.join(GD, d + '.txt')))) continue;
    const r = await get(d);
    if (!r) { miss.push(d); continue }
    const o = C.decode(r.buf);
    /* ภาพปกติมีสี ~59,000 ช่อง · ต้นทางบางวันวาดไม่ครบ (เช่น 4 เม.ย. 2564 มีแค่อีสานตอนล่าง) → ข้ามและจดไว้ใน bad */
    if (o.n < 50000) { J.bad[d] = o.n; delete J.st[d]; console.log(d, `ภาพไม่ครบ (${o.n} ช่อง) — ข้าม`); continue }
    delete J.bad[d];
    J.st[d] = C.areaStats(o.cls);
    if (o.mg.length) J.mg[d] = o.mg; else delete J.mg[d];
    if (d >= keepFrom) fs.writeFileSync(path.join(GD, d + '.txt'), C.enc(o.cls));
    if (!J.last || d >= J.last) { J.last = d; J.lm = r.lm ? new Date(r.lm).toISOString() : null }
    nNew++;
    if (back) { if (nNew % 50 === 0) { console.log('…', d); fs.writeFileSync(IDX, JSON.stringify(sorted(J))) } await new Promise(f => setTimeout(f, 300)) }
    else console.log(d, 'กลุ่มป่าฯ', J.st[d][0] ? `มัธยฐาน ${J.st[d][0][0]} สูงสุด ${J.st[d][0][1]} วัน` : '-', o.mg.length ? `(ช่วงรวม ${o.mg.map(m => C.LB[m[0]] + '–' + (C.LB[m[1] + 1] - 1)).join(', ')})` : '');
  }
  if (!back) try { const r = await stn(J); if (r) J.sl = r } catch (e) { console.log('::warning title=CDD รายสถานี::' + e.message) }
  /* เก็บตารางเฉพาะ KEEP วันล่าสุด */
  for (const f of fs.readdirSync(GD)) if (f.endsWith('.txt') && f.slice(0, 10) < keepFrom) fs.unlinkSync(path.join(GD, f));
  J.g = fs.readdirSync(GD).filter(f => f.endsWith('.txt')).map(f => f.slice(0, 10)).sort();
  if (nNew) J.upd = new Date(NOW).toISOString();
  fs.writeFileSync(IDX, JSON.stringify(sorted(J)));
  console.log(`CDD: ใหม่ ${nNew} วัน · ล่าสุด ${J.last || '-'} · ตาราง ${J.g.length} วัน · สถิติ ${Object.keys(J.st).length} วัน${miss.length ? ` · ไม่มีไฟล์ ${miss.length} วัน (${miss.slice(-3).join(', ')})` : ''}`);
})().catch(e => { console.error('sync_cdd:', e.message); process.exit(1) });

async function stn(J) { /* DryDay.xls → data/cdd/stn.json · คืนวันที่ของข้อมูล */
  const { readXls } = require('./lib/xls');
  const r = await fetch(STN_URL, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30e3) });
  if (!r.ok) throw new Error('DryDay.xls HTTP ' + r.status);
  const lm = Date.parse(r.headers.get('last-modified') || ''); if (isNaN(lm)) throw new Error('DryDay.xls ไม่มี Last-Modified');
  const d = addD(new Date(lm + 7 * 36e5).toISOString().slice(0, 10), -1);
  if (d < addD(thToday(), -3)) throw new Error('DryDay.xls เก่า (แก้ล่าสุด ' + new Date(lm).toISOString() + ')');
  const a = C.stations(readXls(Buffer.from(await r.arrayBuffer())));
  if (a.length < 80) throw new Error('DryDay.xls มีสถานีน้อยผิดปกติ (' + a.length + ')');
  const F = path.join(DIR, 'stn.json'); let S; try { S = JSON.parse(fs.readFileSync(F, 'utf8')) } catch (e) { S = { pos: {}, d: {} } }
  let RS = {}; try { RS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'rain', 'st.json'), 'utf8')) } catch (e) { }
  const nm = (lo, la) => { let b = '', bd = 0.05; for (const v of Object.values(RS)) { const dd = Math.hypot(v[2] - lo, v[1] - la); if (dd <= bd) { bd = dd; b = v[0] } } return b };
  const day = {};
  for (const s of a) { day[s.code] = s.n; const pv = (RS['48' + s.code.slice(0, 3)] || [])[3]; S.pos[s.code] = [s.lon, s.lat, nm(s.lon, s.lat) || (pv ? 'สถานี ' + s.code + ' จ.' + pv : '')] }
  S.d[d] = day;
  const keep = addD(d, -(STN_KEEP - 1)), D = {}; for (const k of Object.keys(S.d).sort()) if (k >= keep) D[k] = S.d[k]; S.d = D;
  const P = {}; for (const k of Object.keys(S.pos).sort()) P[k] = S.pos[k]; S.pos = P;
  fs.writeFileSync(F, JSON.stringify(S));
  console.log(`รายสถานี: ${a.length} สถานี ถึง ${d} (ไฟล์แก้ ${new Date(lm).toISOString()}) · เก็บ ${Object.keys(S.d).length} วัน`);
  return d;
}

function sorted(J) { const o = k => { const r = {}; Object.keys(J[k]).sort().forEach(d => r[d] = J[k][d]); return r }; const { dup, ...R } = J; return { ...R, st: o('st'), mg: o('mg') } }
