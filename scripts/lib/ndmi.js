// ความแห้งของพืช NDMI จาก Sentinel-2 (ผู้ใช้สั่ง 12 ธ.ค. 69) — ฟังก์ชันล้วน ใช้ร่วมกันระหว่าง sync_ndmi.js / build_ndmi_base.js / test/ndmi.test.js
// NDMI = (B8A − B11) / (B8A + B11) จากค่าสะท้อนจริง: คอลเลกชัน sentinel-2-c1-l2a มี offset −0.1 (DN − 1000) ทุกภาพ ทุกปี (ตรวจ 2563–2569 แล้ว)
//   ต่างจาก SAVI ของ lib/s2.js ที่ต้องใช้ DN ดิบเพื่อให้ตรงกับไฟล์ตามรอยเผา — NDMI ไม่มีค่าทางการให้เทียบ จึงใช้สูตรมาตรฐาน
// เก็บเป็น Int16 = NDMI × 1000 · NONE = ไม่มีข้อมูล
// ระดับ (ตั้งจากค่าจริง: ต้น ธ.ค. 69 เขาใหญ่ p10–p90 = 0.30–0.42 · มี.ค. 68 ทับลาน p10–p90 = −0.17–0.35)
const NONE = -32768;
const OK = new Uint8Array(16); [4, 5].forEach(c => { OK[c] = 1 });   /* SCL 4 พืช · 5 ไม่ใช่พืช (ดินโล่ง/รอยไหม้) — ไม่ใช้เงา น้ำ ไม่จัดประเภท เมฆ */
const nd = (n, s) => { const a = n - 1000, b = s - 1000; return a > 0 && b > 0 ? Math.round((a - b) / (a + b) * 1000) : NONE };
// ค่า → ระดับ 1 แห้งมาก … 5 ชื้นมาก (0 = ไม่มีข้อมูล)
const VB = [-100, 50, 200, 300], AB = [-150, -50, 50, 150];
const cls = (v, B) => v === NONE ? 0 : v < B[0] ? 1 : v < B[1] ? 2 : v < B[2] ? 3 : v < B[3] ? 4 : 5;
const lvV = v => cls(v, VB);
// ต่างจากค่าปกติ (× 1000) → 1 แห้งกว่าปกติมาก … 3 ใกล้เคียงปกติ … 5 ชื้นกว่าปกติมาก
const lvA = d => cls(d, AB);
// สี (ลำดับ 0 โปร่งใส) — ค่า: น้ำตาลแห้ง → เขียวน้ำเงินชื้น · ต่างจากปกติ: แดง → เทา → น้ำเงิน
const PALV = ['#000000', '#8c2d04', '#e6850e', '#f5e27a', '#7fc97f', '#1b7a6e'];
const PALA = ['#000000', '#c51b1b', '#f4a259', '#d9d9d9', '#74add1', '#2c5aa0'];

// รอบครึ่งเดือน: YYYYMMa = วันที่ 1–15 · YYYYMMb = 16–สิ้นเดือน · ค่าในรอบ = ภาพใสล่าสุดของแต่ละพิกเซลในช่วง 30 วันที่จบวันสุดท้ายของรอบ
const iso = d => d.toISOString().slice(0, 10), U = s => new Date(s + 'T00:00:00Z');
const pOf = day => day.slice(0, 4) + day.slice(5, 7) + (+day.slice(8, 10) <= 15 ? 'a' : 'b');
const pEnd = p => p[6] === 'a' ? `${p.slice(0, 4)}-${p.slice(4, 6)}-15` : iso(new Date(Date.UTC(+p.slice(0, 4), +p.slice(4, 6), 0)));
const pPrev = p => p[6] === 'b' ? p.slice(0, 6) + 'a' : pOf(iso(new Date(U(p.slice(0, 4) + '-' + p.slice(4, 6) + '-01') - 864e5)));
// k รอบล่าสุดถึงรอบของวันนี้ (เก่า → ใหม่)
const pList = (today, k) => { const L = [pOf(today)]; while (L.length < k) L.unshift(pPrev(L[0])); return L };
// ช่วงภาพของรอบ: d1 = วันสุดท้ายของรอบ (รอบปัจจุบัน = วันนี้) · d0 = d1 − 29 วัน
const pWin = (p, today) => { const e = pEnd(p), d1 = e < today ? e : today; return { d0: iso(new Date(U(d1) - 29 * 864e5)), d1, part: e > today } };
// น้ำหนักค่าปกติรายเดือนตามจำนวนวันของช่วงที่ตกในแต่ละเดือน → [[เดือน 1–12, สัดส่วน]]
function baseW(d0, d1) {
  const c = {}; let n = 0;
  for (let t = U(d0); t <= U(d1); t = new Date(+t + 864e5)) { const m = t.getUTCMonth() + 1; c[m] = (c[m] || 0) + 1; n++ }
  return Object.entries(c).map(([m, k]) => [+m, k / n]);
}
// ค่าปกติที่พิกเซล (Int8 = NDMI × 100 ต่อเดือน, -128 ไม่มี) → × 1000 หรือ NONE (เดือนใดไม่มีค่า ใช้เดือนที่มีแล้วปรับน้ำหนัก)
function baseAt(W, get) {
  let s = 0, w = 0;
  for (const [m, k] of W) { const v = get(m); if (v !== -128 && v != null) { s += v * 10 * k; w += k } }
  return w >= 0.5 - 1e-9 ? Math.round(s / w) : NONE;
}
// มัธยฐานของค่าที่ไม่ใช่ NONE (ต้องมีอย่างน้อย min ค่า) — ใช้ทำค่าปกติหลายปี
function median(a, min = 3) {
  const v = a.filter(x => x !== NONE).sort((x, y) => x - y), n = v.length;
  if (n < min) return NONE;
  return n % 2 ? v[n >> 1] : Math.round((v[n / 2 - 1] + v[n / 2]) / 2);
}

module.exports = { NONE, OK, nd, VB, AB, lvV, lvA, PALV, PALA, pOf, pEnd, pPrev, pList, pWin, baseW, baseAt, median };
