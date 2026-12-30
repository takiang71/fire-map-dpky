// เก็บสะสมจุดความร้อนจริงรายวันจาก Land Fire Alerts Thailand (WFSRU/ThaiREN) เฉพาะในแนวเขตกลุ่มป่า
// ใช้: node scripts/sync_hotspots.js [--from YYYY-MM-DD] [--refetch N] [--dedup-all]
//  --dedup-all = ดึงทุกวันตั้งแต่ --from ใหม่เพื่อตัดระเบียนซ้ำของ API ย้อนหลัง (รวมจุดเดิม + ลบคู่แฝด ไม่เติม FIRMS วันเก่า) ~10 นาที
//  - ดึงตั้งแต่ 3 ส.ค. 2567 (วันแรกที่ API มีข้อมูล — ก่อนหน้านั้นตอบว่าง; ผู้ใช้ขอขยายจาก 1 ต.ค. 68 เมื่อ 11 พ.ย. 69) ทีละวัน · ครั้งต่อไปดึงเฉพาะวันที่ยังไม่มี + ดึงซ้ำ N วันล่าสุด (ค่าเริ่มต้น 7)
//    API ต้นทางเคยตอบว่าง/ไม่ครบย้อนหลังหลายวันแล้วค่อยเติมทีหลัง (24–27 ต.ค. 69) จึงดึงซ้ำเป็นสัปดาห์ และรวมจุดเดิมกับจุดใหม่ (ไม่ลบจุดเดิม)
//  - API ส่งทั้งประเทศ (ช่วงพีค ~1 MB/วัน) สคริปต์กรองเหลือเฉพาะจุดในพื้นที่อนุรักษ์/พื้นที่รับผิดชอบ (GEO ใน index.html)
//  - API ขัดข้อง (ทั้งประเทศ 0 จุด / ขาดบางดาวเทียม / ดึงไม่สำเร็จ) ในช่วง 7 วันล่าสุด → เติมจาก NASA FIRMS (ไฟล์ 7 วันสาธารณะ ไม่ต้องใช้ key)
//    ติดป้าย src='firms' และลบทิ้งเมื่อ API กลับมามีดาวเทียมนั้นในวันนั้น · ตรวจ 30 ต.ค. 69: 28–29 ต.ค. ตรงกับ API 197/197 จุด (ห่าง ~70 ม., เวลา ±3 นาที, ความเชื่อมั่นและตำบลตรง)
//  - ผลลัพธ์: data/hotspots_api.json + ฝังลง index.html (<script type="application/json" id="adata">)
//    + จุดใน "พื้นที่เฝ้าระวังเป็นพิเศษ" (watchAt, นอกแนวเขตกลุ่มป่า เช่น โรงเรียนนายร้อยพระจุลจอมเกล้า — ผู้ใช้ขอ 6 พ.ย. 69) เก็บในที่เดียวกัน (ช่อง wa) แต่ฝังแยกเป็นบล็อก wadata ไม่ปนกับ adata
//      วันที่ยังไม่เคยดึงพร้อมตัวกรองพื้นที่เฝ้าระวัง (store.wdays) ถูกดึงใหม่ทั้งหมดครั้งเดียว (เพิ่มพื้นที่ใหม่ = ลบ wdays ทิ้งแล้วรันใหม่)
//    + data/FY2569_SNPP_ทั้งกลุ่มป่า.csv (จุด Suomi NPP ปีงบ 2569 ทั้งหมด พร้อมคอลัมน์ว่าอยู่ในข้อมูลกรมอุทยานฯ หรือไม่)
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const H = path.join(ROOT, 'index.html'), OUT = path.join(ROOT, 'data', 'hotspots_api.json');
const API = 'https://wildlandfire.thairen.net.th/landfirealertsmap_thailand/api/alerts';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null };
const FROM = arg('--from') || '2024-08-03', REFETCH = +(arg('--refetch') || 7), CONC = 3, ALL = process.argv.includes('--dedup-all');
const { featDups } = require('./lib/dedup'); // ระเบียนซ้ำทั้งรอบดาวเทียมของ API (ก.ย. 68 – มี.ค. 69)

