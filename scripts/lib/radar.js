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
// Longdo Weather (25 ธ.ค. 69 ผู้ใช้เลือกเป็นแหล่งหลัก): คำตอบของ /rain/api/v1/layer/list → เวลาภาพล่าสุด (ms) หรือ 0
const LONGDO = 'https://weather.longdo.com/rain/api/v1/layer/list', OLD = 6 * 36e5;
const okKey = k => typeof k === 'string' && /^[\w-]{16,80}$/.test(k.trim()) ? k.trim() : '';
const lgLast = (j, now) => Math.max(0, ...(((j && j.radar) || {}).past || []).map(x => +(x && x.time) * 1000).filter(t => Number.isFinite(t) && t < now + 6e5));
// ผลตรวจคีย์ → ช่องใน index.json: {lk} = หน้าเว็บใช้ Longdo ได้ · {lde} = ใช้ไม่ได้เพราะอะไร (หน้าเว็บถอยไปภาพกรมอุตุฯ)
//   ปฏิเสธ (401/403) หรือภาพเก่าเกิน 6 ชม. = ถอดคีย์ออก · เน็ต/เซิร์ฟเวอร์สะดุด (429, 5xx, หมดเวลา) = คงคีย์เดิมที่เคยผ่าน
function lgState(key, r, old, now) {
  if (r.last && now - r.last < OLD) return { lk: key };
  const tmp = !r.last && !(r.status === 401 || r.status === 403 || r.status === 200);
  if (tmp && old && old.lk === key) return { lk: key };
  return { lde: r.last ? 'ภาพล่าสุดเก่าเกิน 6 ชม.' : r.status === 200 ? 'ไม่มีภาพในรายการ' : r.status ? 'HTTP ' + r.status + (r.status === 401 || r.status === 403 ? ' (คีย์ไม่ถูกต้องหรือถูกจำกัด)' : '') : String(r.err || 'ติดต่อไม่ได้') };
}
module.exports = { COORDS, parseList, ms, toPal, LONGDO, okKey, lgLast, lgState };
