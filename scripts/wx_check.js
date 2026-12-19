// ตรวจว่าต้นทางของข้อมูลพยากรณ์ 3 ชุด (+ CDD)มีรอบใหม่กว่าที่เรามีหรือยัง — ผู้ใช้ขอ 15 พ.ย. 69 "ปรับให้ตามต้นทางให้เร็วขึ้น ให้แสดงผลเป็นปัจจุบันเร็วที่สุด
// และบอกบนเว็บว่าข้อมูลล่าสุดเมื่อวันที่เท่าไร เวลากี่โมง" (เดิมดึงเฉพาะใน sync 4 รอบ/วัน → ช้ากว่าต้นทาง 0.5–6.5 ชม. และ GFS รอบ 12Z ไม่เคยขึ้นเว็บ)
//   FWI/FFMC  FDRS กรมอุทยานฯ  HEAD PNG/<เดือน>/<วัน>/14.jpeg/fwi_2.kmz ของวันนี้ (ออกวันละครั้ง ~07:20 น.; แทน TFDRS ที่ปฏิเสธเครื่อง GitHub — 2 ธ.ค. 69)
//   VR        NOAA GFS (NOMADS) HEAD f180.idx ของรอบถัดไป (00/06/12/18Z ครบ 180 ชม. ~4 ชม. หลังรอบ)
//   PM2.5     CAMS (Open-Meteo) GET static/meta.json (~1 KB, รอบ 00/12Z พร้อม ~9.9 ชม. หลังรอบ)
//   RAIN      ฝนรายวันสถานีกรมอุตุฯ (TMD API WeatherToday, ออกก่อน 07:30 น.) — ไม่ถามเครือข่าย: ต้องดึงเมื่อยังไม่มีฝนของเมื่อวานและตั้งแต่ 07:40 น. (ต้นทางไม่มีย้อนหลัง พลาดวันไหนหายวันนั้น)
//   RSV       ปริมาณน้ำในอ่างเก็บน้ำ กรมชลประทาน (ข้อมูล 06:00 น. ออก ~07:50 น.) — ไม่ถามเครือข่าย: ดึงเมื่อยังไม่มีของวันนี้ตั้งแต่ 08:00 น. · อ่างที่ยังไม่รายงาน (miss) ดึงซ้ำทุก 3 ชม. ถึง 17:00 น.
//   CDD       วันแล้งต่อเนื่อง กรมอุตุฯ HEAD DrySpellDDMMYY.gif ของเมื่อวาน (ออก ~09:10 น.) — ถามเฉพาะเมื่อยังไม่มีภาพของเมื่อวาน และตั้งแต่ 08:30 น.
// รันใน workflow site ทุกรอบ (~5 นาที, คำขอเล็ก 3–6 ครั้ง พร้อมกัน ≤10 วิ) ต่อจาก build_site:
//   - เขียน _site/data/wxsrc.json {t, fwi|gfs|cams:{have,pub,upd,src,srcPub,ready}, need[], err{}} ให้หน้าเว็บบอกรอบ/เวลาเผยแพร่/เวลาดึง/ตรวจล่าสุด และโหลดใหม่เมื่อรอบเปลี่ยน
//   - --dispatch: มีรอบใหม่ (need) → สั่ง workflow wx (scripts ดึงจริง ~1–6 นาที แล้ว commit + สั่ง site) ผ่าน GitHub API ด้วย GITHUB_TOKEN
//     ไม่สั่งซ้ำเมื่อ wx กำลังรัน/รอคิว หรือเพิ่งสั่งชุดเดียวกันไม่ถึง WX_BACKOFF นาที (ดึงไม่สำเร็จจะลองใหม่ทุก 15 นาที ไม่รัวทุก 5 นาที)
// ใช้: node scripts/wx_check.js [--out _site/data/wxsrc.json] [--dispatch]   (env WX_NOW จำลองเวลา, FDRS_URL/GFS_NOMADS/OM_AQ/GH_API ทดสอบ)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), D = f => path.join(ROOT, 'data', f);
const NOM = process.env.GFS_NOMADS || 'https://nomads.ncep.noaa.gov', OM = process.env.OM_AQ || 'https://air-quality-api.open-meteo.com';
const GH = process.env.GH_API || 'https://api.github.com', REPO = process.env.GITHUB_REPOSITORY || 'takiang71/fire-map-dpky', TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
const NOW = process.env.WX_NOW ? Date.parse(process.env.WX_NOW) : Date.now();
const DFR = process.env.DFR_URL || 'https://www2.dnp.go.th/gis/FDRS';
const CDD = process.env.CDD_URL || 'http://www.arcims.tmd.go.th/AUTORUN/GIFMAP3hrs/';
const SETTLE = 10 * 6e4; /* FWI: ไฟล์ใหม่ต้องนิ่ง 10 นาที (ต้นทางเขียน KMZ/PNG/Excel ทีละไฟล์) */
const BACKOFF = (+process.env.WX_BACKOFF || 15) * 6e4;
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)';
const ai = process.argv.indexOf('--out'), OUT = ai > 0 ? process.argv[ai + 1] : path.join(ROOT, '_site', 'data', 'wxsrc.json');
const DISPATCH = process.argv.includes('--dispatch');
const rd = f => { try { return JSON.parse(fs.readFileSync(D(f), 'utf8')) } catch (e) { return null } };
const addD = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const iso = t => t == null || isNaN(t) ? null : new Date(t).toISOString();
async function head(u) { // Last-Modified (ms) ถ้ามีไฟล์ · null = ไม่มี (404) · throw = เชื่อมต่อไม่ได้
  const r = await fetch(u, { method: 'HEAD', headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8e3) });
  if (r.status === 404) return null;
  if (r.status === 403) throw new Error('HTTP 403 ต้นทางปฏิเสธ (' + ['server', 'cf-mitigated'].map(k => r.headers.get(k) && k + ': ' + r.headers.get(k)).filter(Boolean).join(', ') + ')');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const m = Date.parse(r.headers.get('last-modified') || ''); return isNaN(m) ? NOW : m;
}