// บันทึกผลลง data/sync.log ด้วย (ตั้งรันอัตโนมัติผ่าน Task Scheduler จะไม่มีหน้าจอให้ดู) · ตัดให้เหลือ ~200 KB
const LOG = path.join(ROOT, 'data', 'sync.log');
try { if (fs.statSync(LOG).size > 200e3) fs.writeFileSync(LOG, fs.readFileSync(LOG, 'utf8').slice(-100e3)) } catch (e) {}
const stamp = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 19).replace('T', ' ');
const log0 = console.log;
console.log = (...a) => { log0(...a); fs.appendFileSync(LOG, `[${stamp()}] ` + a.map(v => typeof v === 'string' ? v : JSON.stringify(v)).join(' ') + '\n') };
process.on('uncaughtException', e => { console.log('ผิดพลาด:', e.stack || String(e)); process.exit(1) });
// กันรันซ้อน (เช่น รอบที่พลาดไปมารันพร้อมรอบปกติ) — ล็อกเก่ากว่า 1 ชม. ถือว่าค้าง
const LOCK = path.join(ROOT, 'data', '.sync.lock');
try { if (Date.now() - fs.statSync(LOCK).mtimeMs < 36e5) { console.log('มีการรันอยู่แล้ว ข้ามรอบนี้'); process.exit(0) } } catch (e) {}
fs.writeFileSync(LOCK, String(process.pid));
process.on('exit', () => { try { fs.unlinkSync(LOCK) } catch (e) {} });
// เขียนแบบไฟล์ชั่วคราวแล้วเปลี่ยนชื่อ เพื่อไม่ให้ไฟล์ขาดครึ่งถ้าถูกเปิด/ปิดเครื่องระหว่างเขียน
const writeSafe = (f, s) => { fs.writeFileSync(f + '.tmp', s); fs.renameSync(f + '.tmp', f) };

const { html, block, GEO, where, SBP, WATCH, watchAt } = require('./lib/area');
const HDATA = JSON.parse(block('hdata')[1]);

// --- วันที่ (วันตามเวลาไทย นับจาก 1970-01-01 แบบเดียวกับ hdata) ---
const dayOf = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const isoOf = d => new Date(d * 864e5).toISOString().slice(0, 10);
const today = Math.floor((Date.now() + 7 * 36e5) / 864e5);

// --- ดึงหนึ่งวัน (ลองซ้ำ 3 ครั้ง) ---
async function fetchDay(d) {
  const s = isoOf(d), url = `${API}?start_date=${s}T00:00:00&end_date=${s}T23:59:59&reserved_only=0&protected_only=0`;
  for (let k = 1; ; k++) try {
    const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(180e3) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(), out = [], D = featDups(j.features || []), dup = new Set();
    for (const [i, f] of (j.features || []).entries()) {
      const p = f.properties || {}, [lon, lat] = f.geometry.coordinates, w = where(lon, lat), wa = watchAt(lon, lat);
      if ((!w && !wa) || !p.full_date) continue;
      if (D.has(i)) { dup.add(String(p.unique_id || '')); continue } // คู่แฝดของจุดอื่นในรอบเดียวกัน (scripts/lib/dedup.js)
      out.push({ d: dayOf(p.full_date), t: +p.full_date.slice(11, 13) * 100 + +p.full_date.slice(14, 16), la: Math.round(lat * 1e5), lo: Math.round(lon * 1e5),
        sat: String(p.satellite_name || 'ไม่ระบุ').trim(), cf: String(p.confidence || 'ไม่ระบุ').trim(),
        pv: (p.province_name_th || 'ไม่ระบุ').trim(), am: (p.district_name_th || 'ไม่ระบุ').trim(), tm: (p.subdistrict_name_th || 'ไม่ระบุ').trim(),
        ...(w || {}), ...(wa ? { wa } : {}), uid: String(p.unique_id || '') });
    }
    return { n: (j.features || []).length, out, dup, nd: D.size, sats: new Set((j.features || []).map(f => String((f.properties || {}).satellite_name || '').trim())),
      scans: [...new Set((j.features || []).map(f => String((f.properties || {}).satellite_name || '').trim() + '|' + (f.properties || {}).full_date))].map(k => [k.slice(0, k.indexOf('|')), Date.parse(k.slice(k.indexOf('|') + 1).replace(' ', 'T') + '+07:00')]) };
  } catch (e) {
    if (k >= 3) throw new Error(`${s}: ${e.message}`);
    await new Promise(r => setTimeout(r, 3000 * k));
  }
}

