// เรดาร์ฝนคอมโพสิทของกรมอุตุนิยมวิทยา (weather.tmd.go.th/composite) — ส่วนคำนวณล้วน (ทดสอบใน test/radar.test.js)
'use strict';
// มุมภาพ (บนซ้าย บนขวา ล่างขวา ล่างซ้าย) ตาม RADAR_COORDS ของหน้า index_composite.html · 1800×2644 = สัดส่วนเมอร์เคเตอร์พอดี
const COORDS = [[95, 22.5], [108, 22.5], [108, 4], [95, 4]];
// images_composite.list: บรรทัดละ background_THA.png "2026-12-15 23:15" overlay=zr/24.png (เวลา UTC เก่า→ใหม่)
// ชื่อไฟล์ 00–24 หมุนเนื้อภาพทุกรอบ จึงต้องจับคู่กับเวลาจากรายการเสมอ → [{t:'202612152315', f:'zr/24.png'}]
function parseList(txt) {
  const o = [];
  for (const l of String(txt).split(/\r?\n/)) {
    const m = l.match(/^\S+\s+"(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)"\s+overlay=(\S+)\s*$/); if (!m) continue;
    const f = m[6].split(',').find(x => /^(zr\/)?\d\d\.png$/.test(x)); if (!f) continue;
    o.push({ t: m.slice(1, 6).join(''), f: f.includes('/') ? f : 'zr/' + f });
  }
  return o.sort((a, b) => a.t < b.t ? -1 : a.t > b.t ? 1 : 0).filter((x, i, A) => !i || A[i - 1].t !== x.t);
}
const ms = t => Date.UTC(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8), +t.slice(8, 10), +t.slice(10, 12));
// RGBA → พาเลต 8 บิต (สีเดิมทุกพิกเซล เล็กลงเพราะ 1 ไบต์/พิกเซล) · ลำดับ 0 = โปร่งใส · สีเกิน 255 = null (ใช้ไฟล์ต้นทางเดิม)
function toPal(rgba) {
  const n = rgba.length / 4, px = new Uint8Array(n), pal = ['#000000'], alpha = [0], ix = new Map();
  for (let i = 0; i < n; i++) {
    const k = i * 4, a = rgba[k + 3]; if (!a) continue;
    const c = ((rgba[k] << 24) | (rgba[k + 1] << 16) | (rgba[k + 2] << 8) | a) >>> 0;
    let j = ix.get(c);
    if (j === undefined) { j = pal.length; if (j > 255) return null; ix.set(c, j); pal.push('#' + (c >>> 8).toString(16).padStart(6, '0')); alpha.push(a) }
    px[i] = j;
  }
  return { px, pal, alpha };
}
module.exports = { COORDS, parseList, ms, toPal };