async function fwi() { // ระดับอันตรายไฟป่า FDRS กรมอุทยานฯ (แทน TFDRS 2 ธ.ค. 69) — เว็บกรมฯ ไม่ตอบเครื่องของ GitHub (หมดเวลาทุกครั้ง)
  // จึงไม่ส่งคำขอจาก GitHub · ดึงจากเครื่องผู้ดูแล (Task Scheduler "fire-map FWI" → scripts/fwi_local.js) · รายงานเฉพาะรอบที่มี (mode local)
  const j = rd('dfr/index.json'), run = j && j.run;
  const o = { have: run || null, pub: j && j.lm ? iso(Date.parse(j.lm)) : null, upd: j && j.upd || null, src: null, srcPub: null, ready: true, mode: 'local' };
  if (process.env.WX_FWI === '1') { /* ทดสอบจากเครื่องที่เข้าเว็บกรมฯ ได้ */
    const today = new Date(NOW + 7 * 36e5).toISOString().slice(0, 10);
    const m = await head(`${DFR}/PNG/${today.replace(/-/g, '').slice(0, 6)}/${today.replace(/-/g, '')}/14.jpeg/fwi_2.kmz`);
    if (m != null) { o.src = today; o.srcPub = iso(m); delete o.mode }
  }
  return o;
}

async function gfs() {
  const j = rd('gfs_vr.json'), cyc = j && j.cyc, c0 = cyc ? Date.parse(cyc.replace(/Z$/, ':00:00Z')) : null;
  const o = { have: cyc || null, pub: j && j.pub || null, upd: j && j.upd || null, src: cyc || null, srcPub: null };
  // รอบถัดไปที่อาจพร้อมแล้ว (≥3.5 ชม. หลังเวลารอบ) ใหม่สุดก่อน · ไม่มีไฟล์เลย = ย้อน 2 วัน
  const last = Math.floor((NOW - 3.5 * 36e5) / 216e5) * 216e5;
  for (let t = last, k = 0; t > (c0 || NOW - 2 * 864e5) && k < 8; t -= 216e5, k++) {
    const d = new Date(t), c = String(d.getUTCHours()).padStart(2, '0'), ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
    const m = await head(`${NOM}/pub/data/nccf/com/gfs/prod/gfs.${ymd}/${c}/atmos/gfs.t${c}z.pgrb2.0p25.f180.idx`);
    if (m != null) { o.src = d.toISOString().slice(0, 13) + 'Z'; o.srcPub = iso(m); o.need = true; return o }
  }
  if (!cyc) { o.src = null; return o }
  if (!o.pub) { // ไฟล์ที่ดึงก่อนมีช่อง pub → อ่านเวลาเผยแพร่ของรอบที่มี
    const d = new Date(c0), c = String(d.getUTCHours()).padStart(2, '0'), ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
    const m = await head(`${NOM}/pub/data/nccf/com/gfs/prod/gfs.${ymd}/${c}/atmos/gfs.t${c}z.pgrb2.0p25.f180.idx`); if (m != null) o.pub = o.srcPub = iso(m);
  }
  return o;
}

