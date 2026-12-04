// เก็บฝนรายวันของสถานีกรมอุตุฯ ทุกสถานี (TMD API WeatherToday V2) → data/rain/ (ผู้ใช้สั่ง 4 ธ.ค. 69 "เก็บเลย")
// เหตุผล: ต้นทางให้เฉพาะฝน 24 ชม. ล่าสุด (ถึง 07:00 น.) ไม่มีย้อนหลัง → เก็บเองทุกวันเพื่อตรวจแผนที่ CDD และนับวันแล้งรายสถานีได้จริง
//   data/rain/st.json          {wmo:[ชื่อ, lat, lon, จังหวัด]}
//   data/rain/m/<YYYY-MM>.json {วันที่ของฝน:{wmo:มม.|null}}   (แยกรายเดือน — commit รายวันแก้แค่ไฟล์เดือนนี้)
//   data/rain/index.json       {src, def, upd, obs, last, days, cdd:{wmo:[n, ge(0/1), วันฝนล่าสุด|null]}}
//     วันที่ของฝน = วันตรวจวัด − 1 (ฝน 07:00 น. วันนั้น → 07:00 น. วันถัดไป) ตรงกับวันที่ของแผนที่ CDD — ดู lib/rain.js
//     cdd ge=1 = นับชนต้นประวัติ/วันที่ขาด (ค่าจริง ≥ n)
// รันซ้ำได้: วันเดียวกันเขียนทับค่าเดิม · ต้นทางยังไม่ออกรอบใหม่ = ไม่มีอะไรเปลี่ยน
// คีย์: ใช้คีย์ตัวอย่างที่หน้า data.tmd.go.th/api/index1.php เผยแพร่ (uid=api) — ถ้าลงทะเบียนแล้วตั้ง env TMD_UID / TMD_UKEY
// ใช้: node scripts/sync_rain.js   (env TMD_API ทดสอบ, RAIN_FILE อ่านจากไฟล์แทนเครือข่าย)
const fs = require('fs'), path = require('path');
const R = require('./lib/rain');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'data', 'rain'), MD = path.join(DIR, 'm');
const API = process.env.TMD_API || 'https://data.tmd.go.th/api/WeatherToday/V2/';
const UID = process.env.TMD_UID || 'api', KEY = process.env.TMD_UKEY || 'api12345';
const UA = 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)';
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { return d } };

async function load() {
  if (process.env.RAIN_FILE) return JSON.parse(fs.readFileSync(process.env.RAIN_FILE, 'utf8'));
  const u = `${API}?uid=${encodeURIComponent(UID)}&ukey=${encodeURIComponent(KEY)}&format=json`;
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(45e3) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const t = await r.text();
      try { return JSON.parse(t) } catch (e) { throw new Error('ไม่ใช่ JSON: ' + t.slice(0, 120).replace(/\s+/g, ' ')) }
    } catch (e) { if (k === 2) throw e; await new Promise(f => setTimeout(f, 5e3 * (k + 1))) }
  }
}

(async () => {
  const p = R.parse(await load());
  fs.mkdirSync(MD, { recursive: true });
  const st = Object.assign(rd(path.join(DIR, 'st.json'), {}), p.st);
  fs.writeFileSync(path.join(DIR, 'st.json'), JSON.stringify(sortK(st)));
  const mf = path.join(MD, p.day.slice(0, 7) + '.json'), M = rd(mf, {});
  M[p.day] = sortK(p.v);
  fs.writeFileSync(mf, JSON.stringify(sortK(M)));
  /* รวมทุกเดือนที่มี แล้วนับวันแล้งต่อเนื่องรายสถานี ณ วันล่าสุด */
  const D = {};
  for (const f of fs.readdirSync(MD).filter(f => /^\d{4}-\d{2}\.json$/.test(f))) Object.assign(D, rd(path.join(MD, f), {}));
  const days = Object.keys(D).sort(), last = days[days.length - 1];
  const cdd = {};
  for (const id of Object.keys(st).sort()) { const c = R.stCdd(D, id, last); cdd[id] = [c.n, c.ge ? 1 : 0, c.rain] }
  const J = {
    src: 'กรมอุตุนิยมวิทยา — TMD API WeatherToday (data.tmd.go.th) ฝน 24 ชม. ถึง 07:00 น.',
    def: 'วันที่ของฝน = ฝนตั้งแต่ 07:00 น. วันนั้นถึง 07:00 น. วันถัดไป · cdd = [วันติดกันที่ฝน < 3 มม., 1 = นับชนต้นประวัติ (ค่าจริงมากกว่า), วันฝนถึงเกณฑ์ล่าสุด]',
    upd: new Date().toISOString(), obs: p.obs, last, first: days[0], days: days.length, cdd,
  };
  fs.writeFileSync(path.join(DIR, 'index.json'), JSON.stringify(J));
  const nv = Object.values(p.v).filter(x => x != null).length;
  console.log(`ฝนสถานี: วันที่ ${p.day} (วัด ${p.obs} 07:00 น.) ${Object.keys(p.v).length} สถานี มีค่า ${nv} · ประวัติ ${days.length} วัน (${days[0]}–${last})`);
})().catch(e => { console.error('sync_rain:', e.message); process.exit(1) });

function sortK(o) { const r = {}; for (const k of Object.keys(o).sort()) r[k] = o[k]; return r }
