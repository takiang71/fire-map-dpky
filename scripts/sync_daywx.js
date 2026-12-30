// อากาศพยากรณ์วันนี้ + 2 วัน เฉลี่ยทั่วแนวเขตกลุ่มป่า สำหรับกล่อง "สรุปวันนี้" (DW) → data/daywx.json — docs/arch/ui/46-dw.md
// Open-Meteo รายชั่วโมงที่จุดทุก 0.1° ในแนวเขต (scripts/lib/daysum.js points) · ชั่วโมงที่ผ่านไปแล้วของวันนี้มากับคำตอบด้วย ค่าสุดของวันจึงครบวันเสมอ
// รันทุกรอบของ sync.yml (4 รอบ/วัน) · ดึงไม่ได้ = คงไฟล์เดิม (มีพยากรณ์ล่วงหน้า 2 วันสำรองอยู่) · ใช้: node scripts/sync_daywx.js
'use strict';
const fs = require('fs'), path = require('path');
const { points, dayStats, vrBest, vrPick } = require('./lib/daysum'), { vrSummary } = require('./lib/vrsum');
const OUT = path.join(__dirname, '..', 'data', 'daywx.json'), API = process.env.OM_API || 'https://api.open-meteo.com';
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)';
const V = { t: 'temperature_2m', h: 'relative_humidity_2m', g: 'wind_gusts_10m', r: 'precipitation' };
const NOW = process.env.DAYWX_NOW ? Date.parse(process.env.DAYWX_NOW) : Date.now();
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const P = points(), H = [];
  for (let i = 0; i < P.length; i += 50) {
    const S = P.slice(i, i + 50), u = `${API}/v1/forecast?latitude=${S.map(p => p[1])}&longitude=${S.map(p => p[0])}&hourly=${Object.values(V)}&wind_speed_unit=kmh&forecast_days=3&timezone=Asia%2FBangkok`;
    let j = null;
    for (let a = 0; !j; a++) try {
      const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45e3) });
      if (r.status === 429 && a < 2) { console.log('429 รอ 65 วิ'); await sleep(65e3); continue }
      if (!r.ok) throw new Error('HTTP ' + r.status); j = await r.json();
    } catch (e) { if (a >= 2) throw e; await sleep(4e3 * (a + 1)) }
    j = Array.isArray(j) ? j : [j]; if (j.length !== S.length) throw new Error(`ได้ ${j.length} จาก ${S.length} จุด`);
    for (const x of j) { const o = { time: x.hourly.time }; for (const k in V) o[k] = x.hourly[V[k]]; H.push(o) }
  }
  const days = dayStats(P, H); if (!days.length || !days[0].t) throw new Error('คำตอบไม่มีค่ารายวัน');
  /* อัตราระบายอากาศที่ครอบวันมากที่สุดของแต่ละวัน (จาก data/gfs_vr.json) — ทิ้งวันที่ผ่านไปแล้ว */
  let old = {}; try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')).vr || {} } catch (e) { }
  const S = vrSummary(NOW, 3, process.env.DAYWX_VR || undefined), vr = {};
  for (const { d } of days) { const v = vrBest(vrPick(S && S.days.find(x => x.d === d)), old[d]); if (v) vr[d] = v }
  fs.writeFileSync(OUT + '.tmp', JSON.stringify({ v: 1, src: 'Open-Meteo พยากรณ์รายชั่วโมง', n: P.length, upd: new Date().toISOString(), days, vr })); fs.renameSync(OUT + '.tmp', OUT);
  console.log(`data/daywx.json ${P.length} จุด ·`, JSON.stringify(days[0]));
})().catch(e => { console.error('sync_daywx:', e.message); process.exitCode = 1 });