async function cams() {
  const j = rd('cams_grid.json');
  const o = { have: j && j.run || null, pub: j && j.avail || null, upd: j && j.upd || null };
  const r = await fetch(`${OM}/data/cams_global/static/meta.json`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8e3) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const m = await r.json();
  o.src = new Date(m.last_run_initialisation_time * 1e3).toISOString().slice(0, 13) + 'Z';
  o.srcPub = m.last_run_availability_time ? iso(m.last_run_availability_time * 1e3) : null;
  if (o.src !== o.have && (!o.have || o.src > o.have)) o.need = true;
  else if (!o.pub && o.srcPub) o.pub = o.srcPub; // รอบเดียวกัน (ไฟล์ที่ดึงก่อนมีช่อง avail)
  return o;
}

async function cdd() { // วันแล้งต่อเนื่อง (CDD) กรมอุตุฯ — ภาพรายวันของเมื่อวาน (ไทย) ออก ~09:10 น.
  const j = rd('cdd/index.json'), have = j && j.last || null;
  const o = { have, pub: j && j.lm || null, upd: j && j.upd || null, src: have, srcPub: null };
  const th = new Date(NOW + 7 * 36e5), yest = addD(th.toISOString().slice(0, 10), -1);
  if (have && have >= yest) return o;                                    /* มีของเมื่อวานแล้ว ไม่ต้องถาม */
  if (have && th.getUTCHours() * 60 + th.getUTCMinutes() < 510) return o; /* ก่อน 08:30 น. ต้นทางยังไม่ออก */
  const m = await head(CDD + `DrySpell${yest.slice(8, 10)}${yest.slice(5, 7)}${yest.slice(2, 4)}.gif`);
  if (m != null) { o.src = yest; o.srcPub = iso(m); o.need = true }
  return o;
}

async function rain() { /* ฝนรายวันสถานีกรมอุตุฯ — data/rain/index.json last = วันที่ของฝน (วันตรวจวัด − 1) */
  const j = rd('rain/index.json'), have = j && j.last || null;
  const o = { have, pub: null, upd: j && j.upd || null, src: have, srcPub: null };
  const th = new Date(NOW + 7 * 36e5), yest = addD(th.toISOString().slice(0, 10), -1);
  if (have && have >= yest) return o;
  if (th.getUTCHours() * 60 + th.getUTCMinutes() < 460) return o; /* ก่อน 07:40 น. */
  o.src = yest; o.need = true; return o;
}

async function rsv() { /* อ่างเก็บน้ำ กรมชลฯ — data/rsv/index.json last = วันที่ของข้อมูล, miss = อ่างที่ยังไม่รายงานวันนั้น */
  const j = rd('rsv/index.json'), have = j && j.last || null;
  const o = { have, pub: null, upd: j && j.upd || null, src: have, srcPub: null };
  const th = new Date(NOW + 7 * 36e5), today = th.toISOString().slice(0, 10), hm = th.getUTCHours() * 60 + th.getUTCMinutes();
  if (hm < 480) return o; /* ก่อน 08:00 น. */
  if (!have || have < today) { o.src = today; o.need = true; return o }
  if (j.miss > 0 && hm < 1020 && NOW - Date.parse(j.upd) > 3 * 36e5) o.need = true;
  return o;
}

async function rvr() { /* ระดับน้ำในแม่น้ำ ThaiWater — data/rvr/index.json upd = เวลาที่ดึง · ต้นทางอัปเดตทุก 1–3 ชม. → ดึงทุก 3 ชม. ช่วง 06:30–21:30 น. */
  const j = rd('rvr/index.json'), have = j && j.last || null;
  const o = { have, pub: null, upd: j && j.upd || null, src: null, srcPub: null };
  const th = new Date(NOW + 7 * 36e5), hm = th.getUTCHours() * 60 + th.getUTCMinutes();
  if (hm < 390 || hm > 1290) return o;
  if (!j || !j.upd || NOW - Date.parse(j.upd) > 3 * 36e5) o.need = true;
  /* EWS จากเครื่องผู้ดูแล (fwi_local.js push data/rvr/ews.json) ใหม่กว่ารอบล่าสุด → รวมเข้า index ทันที */
  const e = rd('rvr/ews.json'); if (e && e.at && j && j.upd && Date.parse(e.at) > Date.parse(j.upd)) o.need = true;
  return o;
}

