// ระดับน้ำ/ปริมาณน้ำในแม่น้ำรอบกลุ่มป่า (ThaiWater สสน. — สถานีโทรมาตรของกรมชลฯ/สสน./อื่น ๆ) → data/rvr/ (ผู้ใช้สั่ง 12 ธ.ค. 69)
//   ล่าสุด: GET api-v3.thaiwater.net/api/v1/thaiwater30/public/waterlevel_load  (~1.4 MB ทั้งประเทศ อัปเดตทุก 1–3 ชม. — ตัดเหลือสถานี ≤ KM กม. จากแนวเขต)
//   ย้อนหลัง: GET …/public/waterlevel_graph?station_type=tele_waterlevel&station_id=<id>&start_date=…&end_date=…  (รายชั่วโมง มีถึง ~2563 · ครั้งละ ≤ 1 ปี ~700 KB)
//   data/rvr/index.json {src, def, upd, last, km, r:[{id T<station>, n, c รหัสสถานี, rv แม่น้ำ, la, lo, a, km, pv, ag หน่วยงาน, wl ม.รทก., wy ค่าก่อนหน้า, q ลบ.ม./วิ, qx, p % ความจุลำน้ำ, mb ตลิ่งต่ำสุด, gl ท้องน้ำ, t เวลาวัด}]}
//   data/rvr/hist.json  {d:[วันที่], v:{id:[ระดับน้ำ ม.รทก.|null]}} — 3 ปี · ทุกรอบใส่ค่าของวันนี้เมื่อยังไม่มี (ไฟล์เปลี่ยนวันละครั้ง) · --hist เติมค่าเฉลี่ยรายวันย้อนหลัง
//   + EWS กรมทรัพยากรน้ำ (12 ธ.ค. 69): POST ews.dwr.go.th/ews/web-service/stn action=LoadStation (~2.8 MB ทุกสถานี — เก็บเฉพาะสถานีวัดระดับน้ำ ≤ KM กม.) id E<stn>
//     ดึงไม่ได้ = ใช้สถานี EWS ชุดเดิมจาก index.json + บันทึก eerr (health เตือน) · ThaiWater ยังทำงานตามปกติ · ไม่มีย้อนหลัง → hist สะสมเองวันละค่า
// ใช้: node scripts/sync_rvr.js                 ดึงค่าล่าสุด
//      node scripts/sync_rvr.js --hist [--years 3] [--only T2687]   เติมประวัติรายวันย้อนหลัง (พัก 1 วิ/คำขอ)
// env TW_API ทดสอบ · RVR_FILE อ่านค่าล่าสุดจากไฟล์แทนเครือข่าย
const fs = require('fs'), path = require('path');
const V = require('./lib/rvr');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'data', 'rvr');
const API = process.env.TW_API || 'https://api-v3.thaiwater.net/api/v1/thaiwater30/public/';
const EWS = process.env.EWS_API || 'https://ews.dwr.go.th/ews/web-service/stn';
/* ews.dwr.go.th ไม่ตอบเครื่อง GitHub (fetch failed 12 ธ.ค. 69) → สำรองผ่าน Worker fire-layers GET /ews (worker/layers.mjs — ตัดเฉพาะสถานี wl ในกรอบ + สำเนา KV เมื่อ Worker ก็ดึงไม่ได้) */
const EWS_W = process.env.EWS_WORKER || 'https://fire-layers.takiang71.workers.dev/ews';
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)';
const YEARS = 3;
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { return d } };
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null };
const addD = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const today = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
const sleep = ms => new Promise(f => setTimeout(f, ms));

