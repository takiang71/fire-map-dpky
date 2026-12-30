// สรุปวันนี้บนแผนที่ (DW, 30 ธ.ค. 69 ผู้ใช้สั่ง) — ตรรกะล้วน ทดสอบได้ใน test/daysum.test.js → docs/arch/ui/46-dw.md
//   points()     จุดทุก STEP องศาในแนวเขตพื้นที่อนุรักษ์ [ลองจิจูด, ละติจูด, รหัสพื้นที่] (พื้นที่เล็กไม่มีจุด = จุดกลางกรอบ) รวมดงใหญ่ เหมือนค่า "ทั้งกลุ่มป่า" ของ FDRS/VR
//   dayStats()   ค่ารายชั่วโมงของทุกจุด → รายวัน: m = เฉลี่ยทุกจุดของค่าสุดของวัน · x = จุดที่แย่ที่สุด · p = พื้นที่ของจุดนั้น
//                t ร้อนสุด °C · h ความชื้นต่ำสุด % · g ลมกระโชกสูงสุด กม./ชม. · r ฝนรวม มม. · dry = ชั่วโมง [เริ่ม, จบ] ของช่วง 3 ชม. ที่ความชื้นเฉลี่ยทั้งกลุ่มป่าต่ำสุด
//   daySummary() รวมกับ FWI/VR (ค่าชุดเดียวกับ wx_today.json), CDD และดัชนีเสี่ยง → _site/day.json (ไฟล์เล็ก หน้าแรกโหลดไฟล์เดียว)
// ค่าใดไม่มีของวันนั้น = ไม่มีช่องนั้น (หน้าเว็บขึ้น "ไม่มีข้อมูล" ไม่เดาแทน)
'use strict';
const fs = require('fs'), path = require('path');
const { where } = require('./area');
const DATA = path.join(__dirname, '..', '..', 'data'), STEP = 0.1;
const SHORT = [[/เขาใหญ่/, 'เขาใหญ่'], [/ทับลาน/, 'ทับลาน'], [/ปางสีดา/, 'ปางสีดา'], [/ตาพระยา/, 'ตาพระยา'], [/ดงใหญ่/, 'ดงใหญ่'], [/โคกสูง/, 'โคกสูง'], [/ฉกรรจ์/, 'เขาฉกรรจ์']];
const short = n => (SHORT.find(s => s[0].test(n)) || [0, n])[1];
function points(step = STEP) {
  const { GEO } = require('./area'), P = [], seen = new Set();
  for (let i = Math.ceil(100.9 / step); i * step <= 103.4 + 1e-9; i++) for (let j = Math.ceil(13.4 / step); j * step <= 14.8 + 1e-9; j++) {
    const x = +(i * step).toFixed(3), y = +(j * step).toFixed(3), w = where(x, y);
    if (w && w.ar !== 'นอกพื้นที่อนุรักษ์') { P.push([x, y, short(w.ar)]); seen.add(short(w.ar)) }
  }
  for (const f of GEO.cons.features) {
    const n = short(f.properties.name); if (seen.has(n)) continue; seen.add(n);
    const b = [1e9, 1e9, -1e9, -1e9]; f.geometry.coordinates.forEach(p => p[0].forEach(([x, y]) => { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y) }));
    P.push([+((b[0] + b[2]) / 2).toFixed(3), +((b[1] + b[3]) / 2).toFixed(3), n]);
  }
  return P;
}
const num = v => typeof v === 'number' && Number.isFinite(v);
// H = [{time:[…'YYYY-MM-DDTHH:MM' เวลาไทย], t:[], h:[], g:[], r:[]}] ลำดับเดียวกับ P
function dayStats(P, H) {
  const days = [...new Set(H[0].time.map(s => s.slice(0, 10)))], r1 = v => Math.round(v * 10) / 10, out = [];
  for (const d of days) {
    const ix = H[0].time.map((s, i) => s.startsWith(d) ? i : -1).filter(i => i >= 0); if (ix.length < 24) continue;
    const o = { d };
    for (const [k, day, worse] of [['t', a => Math.max(...a), (a, b) => a > b], ['h', a => Math.min(...a), (a, b) => a < b], ['g', a => Math.max(...a), (a, b) => a > b], ['r', a => a.reduce((s, x) => s + x, 0), (a, b) => a > b]]) {
      const V = []; H.forEach((q, i) => { const a = ix.map(z => q[k][z]); if (a.every(num)) V.push([day(a), P[i][2]]) });
      if (V.length < P.length * .8) continue; /* จุดหายเกิน 1 ใน 5 = ค่าเฉลี่ยไม่ใช่ของทั้งกลุ่มป่าแล้ว ไม่แสดง */
      const w = V.reduce((a, b) => worse(b[0], a[0]) ? b : a); o[k] = { m: r1(V.reduce((s, v) => s + v[0], 0) / V.length), x: r1(w[0]), p: w[1] };
    }
    if (o.h) {
      const M = ix.map(z => { const a = H.map(q => q.h[z]).filter(num); return a.reduce((s, v) => s + v, 0) / a.length });
      let b = 0, bs = Infinity; for (let i = 0; i + 3 < 24; i++) { const s = M[i] + M[i + 1] + M[i + 2] + M[i + 3]; if (s < bs - 1e-9) { bs = s; b = i } }
      o.dry = [b, b + 3];
    }
    if (o.t || o.h || o.g || o.r) out.push(o);
  }
  return out;
}
// VR ของวัน: รอบ GFS ที่ใหม่กว่าเริ่มกลางวัน ชั่วโมงก่อนหน้าหายไป และหลัง 19:00 น. vrSummary ตัดวันนี้ออก → เก็บค่าที่ครอบวันมากที่สุดของวันนี้ไว้ใน daywx.json
//   ลำดับ: ค่าสดที่ครบวัน > ค่าเก็บที่เริ่มเช้ากว่า > ค่าสดที่ไม่ครบวัน
const vrBest = (live, kept) => !live ? kept || null : !live.part || !kept || kept.f > live.f ? live : kept;
const vrPick = v => v && ({ m: v.mean, a: v.a, z: v.z, f: v.f, part: !!v.part });
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { return null } };
function daySummary(now, { fwi, vr, risk } = {}, dir = DATA) {
  const td = new Date(now + 7 * 36e5).toISOString().slice(0, 10), ds = [0, 1, 2].map(i => new Date(Date.parse(td) + i * 864e5).toISOString().slice(0, 10));
  const pick = (o, d) => o && o.days && o.days.find(x => x.d === d) || null, W = read(path.join(dir, 'daywx.json')), C = read(path.join(dir, 'cdd', 'index.json'));
  const o = { days: [] };
  for (const d of ds) {
    const x = { d }, f = pick(fwi, d), w = pick(W, d), v = vrBest(vrPick(pick(vr, d)), W && W.vr && W.vr[d]), k = pick(risk, d);
    if (f) x.fwi = { c: f.c, ff: f.ffmc ? f.ffmc.c : null, sh: Math.round(f.sh[f.c] * 100) };
    if (w) { const { d: _, ...z } = w; x.wx = z }
    if (v) x.vr = v;
    if (k && k.tm && k.tm.length) { const t = k.tm.reduce((a, b) => b[4] > a[4] ? b : a), q = t[0].split('|'); x.rk = { t: q[0], a: q[1] || '', l: t[3] } }
    o.days.push(x);
  }
  /* วันแล้งต่อเนื่อง: ของวันล่าสุดที่มีแผนที่ ไม่เก่ากว่า 4 วัน — ค่าคือขอบล่างของช่วงระดับ */
  if (C && C.last && C.st && C.st[C.last] && Date.parse(td) - Date.parse(C.last) <= 4 * 864e5) o.cdd = { d: C.last, n: C.st[C.last][0][0] };
  if (W) o.wu = W.upd;
  return o;
}
module.exports = { points, dayStats, daySummary, vrBest, vrPick, short, STEP };
if (require.main === module) console.log(points().length, JSON.stringify(points().reduce((m, p) => (m[p[2]] = (m[p[2]] || 0) + 1, m), {})));