async function swi() { /* ดัชนีน้ำในดิน SWI Copernicus — ไฟล์ของวันที่ D ออก ~23:30–24:00 น. ไทยของวัน D · ยังไม่มีข้อมูล = ถามเมื่อ Secrets มีคีย์แล้ว (env CDSE) */
  const j = rd('swi/index.json'), have = j && j.last || null;
  const o = { have, pub: j && j.pub || null, upd: j && j.upd || null, src: have, srcPub: null };
  if (process.env.CDSE !== 'true') return o;
  const n = new Date(NOW), yest = addD(new Date(NOW + 7 * 36e5).toISOString().slice(0, 10), -1);
  if (have && have >= yest || n.getUTCMinutes() >= 10) return o; /* ถามชั่วโมงละครั้ง — คีย์เสียจะได้ไม่สั่ง wx รัวทุก 15 นาที */
  const W = require('./lib/swi'), r = await fetch(W.listURL(process.env.CDSE_OD || 'https://catalogue.dataspace.copernicus.eu', addD(yest, -4), 1), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(9e3) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const L = W.parseList(await r.json())[0]; if (!L) return o;
  o.src = L.d; o.srcPub = iso(Date.parse(L.pub)); if (!have || L.d > have) o.need = true;
  return o;
}

async function dispatch(need) { // สั่ง workflow wx — คืนข้อความบอกผล
  if (!TOKEN) return 'ไม่มี GITHUB_TOKEN';
  const H = { Authorization: 'Bearer ' + TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': UA };
  const key = need.slice().sort().join(',');
  const r = await fetch(`${GH}/repos/${REPO}/actions/workflows/wx.yml/runs?per_page=5`, { headers: H, signal: AbortSignal.timeout(10e3) });
  if (!r.ok) throw new Error('อ่านรายการ wx ไม่ได้ HTTP ' + r.status);
  const runs = (await r.json()).workflow_runs || [];
  const act = runs.find(x => x.status !== 'completed');
  if (act) return `wx กำลังทำงาน/รอคิว (${act.status}) ไม่สั่งซ้ำ`;
  const same = runs.find(x => (x.display_title || '').includes('[' + key + ']'));
  if (same && NOW - Date.parse(same.created_at) < BACKOFF) return `เพิ่งสั่ง [${key}] เมื่อ ${Math.round((NOW - Date.parse(same.created_at)) / 6e4)} นาทีก่อน (${same.conclusion}) — รอครบ ${BACKOFF / 6e4} นาที`;
  const p = await fetch(`${GH}/repos/${REPO}/actions/workflows/wx.yml/dispatches`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'main', inputs: { need: key, by: 'site' } }), signal: AbortSignal.timeout(10e3) });
  if (p.status !== 204) throw new Error('สั่ง wx ไม่ได้ HTTP ' + p.status + ' ' + (await p.text()).slice(0, 150));
  return `สั่ง wx [${key}] แล้ว`;
}

(async () => {
  const out = { t: iso(NOW), err: {} }, need = [];
  const R = await Promise.allSettled([fwi(), gfs(), cams(), cdd(), rain(), rsv(), rvr(), swi()]);
  ['fwi', 'gfs', 'cams', 'cdd', 'rain', 'rsv', 'rvr', 'swi'].forEach((k, i) => {
    if (R[i].status === 'fulfilled') { const o = R[i].value; if (o.need) need.push(k); delete o.need; out[k] = o }
    else { out.err[k] = String(R[i].reason && R[i].reason.message || R[i].reason).slice(0, 120); out[k] = null }
  });
  out.need = need;
  for (const k of ['fwi', 'gfs', 'cams', 'cdd', 'rain', 'rsv', 'rvr', 'swi']) { const o = out[k]; console.log(k.padEnd(4), o ? `มี ${o.have} · ต้นทาง ${o.src}${o.srcPub ? ' (' + o.srcPub + ')' : ''}${need.includes(k) ? ' → ต้องดึง' : ''}${o.ready === false ? ' (ไฟล์ยังไม่นิ่ง)' : ''}` : 'ตรวจไม่ได้: ' + out.err[k]) }
  if (DISPATCH && need.length) { try { out.wx = await dispatch(need) } catch (e) { out.wx = 'ผิดพลาด: ' + e.message } console.log(out.wx) }
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out));
})().catch(e => { console.error('wx_check:', e.message); process.exit(1) });
