// รอบดาวเทียมที่ API ไทยขาด (30 ธ.ค. 69 ผู้ใช้สั่ง "ปิดช่องโหว่สำรอง") — docs/arch/pipelines.md
// เหตุ: 28 ธ.ค. 69 ต้นทางค้างตั้งแต่ 03:41 น. ไม่มีรอบบ่ายทั้ง NOAA-20/21 แต่ยังมีจุดรอบก่อนใน 48 ชม. → เกณฑ์เดิม (ขาดทั้งดวงใน 48 ชม.) ไม่ทำงาน
//       และเมื่อต้นทางกลับมา รอบบ่ายวันนั้นก็ไม่มีย้อนหลัง
// วิธี: คำนวณรอบที่ผ่านกลุ่มป่าจาก data/tle.json (lib/orbit.js) แล้วเทียบกับเวลาสแกน "ทั้งประเทศ" ที่ API มี — ไม่มีดวงเดียวกันภายใน ±NEAR = ขาดรอบนั้น
// ใช้ร่วมกัน: build_site.js (จุด 48 ชม. + แจ้งเตือน) และ sync_hotspots.js (คลังสะสม 7 วันล่าสุด)
const fs = require('fs'), path = require('path');
const ORB = require('./orbit');
const MIN = 6e4, H = 36e5;
const LATE = 90 * MIN; // ต้นทางปกติช้า 31–53 นาที (48 รอบ 19–30 ธ.ค. 69) · 90 = ปลายช่วงรอของ pass_wait.js
const NEAR = 3 * MIN;  // เท่ากับ pass_wait.js
const WITH = 10 * MIN; // จุด FIRMS อยู่ในรอบนั้น (เท่ากับ FM.same) · รอบติดกันของดวงเดียวกันห่าง ~100 นาที
const SATN = { SNPP: 'Suomi NPP', NOAA20: 'NOAA-20', NOAA21: 'NOAA-21' };
const recMs = r => r.d * 864e5 + (Math.floor(r.t / 100) - 7) * H + r.t % 100 * MIN;
const id = p => p.k + '|' + Math.round(p.t / (20 * MIN)); // TLE ใหม่เลื่อนเวลาไม่กี่วินาที

function loadTle(root) { try { return JSON.parse(fs.readFileSync(path.join(root, 'data', 'tle.json'), 'utf8')) } catch (e) { return null } }

// scans = [[ดาวเทียม, ms], …] ของทั้งประเทศที่ API มี · คืนรอบใน [t0, t1] ที่ API ไม่มี (เรียงตามเวลา)
function gaps(tle, scans, t0, t1, sats) {
  if (!tle || !(t1 > t0)) return [];
  return ORB.next(tle, t0, (t1 - t0) / H).filter(p => p.t >= t0 && p.t <= t1 && sats.includes(p.k) && !scans.some(([s, ms]) => s === p.k && Math.abs(ms - p.t) <= NEAR))
    .map(p => ({ k: p.k, t: Math.round(p.t) })).sort((a, b) => a.t - b.t);
}
const inGap = (G, sat, ms) => G.find(p => p.k === sat && Math.abs(ms - p.t) <= WITH);

// ถาม NASA ซ้ำเมื่อไร (ไฟล์ ~1.4 MB ต่อดวง รอบ site ทุก 5 นาที): มีรอบใหม่ที่ยังไม่เคยถาม = ทันที · รอบอายุ <6 ชม. ทุก 15 นาทีจนมีข้อมูล แล้วทุก 30 นาที · เก่ากว่านั้นทุก 3 ชม.
function due(C, G, now) {
  if (!C || !C.at || G.some(p => !(id(p) in (C.box || {})))) return true;
  const w = Math.min(...G.map(p => now - p.t < 6 * H ? (C.box[id(p)] ? 30 : 15) : 180));
  return now - C.at >= w * MIN || now < C.at;
}

// จุด NASA ของรอบที่ขาด · recent(sats, stat) = FM.recent · file = แคชใน .state/
// คืน { gaps, recs, box: จำนวนจุดในกรอบกลุ่มป่าต่อรอบ {id: n}, err }
async function fill({ G, now, recent, file }) {
  if (!G.length) return null;
  let C = null; try { C = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { }
  let err = null;
  if (due(C, G, now)) try {
    const box = Object.fromEntries(G.map(p => [id(p), 0]));
    const stat = { since: 0, n: {}, ok: (sat, ms) => { const p = inGap(G, sat, ms); if (p) box[id(p)]++; return !!p } };
    const R = await recent([...new Set(G.map(p => p.k))], stat);
    C = { at: now, box, recs: R.filter(r => inGap(G, r.sat, recMs(r))) };
    try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(C)) } catch (e) { console.log('บันทึก firms_gap.json ไม่สำเร็จ:', e.message) }
  } catch (e) { err = e.message }
  const B = (C && C.box) || {};
  return { gaps: G, recs: ((C && C.recs) || []).filter(r => inGap(G, r.sat, recMs(r))), box: Object.fromEntries(G.map(p => [id(p), B[id(p)] || 0])), err: err && G.some(p => !(id(p) in B)) ? err : null }; // มีผลรอบก่อนครบทุกรอบ = ใช้ต่อ ไม่นับว่าล้ม
}

const TM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const label = p => { const x = new Date(p.t + 7 * H); return `${SATN[p.k] || p.k} ${x.getUTCDate()} ${TM[x.getUTCMonth()]} ${x.toISOString().slice(11, 16)} น.` };
// ข้อความบนเว็บ/health: บอกเฉพาะรอบที่ NASA มีจุดในกรอบ (รอบที่ไม่มีทั้งสองแหล่งอาจแค่ไม่มีไฟ)
function why(F) {
  const L = F.gaps.filter(p => F.box[id(p)] > 0), A = (L.length ? L : F.gaps).slice().reverse();
  return 'ต้นทางไม่มีข้อมูลรอบดาวเทียม ' + A.slice(0, 2).map(label).join(' และ ') + (A.length > 2 ? ` และอีก ${A.length - 2} รอบ` : '');
}
function boxSat(F) { const o = {}; for (const p of F.gaps) o[p.k] = (o[p.k] || 0) + F.box[id(p)]; return o }

module.exports = { gaps, inGap, due, fill, why, boxSat, label, recMs, id, loadTle, LATE, NEAR, WITH };
