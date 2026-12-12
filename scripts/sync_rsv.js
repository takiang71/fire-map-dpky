// ปริมาณน้ำในอ่างเก็บน้ำรอบกลุ่มป่า (กรมชลประทาน app.rid.go.th/reservoir) → data/rsv/ (ผู้ใช้สั่ง 11 ธ.ค. 69)
//   เขื่อนใหญ่: GET  api/dam/public/<YYYY-MM-DD>  (API มีเอกสาร — app.rid.go.th/reservoir/api/document/dam)
//   อ่างกลาง:  POST api/rsvmiddles  date=<YYYY-MM-DD>&status=1  (ตัวเดียวกับที่หน้า app.rid.go.th/reservoir/rsvmiddle ใช้ — ไม่มีเอกสาร)
//   ต้นทางออกข้อมูลของวันนี้ (ณ 06:00 น.) ราว 07:50 น. · อ่างกลางบางแห่งรายงานช้า (date ว่าง) → ใช้ค่าล่าสุดที่เคยมี
//   data/rsv/index.json {src, def, upd, last, miss, km:[เขื่อน, อ่างกลาง], r:[{id,k L|M,n,la,lo,a พื้นที่อนุรักษ์ใกล้สุด,km,pv,cap ความจุที่ระดับเก็บกักปกติ,max,dead,v,p,i,o,d,vy,py}]}
//   data/rsv/hist.json  {d:[วันที่], v:{id:[ล้าน ลบ.ม.|null]}}  — วันละค่า + ย้อนหลังที่เติมด้วย --from
// ใช้: node scripts/sync_rsv.js                              ดึงของวันนี้ (เวลาไทย)
//      node scripts/sync_rsv.js --date 2026-12-10             ดึงของวันที่ระบุ (เขียน index ด้วยเมื่อเป็นวันล่าสุดที่มี)
//      node scripts/sync_rsv.js --from 2017-10-01 [--to …] [--days 1,16]   เติมประวัติ (ค่าเริ่ม วันที่ 1 และ 16 ของเดือน · พัก 1 วิ/วัน)
// env RID_API ทดสอบ · RSV_DAM_FILE / RSV_MID_FILE อ่านจากไฟล์แทนเครือข่าย
const fs = require('fs'), path = require('path');
const V = require('./lib/rsv');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'data', 'rsv');
const API = process.env.RID_API || 'https://app.rid.go.th/reservoir/api/';
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)';
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { return d } };
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null };
const addD = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const today = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
const sleep = ms => new Promise(f => setTimeout(f, ms));

async function get(u, opt) {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(u, { ...opt, headers: { 'User-Agent': UA, Accept: 'application/json', ...(opt && opt.headers) }, signal: AbortSignal.timeout(60e3) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const t = await r.text();
      try { return JSON.parse(t) } catch (e) { throw new Error('ไม่ใช่ JSON: ' + t.slice(0, 120).replace(/\s+/g, ' ')) }
    } catch (e) { if (k === 2) throw new Error(u.replace(API, '') + ': ' + e.message); await sleep(5e3 * (k + 1)) }
  }
}
const dam = d => process.env.RSV_DAM_FILE ? rd(process.env.RSV_DAM_FILE) : get(API + 'dam/public/' + d);
const mid = d => process.env.RSV_MID_FILE ? rd(process.env.RSV_MID_FILE) : get(API + 'rsvmiddles', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ date: d, status: '1' }).toString() });

(async () => {
  const cons = rd(path.join(ROOT, 'data', 'geo.json')).cons;
  fs.mkdirSync(DIR, { recursive: true });
  const HF = path.join(DIR, 'hist.json'), IF = path.join(DIR, 'index.json');
  let H = rd(HF, null);
  const from = arg('--from');
  if (from) { /* เติมประวัติย้อนหลัง */
    const to = arg('--to') || today(), days = (arg('--days') || '1,16').split(',').map(Number);
    let n = 0;
    for (let d = from; d <= to; d = addD(d, 1)) {
      if (!days.includes(+d.slice(8))) continue;
      if (H && H.d.includes(d) && !process.argv.includes('--refill')) continue; /* --refill = ดึงซ้ำเพื่อเติมอ่างที่เพิ่มเข้ารายการใหม่ */
      const rows = [...V.dams(await dam(d), cons), ...V.mids(await mid(d), cons)].map(r => ({ ...r, d: r.k === 'L' ? d : r.d }));
      H = V.histPut(H, d, rows); n++;
      if (n % 10 === 0) { fs.writeFileSync(HF, JSON.stringify(H)); console.log('…', d) }
      await sleep(1e3);
    }
    fs.writeFileSync(HF, JSON.stringify(H));
    console.log(`ประวัติอ่างเก็บน้ำ: เติม ${n} วัน · รวม ${H.d.length} วัน (${H.d[0]}–${H.d[H.d.length - 1]})`);
    return;
  }
  const d = arg('--date') || today(), old = rd(IF, null);
  const [jd, jm, jy] = await Promise.all([dam(d), mid(d), dam(addD(d, -365))]);
  const L = V.dams(jd, cons), Y = new Map(V.dams(jy, cons).map(x => [x.id, x]));
  for (const x of L) { const y = Y.get(x.id); if (y) { x.vy = y.v; x.py = y.p } }
  const now = [...L, ...V.mids(jm, cons)];
  if (now.length < 20) throw new Error('ได้อ่างเพียง ' + now.length + ' แห่ง — ต้นทางเปลี่ยนรูปแบบ?');
  H = V.histPut(H, d, now);
  fs.writeFileSync(HF, JSON.stringify(H));
  if (old && old.last > d) { console.log(`วันที่ ${d} เก่ากว่าข้อมูลที่มี (${old.last}) — เติมประวัติอย่างเดียว`); return }
  const r = V.merge(now, old && old.r).sort((a, b) => a.k.localeCompare(b.k) || (b.cap || 0) - (a.cap || 0));
  const miss = r.filter(x => x.d !== d).length;
  const J = {
    src: 'กรมชลประทาน — app.rid.go.th/reservoir (เขื่อนขนาดใหญ่ + อ่างเก็บน้ำขนาดกลาง)',
    def: 'ปริมาณน้ำ ณ 06:00 น. ของวันที่ · p = % ของความจุที่ระดับเก็บกักปกติ (cap) จึงเกิน 100 ได้ · max = ความจุสูงสุด (เขื่อนใหญ่) · vy/py = วันเดียวกันปีก่อน · d = วันที่ของค่า (อ่างที่ยังไม่รายงานใช้ค่าล่าสุดที่มี)',
    upd: new Date().toISOString(), last: d, miss, km: [V.DAM_KM, V.MID_KM], r,
  };
  fs.writeFileSync(IF, JSON.stringify(J));
  console.log(`อ่างเก็บน้ำ ${d}: เขื่อน ${L.length} อ่างกลาง ${r.length - L.length} · ยังไม่รายงานวันนี้ ${miss} · ประวัติ ${H.d.length} วัน`);
})().catch(e => { console.error('sync_rsv:', e.message); process.exit(1) });
