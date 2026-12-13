// ฟังก์ชันบริสุทธิ์ของชั้น "เวลาเข้าถึงจากหน่วย/ฐาน" (AX) — ใช้ใน scripts/build_access.js และ test/access.test.js
// แบบจำลอง: ขับรถตามถนน OSM (ความเร็วตามชนิดทาง) + เดินเท้านอกถนนตามความลาดชัน (Tobler 1993) — ค่าประมาณ ไม่ใช่เส้นทางจริง

// ความเร็วรถ (กม./ชม.) ตามแท็ก highway ของ OSM · ทางเดิน (path/footway…) ไม่ใช่ถนนรถ = เดินเท้าบนทาง (ไม่คูณตัวลดนอกทาง)
const CAR = { motorway: 80, motorway_link: 50, trunk: 70, trunk_link: 40, primary: 60, primary_link: 40, secondary: 50, secondary_link: 35, tertiary: 40, tertiary_link: 30, unclassified: 30, residential: 25, living_street: 15, service: 20, road: 25, track: 15 };
const FOOT = new Set(['path', 'footway', 'bridleway', 'steps', 'pedestrian', 'cycleway']);
// รหัสต่อพิกเซล: 0 = ไม่มีทาง · 1 = ทางเดิน · 2.. = ถนนรถ (ความเร็ว = รหัส กม./ชม.)
function wayCode(tags) {
  const h = tags && tags.highway; if (!h) return 0;
  if (tags.access === 'private' && h !== 'track') return 0;
  if (CAR[h]) return CAR[h];
  return FOOT.has(h) ? 1 : 0;
}
// ความเร็วเดิน Tobler (กม./ชม.) ที่ความชัน s = ต่างระดับ/ระยะราบ (ขึ้น = บวก) · นอกทาง ×OFF
const OFF = 0.6;
const tobler = s => 6 * Math.exp(-3.5 * Math.abs(s + 0.05));
// เวลา (วินาที) ข้ามระยะ d ม. จากช่องรหัส a ไปช่องรหัส b ต่างระดับ dh ม.
function stepSec(d, a, b, dh) {
  if (a > 1 && b > 1) return d / (Math.min(a, b) / 3.6);
  const v = tobler(dh / d) * (a && b ? 1 : OFF); /* บนทาง/ถนน (ทั้งสองช่อง) = เดินบนทาง · ไม่งั้น = เดินในป่า */
  return d / (Math.max(v, 0.05) / 3.6);
}
// ระดับเวลา (นาที) → 1..6 สำหรับไทล์สี
const AXB = [30, 60, 120, 180, 300];
const lvT = m => { let i = 0; while (i < AXB.length && m > AXB[i]) i++; return i + 1 };
const PAL = ['#000000', '#1a9850', '#91cf60', '#fee08b', '#fc8d59', '#d73027', '#7f0000'];
// พิกเซลข้อมูล (PNG RGB): R = ลำดับหน่วย+1 (0 = ไปไม่ถึง) · G = นาทีรวม/2 · B = นาทีเดินเท้า/2 (เพดาน 255 = ≥510 นาที)
const enc = (u, tot, walk) => [u + 1, Math.min(255, Math.round(tot / 2)), Math.min(255, Math.round(walk / 2))];
const dec = (r, g, b) => r ? { u: r - 1, t: g * 2, w: b * 2, cap: g === 255 } : null;
// ช่องออกจากถนน (ดัชนีผืนซูมข้อมูล 24 บิต) ↔ RGB
const enc24 = i => i < 0 ? [255, 255, 255] : [i >> 16 & 255, i >> 8 & 255, i & 255];
const dec24 = (r, g, b) => { const i = r << 16 | g << 8 | b; return i === 0xffffff ? -1 : i };

module.exports = { CAR, FOOT, wayCode, OFF, tobler, stepSec, AXB, lvT, PAL, enc, dec, enc24, dec24 };
