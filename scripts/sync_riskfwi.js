// FWI (ตัวเลข) สำหรับดัชนีเสี่ยงไฟป่าล่วงหน้า F2 — คำนวณเองจากอากาศพยากรณ์ของ Open-Meteo ด้วย risk.fwiDay
// ผู้ใช้สั่ง 2 ธ.ค. 69 "ใช้แทน TFDRS ทั้งหมด" (FDRS กรมอุทยานฯ ให้แค่ชั้น 4 ระดับ ไม่มีตัวเลข) → ดัชนีเสี่ยงคำนวณ FWI เอง
//   = วิธีเดียวกับตอนสร้างโมเดล M2 (risk_backtest.js: ERA5 รายวัน Tmax/RHmin/ลมสูงสุด/ฝนรวม → fwiDay ที่จุดกริด 0.25° ของหน่วย)
//   ต่างกันแค่แหล่งอากาศ: Open-Meteo forecast (ย้อนหลัง 92 วันให้ DC/DMC ตั้งตัว + พยากรณ์ 3 วัน) แทน ERA5
// ผล data/risk/fwi_om.json {v,src,upd,d (วันนี้),days:[วันที่…],g:{"la,lo":[[FFMC,DMC,DC,ISI,BUI,FWI] ต่อวันใน days]}} — risksum.riskDays อ่าน
// รันใน sync.yml (วันละครั้ง: รอบแรกของวัน · มีของวันนี้แล้ว = จบทันที) · ใช้: node scripts/sync_riskfwi.js [--force]
'use strict';
const fs = require('fs'), path = require('path');
const R = require('./lib/risk'), { points, units } = require('./lib/risksum');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'data', 'risk', 'fwi_om.json');
const API = process.env.OM_API || 'https://api.open-meteo.com';
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)';
const FORCE = process.argv.includes('--force'), NOW = process.env.RF_NOW ? Date.parse(process.env.RF_NOW) : Date.now();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const gkey = (la, lo) => `${(Math.round(la * 4) / 4).toFixed(2)},${(Math.round(lo * 4) / 4).toFixed(2)}`; /* เหมือน risk_backtest units().g */
(async () => {
  const today = new Date(NOW + 7 * 36e5).toISOString().slice(0, 10);
  let prev = null; try { prev = JSON.parse(fs.readFileSync(OUT, 'utf8')) } catch (e) { }
  if (prev && prev.d === today && !FORCE) return console.log('FWI ของดัชนีเสี่ยง วันที่', today, 'มีอยู่แล้ว');
  const U = units(points([])), G = new Set();
  for (const kind of Object.keys(U)) for (const u of Object.values(U[kind])) G.add(gkey(u.la, u.lo));
  const grids = [...G].sort(); console.log('จุดกริด 0.25°:', grids.length);
  const out = {}; let days = null;
  for (let i = 0; i < grids.length; i += 20) {
    const gs = grids.slice(i, i + 20);
    const u = `${API}/v1/forecast?latitude=${gs.map(g => g.split(',')[0]).join(',')}&longitude=${gs.map(g => g.split(',')[1]).join(',')}&daily=temperature_2m_max,relative_humidity_2m_min,wind_speed_10m_max,precipitation_sum&past_days=92&forecast_days=3&timezone=Asia%2FBangkok`;
    let j = null;
    for (let t = 0; t < 4 && !j; t++) {
      try { const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(90e3) });
        if (r.status === 429) { console.log('  429 รอ 65 วิ'); await sleep(65e3); continue }
        if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 150)); j = await r.json() }
      catch (e) { if (t === 3) throw e; await sleep(5e3 * (t + 1)) }
    }
    if (!j) throw new Error('ดึงอากาศจาก Open-Meteo ไม่ได้ (429 ซ้ำ)');
    (Array.isArray(j) ? j : [j]).forEach((x, k) => {
      const d = x.daily, la = +gs[k].split(',')[0], rows = []; let p = null;
      for (let q = 0; q < d.time.length; q++) {
        if (d.temperature_2m_max[q] == null || d.relative_humidity_2m_min[q] == null) { rows.push(null); continue }
        const m = +d.time[q].slice(5, 7);
        p = R.fwiDay(p, { t: d.temperature_2m_max[q], h: d.relative_humidity_2m_min[q], w: d.wind_speed_10m_max[q] || 0, p: d.precipitation_sum[q] || 0 }, la, m);
        rows.push(p);
      }
      const i0 = d.time.indexOf(today) - 1; if (i0 < 0) throw new Error('คำตอบไม่มีวันนี้ ' + today);
      if (!days) days = d.time.slice(i0);
      const r1 = v => Math.round(v * 10) / 10;
      out[gs[k]] = rows.slice(i0).map(x => x ? [r1(x.ffmc), r1(x.dmc), r1(x.dc), r1(x.isi), r1(x.bui), r1(x.fwi)] : null);
    });
    if (i + 20 < grids.length) await sleep(3000);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const o = { v: 1, src: 'Open-Meteo forecast (Tmax/RHmin/ลมสูงสุด/ฝนรวมรายวัน ย้อนหลัง 92 วัน + พยากรณ์) → risk.fwiDay — วิธีเดียวกับ risk_backtest (ERA5)', upd: new Date().toISOString(), d: today, days, g: out };
  fs.writeFileSync(OUT + '.tmp', JSON.stringify(o)); fs.renameSync(OUT + '.tmp', OUT);
  const all = Object.values(out).map(r => r[1] && r[1][5]).filter(x => x != null);
  console.log(`เขียน data/risk/fwi_om.json ${grids.length} จุด · วัน ${days.join(', ')} · FWI วันนี้ เฉลี่ย ${(all.reduce((s, x) => s + x, 0) / all.length).toFixed(1)} (${Math.min(...all)}–${Math.max(...all)})`);
})().catch(e => { console.error('sync_riskfwi:', e.message); process.exit(1) });