// --- NASA FIRMS (scripts/lib/firms.js): 7 วันล่าสุดใช้ไฟล์สาธารณะ · เก่ากว่านั้นต้องมี FIRMS_KEY ---
const FM = require('./lib/firms');
const PG = require('./lib/passgap'); // วันที่ API มีดาวเทียมนั้นแต่ขาดบางรอบ (30 ธ.ค. 69)
const SATS = ['SNPP', 'NOAA20', 'NOAA21'], SNPP_END = Date.UTC(2026, 10, 2) / 864e5; // Suomi NPP หยุดส่งข้อมูล 2 พ.ย. 69 20:00 น.

// --- ข้อมูลเดิม ---
let store = { days: {}, recs: [] };
if (fs.existsSync(OUT)) store = JSON.parse(fs.readFileSync(OUT, 'utf8')).raw || store;
store.wdays = store.wdays || {}; // วันที่ดึงแล้วพร้อมกรองพื้นที่เฝ้าระวังเป็นพิเศษ

(async () => {
  const todo = [], days0 = new Set(Object.keys(store.days).map(Number));
  for (let d = dayOf(FROM); d <= today; d++) if (ALL || !(d in store.days) || !(d in store.wdays) || d > today - REFETCH) todo.push(d);
  console.log(`ดึง ${todo.length} วัน (${todo.length ? isoOf(todo[0]) + ' → ' + isoOf(todo[todo.length - 1]) : '-'})`);
  const got = {}, fail = [], empty = [], apiSats = {}, apiScans = {}, dupOf = {};
  let ndup = 0;
  let i = 0, done = 0, nat = 0;
  await Promise.all(Array.from({ length: CONC }, async () => {
    while (i < todo.length) {
      const d = todo[i++];
      // ทั้งประเทศ 0 จุด = API ขัดข้องบ่อยกว่าไม่มีไฟจริง (เคยตอบว่างย้อนหลังหลายวัน 27 ต.ค. 69) → คงข้อมูลเดิมไว้ ไม่บันทึกว่าเสร็จ รอบหน้าดึงใหม่
      try { const r = await fetchDay(d); apiSats[d] = r.sats; apiScans[d] = r.scans; if (r.n) { got[d] = r.out; dupOf[d] = r.dup; ndup += r.nd } else empty.push(isoOf(d)); nat += r.n } catch (e) { fail.push(e.message) }
      if (++done % 20 === 0 || done === todo.length) console.log(`  ${done}/${todo.length} วัน · ทั้งประเทศ ${nat} จุด`);
    }
  }));
  // รวมจุดของวันที่ดึงสำเร็จกับจุดเดิม กันซ้ำด้วย unique_id — ไม่แทนที่ทั้งวัน เพราะ API อาจตอบไม่ครบ (เช่น 27 ต.ค. 69 มีแค่ NOAA-21) แล้วจุดเดิมที่ครบกว่าจะหาย
  const fetched = new Set(Object.keys(got).map(Number));
  let ndel = 0;
  const byId = new Map(store.recs.map(r => [r.uid || `${r.d}|${r.t}|${r.la}|${r.lo}|${r.sat}`, r]));
  for (const d of fetched) {
    const wOnly = !ALL && days0.has(d) && d <= today - REFETCH; // วันเก่าที่ดึงซ้ำเพื่อพื้นที่เฝ้าระวังเท่านั้น → รับเฉพาะจุดในพื้นที่เฝ้าระวัง (ไม่แตะจุดของกลุ่มป่า)
    for (const r of got[d]) if (!wOnly || (r.wa && !r.ar)) byId.set(r.uid || `${r.d}|${r.t}|${r.la}|${r.lo}|${r.sat}`, r);
    for (const u of dupOf[d]) if (u && byId.delete(u)) ndel++; // คู่แฝดที่เคยเก็บไว้ (รวมวันเก่าที่ดึงซ้ำ) → ลบ
    if (d < today) { store.days[d] = 0; store.wdays[d] = 1 } // วันนี้ยังไม่ครบ ไม่บันทึกว่าเสร็จ
  }
  // --- เติมจาก NASA FIRMS เฉพาะวัน/ดาวเทียมที่ API ไม่มี ---
  const all0 = [...byId.values()];
  for (const [k, r] of byId) if (FM.stale(r, apiSats[r.d], all0, apiScans[r.d])) byId.delete(k); // API กลับมาแล้ว ใช้ของ API
  // เติม FIRMS เฉพาะวันที่ดึงตามรอบปกติ (ยังไม่เคยดึง/ดึงซ้ำ 7 วันล่าสุด) — วันเก่าที่ดึงซ้ำเพียงเพื่อเก็บจุดพื้นที่เฝ้าระวัง (wdays) ไม่เติม ไม่ให้ยอดย้อนหลังของกลุ่มป่าเปลี่ยน
  const TLE = PG.loadTle(ROOT);
  const need = todo.filter(d => d < today && (!days0.has(d) || d > today - REFETCH)).map(d => [d, SATS.filter(s => (s !== 'SNPP' || d <= SNPP_END) && !(apiSats[d] && apiSats[d].has(s)))]).map(([d, m]) => {
    // ดวงที่ API มีในวันนั้น แต่ขาดบางรอบ (เฉพาะ 7 วันล่าสุด — ใช้ไฟล์สาธารณะและวงโคจรปัจจุบัน) · วันไทย d = UTC d วันก่อน 17:00 – 17:00
    const t0 = d * 864e5 - 7 * 36e5, on = SATS.filter(s => apiSats[d] && apiSats[d].has(s));
    return [d, m, d >= today - 6 && on.length ? PG.gaps(TLE, apiScans[d], t0, Math.min(t0 + 864e5 - 1, Date.now() - PG.LATE), on) : []];
  }).filter(x => x[1].length || x[2].length);
  if (need.length) {
    const old = [...byId.values()].filter(r => r.src !== 'firms' || r.fill), F = [], skip = [];
    const add = L => { let n = 0; for (const r of L) { const m = need.find(x => x[0] === r.d); if (!m || !(m[1].includes(r.sat) || PG.inGap(m[2], r.sat, PG.recMs(r))) || old.some(o => FM.same(o, r))) continue; byId.set(r.uid, r); n++ } return n };
    const rec = need.filter(x => x[0] >= today - 6), oldD = need.filter(x => x[0] < today - 6 && x[1].length);
    try { if (rec.length) F.push(add(await FM.recent())) } catch (e) { console.log('ดึง NASA FIRMS (7 วัน) ไม่สำเร็จ:', e.message) }
    // วันเก่ากว่า 7 วัน (เช่น API ว่างมานาน) ต้องใช้ MAP_KEY — ขอทีละดาวเทียมตามช่วงวันต่ำสุด–สูงสุด
    if (oldD.length) {
      if (!FM.key()) skip.push('เก่ากว่า 7 วัน ' + oldD.length + ' วัน ต้องตั้ง FIRMS_KEY');
      else for (const s of SATS) { const D = oldD.filter(x => x[1].includes(s)).map(x => x[0]).sort((x, y) => x - y); if (!D.length) continue;
        // ขอเฉพาะช่วงวันที่ขาดจริง (วันติดกันห่าง ≤4 วันรวมเป็นช่วงเดียว) — เดิมขอตั้งแต่วันแรกถึงวันสุดท้ายที่ขาด ซึ่งยาวหลายร้อยวันเมื่อขยาย FROM ถึง ส.ค. 67
        for (let i = 0; i < D.length;) { let j = i; while (j + 1 < D.length && D[j + 1] - D[j] <= 4) j++;
          try { F.push(add(await FM.area(s, D[i], D[j], console.log))) } catch (e) { console.log('ดึง NASA FIRMS ไม่สำเร็จ:', e.message) } i = j + 1 } }
    }
    console.log('API ขาดข้อมูล', need.length, 'วัน (' + need.slice(0, 8).map(([d, m, g]) => isoOf(d) + ' ' + m.concat(g.map(p => 'รอบ ' + PG.label(p))).join('/')).join(', ') + (need.length > 8 ? ', …' : '') + ') → เติมจาก NASA FIRMS', F.reduce((a, b) => a + b, 0), 'จุด' + (skip.length ? ' · ' + skip.join(', ') : ''));
  }
  // --- ตัดจุดซ้ำของ API ไทย (ผู้ใช้สั่ง 30 ต.ค. 69 · เปลี่ยนวิธี 11 พ.ย. 69) ---
  // API ส่งทั้งรอบดาวเทียมมาสองชุด (17 ก.ย. 68 – 4 มี.ค. 69) → ตรวจทั้งประเทศรายรอบใน fetchDay (scripts/lib/dedup.js) แล้วลบคู่แฝดด้านบน
  // เกณฑ์เดิม (ในแนวเขต เวลาต่าง 1–3 นาที ห่าง <150 หน่วย) ไม่จับคู่แฝดเวลาเดียวกัน — ตรวจกับ FIRMS แล้วเหลือเกิน 62 จุด · ไม่แตะ hdata (Excel กรมอุทยานฯ)
  if (ndup || ndel) console.log(`ระเบียนซ้ำของ API ทั้งประเทศ ${ndup} จุด · ลบจากที่เก็บ ${ndel} จุด`);
  store.recs = [...byId.values()].sort((a, b) => a.d - b.d || a.t - b.t || a.la - b.la);
  for (const r of store.recs) if (r.d in store.days && fetched.has(r.d)) store.days[r.d]++;

  // จับคู่กับข้อมูลกรมอุทยานฯ (Excel → hdata ด้วย excel_to_hdata.js): วันเดียวกัน เวลาต่างไม่เกิน 10 นาที ห่างไม่เกิน ~400 ม.
  const hd = HDATA.r.filter(a => a[0] >= dayOf(FROM));
  const mins = t => Math.floor(t / 100) * 60 + t % 100;
  // จับคู่แบบหนึ่งต่อหนึ่ง (จุดใกล้สุดก่อน) เฉพาะ Suomi NPP — พิกเซล VIIRS ห่างกันแค่ ~375 ม. จึงห้ามจุดเดียวจับหลายจุด
  const pairs = [];
  store.recs.forEach((r, ri) => { r.dnp = 0; if (r.sat !== 'SNPP' || !r.ar) return; hd.forEach((a, ai) => { if (a[0] === r.d && Math.abs(mins(a[1]) - mins(r.t)) <= 10) { const dd = Math.hypot(a[2] - r.la, a[3] - r.lo); if (dd < 400) pairs.push([dd, ri, ai]) } }) });
  const usedR = new Set(), usedA = new Set();
  for (const [, ri, ai] of pairs.sort((x, y) => x[0] - y[0])) if (!usedR.has(ri) && !usedA.has(ai)) { usedR.add(ri); usedA.add(ai); store.recs[ri].dnp = 1 }
  if (hd.length > usedA.size) console.log('จุดของกรมอุทยานฯ ที่ไม่พบใน API', hd.length - usedA.size, 'จุด');

  // เข้ารหัส dictionary แบบ hdata (เล็กพอจะฝังในหน้าเว็บ)
  const K = ['sat', 'cf', 'pv', 'am', 'tm', 'ar', 'st', 'sb'], D = Object.fromEntries(K.map(k => [k, []]));
  const ix = (k, v) => { let n = D[k].indexOf(v); if (n < 0) { n = D[k].length; D[k].push(v) } return n };
  const last = Math.max(-1, ...Object.keys(store.days).map(Number));
  // จุดย้อนหลังก่อนที่ API มีข้อมูล (NASA FIRMS ปีงบ 2561 – 2 ส.ค. 67 จาก scripts/firms_hist.js) ต่อไว้หน้าข้อมูล API — ช่องสุดท้าย 1 = NASA FIRMS
  //   from = วันแรกของข้อมูลทั้งชุด (หน้าเว็บ hcA0: ก่อนวันนี้จึงใช้จุดกรมอุทยานฯ) · api0 = วันแรกของ API ไทย
  const HIST = (() => { try { const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'hotspots_hist.json'), 'utf8')); return { from: j.from, recs: j.recs.filter(r => r.ar && r.d < dayOf(FROM)), wa: j.recs.filter(r => r.wa && r.d < dayOf(FROM)) } } catch (e) { return { recs: [], wa: [] } } })();
  const enc = {
    v: 1, upd: new Date().toISOString(), from: HIST.recs.length ? HIST.from : FROM, api0: FROM, to: last >= 0 ? isoOf(last) : null, ...D,
    r: HIST.recs.concat(store.recs.filter(r => r.ar)).map(r => [r.d, r.t, r.la, r.lo, ix('sat', r.sat), ix('cf', r.cf), ix('pv', r.pv), ix('am', r.am), ix('tm', r.tm + '|' + r.am), ix('ar', r.ar), ix('st', r.st), ix('sb', SBP[r.pv] || r.sb), r.dnp || 0].concat(r.src === 'firms' ? [1] : [])),
  };
  writeSafe(OUT, JSON.stringify({ enc, raw: store }));
  const s = JSON.stringify(enc);
  let h = fs.readFileSync(H, 'utf8');
  if (block('adata')) h = h.replace(/(<script type="application\/json" id="adata">)[\s\S]*?(<\/script>)/, (_, a, b) => a + s + b);
  else h = h.replace(/(<script type="application\/json" id="hdata">[\s\S]*?<\/script>)/, m => m + '\n<script type="application/json" id="adata">' + s + '</script>');
  // พื้นที่เฝ้าระวังเป็นพิเศษ → บล็อก wadata (หน้าเว็บ: แท็บ "พื้นที่เฝ้าระวังพิเศษ" ในการ์ดสถิติ · build_site: watch.json)
  //   {v, upd, from, to, ids[], sat[], cf[], tm[] ("ตำบล|อำเภอ|จังหวัด"), r:[[day, hhmm, lat*1e5, lon*1e5, sat, cf, tm, พื้นที่ (ดัชนีใน ids), 1=NASA FIRMS]]}
  if (WATCH.length) {
    const WD = { sat: [], cf: [], tm: [] }, wi = (k, v) => { let n = WD[k].indexOf(v); if (n < 0) { n = WD[k].length; WD[k].push(v) } return n }, ids = WATCH.map(a => a.id);
    const wl = Math.max(-1, ...Object.keys(store.wdays).map(Number));
    const wenc = { v: 1, upd: enc.upd, from: HIST.wa.length ? HIST.from : FROM, to: wl >= 0 ? isoOf(Math.min(wl, last)) : null, ids, ...WD,
      r: HIST.wa.filter(r => ids.includes(r.wa)).concat(store.recs.filter(r => r.wa && ids.includes(r.wa))).map(r => [r.d, r.t, r.la, r.lo, wi('sat', r.sat), wi('cf', r.cf), wi('tm', [r.tm, r.am, r.pv].join('|')), ids.indexOf(r.wa)].concat(r.src === 'firms' ? [1] : [])) };
    const ws = JSON.stringify(wenc);
    if (/<script type="application\/json" id="wadata">/.test(h)) h = h.replace(/(<script type="application\/json" id="wadata">)[\s\S]*?(<\/script>)/, (_, a, b) => a + ws + b);
    else h = h.replace(/(<script type="application\/json" id="wdata">[\s\S]*?<\/script>)/, m => m + '\n<script type="application/json" id="wadata">' + ws + '</script>');
    const wc = {}; wenc.r.forEach(r => { const k = ids[r[7]] + ' ' + WD.sat[r[4]]; wc[k] = (wc[k] || 0) + 1 });
    console.log('พื้นที่เฝ้าระวังเป็นพิเศษ', wenc.r.length, 'จุด', wc);
  }
  writeSafe(H, h);

  // CSV ปีงบ 2569 เฉพาะ Suomi NPP (ทั้งพื้นที่กลุ่มป่า)
  const f69 = store.recs.filter(r => r.ar && r.d >= dayOf('2025-10-01') && r.d <= dayOf('2026-09-30') && r.sat === 'SNPP');
  const q = v => /[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v;
  const csv = ['วันที่,เวลา,ดาวเทียม,ความเชื่อมั่น,ละติจูด,ลองจิจูด,ตำบล,อำเภอ,จังหวัด,พื้นที่อนุรักษ์,สถานีควบคุมไฟป่า,สำนักบริหารพื้นที่อนุรักษ์,อยู่ในข้อมูลกรมอุทยานฯ']
    .concat(f69.map(r => [isoOf(r.d), String(r.t).padStart(4, '0').replace(/(..)$/, ':$1'), 'Suomi NPP', r.cf, (r.la / 1e5).toFixed(5), (r.lo / 1e5).toFixed(5), r.tm, r.am, r.pv, r.ar, r.st, SBP[r.pv] || r.sb, r.dnp ? 'ใช่' : 'ไม่ใช่'].map(q).join(',')));
  fs.writeFileSync(path.join(ROOT, 'data', 'FY2569_SNPP_ทั้งกลุ่มป่า.csv'), '﻿' + csv.join('\r\n'));

  const fyOf = d => { const x = new Date(d * 864e5); return x.getUTCFullYear() + 543 + (x.getUTCMonth() >= 9 ? 1 : 0) };
  const cnt = {}; store.recs.filter(r => r.ar).forEach(r => { const k = fyOf(r.d) + ' ' + r.sat; cnt[k] = (cnt[k] || 0) + 1 });
  console.log('ในแนวเขต', store.recs.filter(r => r.ar).length, 'จุด', cnt, '· ฝังใน index.html', (s.length / 1024).toFixed(1), 'KB');
  for (const Y of [2568, 2569]) { const a = dayOf((Y - 544) + '-10-01'), b = dayOf((Y - 543) + '-09-30'), A = store.recs.filter(r => r.ar && r.sat === 'SNPP' && r.d >= a && r.d <= b);
    console.log(`ปีงบ ${Y} SNPP`, A.length, 'จุด · ตรงกับข้อมูลกรมอุทยานฯ', A.filter(r => r.dnp).length, 'จาก', hd.filter(x => x[0] >= a && x[0] <= b).length) }
  if (empty.length) console.log('API ตอบว่างทั้งประเทศ', empty.length, 'วัน (คงข้อมูลเดิม รอบหน้าดึงใหม่):', empty.join(', '));
  if (fail.length) { console.log('ดึงไม่สำเร็จ', fail.length, 'วัน (รันใหม่จะลองวันเหล่านี้อีก):', fail.slice(0, 5)); process.exitCode = 1 }
})();