async function get(u, opt) {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(u, { ...opt, headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(90e3) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const t = await r.text();
      try { return JSON.parse(t) } catch (e) { throw new Error('ไม่ใช่ JSON: ' + t.slice(0, 120).replace(/\s+/g, ' ')) }
    } catch (e) { if (k === 2) throw new Error(u.replace(API, '') + ': ' + e.message); await sleep(5e3 * (k + 1)) }
  }
}
const load = () => process.env.RVR_FILE ? rd(process.env.RVR_FILE) : get(API + 'waterlevel_load');
/* สำเนาที่ไม่ใช่ค่าสด (ไฟล์เครื่องผู้ดูแล/KV) เก่าเกินนี้ = eerr · เครื่องผู้ดูแลรัน 07:40–18:00 น. ช่วงกลางคืนห่าง ~14 ชม. */
const EWS_OLD = 16 * 36e5;
async function ewsLoad() { /* ตรง (15 วิ) → data/rvr/ews.json จากเครื่องผู้ดูแล (scripts/fwi_local.js) → Worker · คืน {a, src, at, warn} */
  if (process.env.EWS_FILE) return { a: rd(process.env.EWS_FILE), src: 'file' };
  let e1;
  try { return { a: await V.ewsFetch(EWS, 15e3), src: 'ews' } } catch (e) { e1 = (e.cause && e.cause.code) || e.message }
  const lf = rd(path.join(DIR, 'ews.json'), null), la = lf && Date.parse(lf.at);
  if (lf && Array.isArray(lf.r) && lf.r.length && Date.now() - la <= EWS_OLD)
    return { a: lf.r, src: 'local', at: lf.at };
  let j = null, e2;
  try { j = await get(EWS_W) } catch (e) { e2 = e.message }
  if (!j || !Array.isArray(j.r) || !j.r.length) {
    if (lf && Array.isArray(lf.r) && lf.r.length) return { a: lf.r, src: 'local', at: lf.at, warn: `ตรง: ${e1} · ไฟล์จากเครื่องผู้ดูแลเก่า (${lf.at}) — เครื่องปิด/งาน fire-map FWI ไม่ทำงาน? · Worker: ${e2 || j && j.err || 'ไม่มีข้อมูล'}` };
    throw new Error(`ตรง: ${e1} · ไม่มี data/rvr/ews.json · Worker: ${e2 || j && j.err || 'ไม่มีข้อมูล'}`);
  }
  if (!j || !Array.isArray(j.r) || !j.r.length) throw new Error(`ตรง: ${e1} · Worker: ${j && j.err || 'ไม่มีข้อมูล'}`);
  const age = Date.now() - Date.parse(j.at);
  return { a: j.r, src: j.src === 'live' ? 'worker' : 'worker-kv', at: j.at, colo: j.colo,
    warn: j.src === 'live' ? null : `ตรง: ${e1} · Worker (${j.colo || '-'}): ${j.err} — ใช้สำเนา KV เมื่อ ${j.at}${age > EWS_OLD ? ' (เก่ากว่า 16 ชม.)' : ''}` };
}
const graph = (sid, a, b) => get(`${API}waterlevel_graph?station_type=tele_waterlevel&station_id=${sid}&start_date=${a}&end_date=${b}`);

(async () => {
  const cons = rd(path.join(ROOT, 'data', 'geo.json')).cons;
  fs.mkdirSync(DIR, { recursive: true });
  const HF = path.join(DIR, 'hist.json'), IF = path.join(DIR, 'index.json'), td = today(), from = addD(td, -YEARS * 365 - 1);
  let H = rd(HF, null);
  if (process.argv.includes('--hist')) { /* เติมประวัติรายวันย้อนหลังจากกราฟรายชั่วโมง */
    const ix = rd(IF, null); if (!ix) throw new Error('ยังไม่มี data/rvr/index.json — รันแบบไม่มี --hist ก่อน');
    const yrs = +(arg('--years') || YEARS), only = arg('--only');
    for (const x of ix.r) {
      if (only && x.id !== only) continue;
      if (x.k === 'E') continue; /* EWS ไม่มีย้อนหลัง */
      let n = 0;
      for (let b = td; b > addD(td, -yrs * 365); b = addD(b, -365)) {
        const a = addD(b, -364), rows = V.daily(await graph(x.id.slice(1), a, b));
        H = V.histSet(H, x.id, rows); n += rows.length; await sleep(1e3);
      }
      console.log(`${x.id} ${x.n}: ${n} วัน`);
    }
    H = V.histTrim(H, from, ix.r.map(x => x.id));
    fs.writeFileSync(HF, JSON.stringify(H));
    console.log(`ประวัติระดับน้ำ: ${Object.keys(H.v).length} สถานี · ${H.d.length} วัน (${H.d[0]}–${H.d[H.d.length - 1]})`);
    return;
  }
  const old = rd(IF, null), now = V.stations(await load(), cons);
  if (now.length < 10) throw new Error('ได้สถานีเพียง ' + now.length + ' แห่ง — ต้นทางเปลี่ยนรูปแบบ?');
  let eerr = null, E, esrc = null;
  try {
    const L = await ewsLoad(); esrc = L.src + (L.colo ? ' ' + L.colo : '');
    E = V.ews(L.a, cons); if (E.length < 3) throw new Error('ได้สถานี EWS เพียง ' + E.length + ' แห่ง — ต้นทางเปลี่ยนรูปแบบ?');
    if (L.warn) { console.error('EWS:', L.warn); if (Date.now() - Date.parse(L.at) > EWS_OLD) eerr = L.warn.slice(0, 200) }
  }
  catch (e) { eerr = String(e.message || e).slice(0, 200); E = (old && old.r || []).filter(x => x.k === 'E'); console.error('EWS:', eerr, '— ใช้ชุดเดิม', E.length, 'แห่ง') }
  now.push(...E);
  const r = V.merge(now, old && old.r).sort((a, b) => (a.rv || '~').localeCompare(b.rv || '~', 'th') || a.km - b.km);
  /* ประวัติ: ค่าแรกของวันนี้ (ไม่เขียนทับทั้งวัน — ไฟล์เปลี่ยนวันละครั้ง) */
  const i = H && H.d ? H.d.indexOf(td) : -1, add = r.filter(x => x.wl != null && x.t && x.t.slice(0, 10) === td && !(i >= 0 && H.v[x.id] && H.v[x.id][i] != null));
  for (const x of add) H = V.histSet(H, x.id, [[td, x.wl]]);
  if (add.length) fs.writeFileSync(HF, JSON.stringify(V.histTrim(H, from, r.map(x => x.id))));
  const last = r.reduce((m, x) => x.t && x.t > m ? x.t : m, '');
  const J = {
    src: 'ThaiWater (สถาบันสารสนเทศทรัพยากรน้ำ) — สถานีโทรมาตรระดับน้ำของกรมชลประทาน สสน. และหน่วยงานอื่น · k E = ระบบเตือนภัยล่วงหน้า (EWS) กรมทรัพยากรน้ำ ews.dwr.go.th',
    def: 'wl = ระดับน้ำ (ม.รทก.) · q = ปริมาณน้ำไหล (ลบ.ม./วินาที เฉพาะสถานีที่มีโค้งความสัมพันธ์) · p = % ความจุลำน้ำ = (ระดับน้ำ − ท้องน้ำ gl) / (ตลิ่งต่ำสุด mb − ท้องน้ำ) × 100 เกณฑ์ ThaiWater: ≤10 น้ำน้อยวิกฤต · ≤30 น้ำน้อย · ≤70 ปกติ · ≤100 น้ำมาก · >100 ล้นตลิ่ง · t = เวลาวัด (สถานีที่รอบนี้ไม่มีค่าใช้ค่าล่าสุดที่มี) · EWS (k E): wl = ระดับน้ำ ม. ที่จุดวัดของสถานี (ไม่ใช่ ม.รทก. ไม่มีตลิ่ง/ปริมาณไหล) · st สถานะเตือนภัย 0 ปกติ 9 มีฝน 1 เฝ้าระวัง 2 เตรียมพร้อม 3 วิกฤติ · r ฝนล่าสุด r12 ฝน 12 ชม. (มม.) · eerr = ดึง EWS ไม่ได้ (ใช้ค่าชุดเดิม)',
    upd: new Date().toISOString(), last, km: V.KM, esrc, ...(eerr ? { eerr } : {}), r,
  };
  fs.writeFileSync(IF, JSON.stringify(J));
  console.log(`ระดับน้ำในแม่น้ำ: ${r.length} สถานี (EWS ${r.filter(x => x.k === 'E').length} จาก ${esrc || 'ชุดเดิม'}${eerr ? ' ⚠' : ''}) (มีค่า ${r.filter(x => x.wl != null).length} · ปริมาณไหล ${r.filter(x => x.q != null).length}) ล่าสุด ${last} · ประวัติ +${add.length}`);
})().catch(e => { console.error('sync_rvr:', e.message); process.exit(1) });
