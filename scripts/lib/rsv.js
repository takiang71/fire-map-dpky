// ปริมาณน้ำในอ่างเก็บน้ำรอบกลุ่มป่า — แปลงข้อมูล API กรมชลประทาน (app.rid.go.th/reservoir) เป็นรายการอ่างที่ใช้บนเว็บ
// ผู้ใช้สั่ง 11 ธ.ค. 69 ("อยากเพิ่มข้อมูลปริมาณน้ำในอ่างเก็บน้ำรอบกลุ่มป่า") · ขอบเขต: เขื่อนใหญ่ ≤ DAM_KM และอ่างกลาง ≤ MID_KM จากแนวเขตพื้นที่อนุรักษ์ (geo.cons)
// ใช้โดย scripts/sync_rsv.js และ test/rsv.test.js
'use strict';
const DAM_KM = 16, MID_KM = 15;
// API เขื่อนใหญ่ไม่มีพิกัด → ตำแหน่งสันเขื่อนจาก ThaiWater (สสน.) thailand_main · id = รหัสเขื่อนของกรมชลฯ
const DAMS = {
  100208: [14.594286, 101.839596], 100209: [14.484167, 102.147056], 100210: [14.415833, 102.2774],
  100211: [14.299444, 102.759722], 100501: [14.314722, 101.321389], 100514: [14.080838, 102.027308],
  100207: [14.865, 101.561667], 100301: [14.856944, 101.076111]
};
/* แสดงเสมอแม้ห่างเกินเกณฑ์ (12 ธ.ค. 69 ผู้ใช้สั่ง): เขื่อนลำตะคอง 41 กม. · ป่าสักชลสิทธิ์ 34 กม. ·
   อ่างกลาง มวกเหล็ก 26 · ลำสำลาย 19 · ห้วยซับประดู่ 44 · ห้วยยาง (นครราชสีมา rsv286) 22 · คลองเพรียว 25 · ห้วยหินขาว 28 กม.
   (ห้วยยาง จ.สระแก้ว rsv373 อยู่ในเกณฑ์อยู่แล้ว) */
const INC_L = new Set([100207, 100301]), INC_M = new Set(['rsv470', 'rsv288', 'rsv289', 'rsv286', 'rsv398', 'rsv399']);
const K = 111.32;
const num = v => { if (v == null || v === '') return null; const n = +String(v).replace(/,/g, ''); return isFinite(n) ? n : null };
const r2 = v => v == null ? null : Math.round(v * 100) / 100;

function inRing(x, y, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function dSeg(px, py, ax, ay, bx, by) { // กม. จากจุดถึงส่วนของเส้น (ระนาบประมาณรอบจุด)
  const cx = Math.cos(py * Math.PI / 180);
  ax = (ax - px) * cx * K; bx = (bx - px) * cx * K; ay = (ay - py) * K; by = (by - py) * K;
  const dx = bx - ax, dy = by - ay; let t = -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1);
  t = Math.max(0, Math.min(1, t)); return Math.hypot(ax + t * dx, ay + t * dy);
}
const short = n => String(n || '').replace(/^(อุทยานแห่งชาติ|เขตรักษาพันธุ์สัตว์ป่า|เตรียมประกาศเป็นเขตห้ามล่าสัตว์ป่า)/, '');
// ระยะ (กม.) ถึงพื้นที่อนุรักษ์ที่ใกล้สุด · อยู่ในเขต = 0 → [กม., ชื่อย่อพื้นที่]
function nearCons(lon, lat, cons) {
  let best = Infinity, bn = '';
  for (const f of cons.features) {
    const g = f.geometry, P = g.type === 'Polygon' ? [g.coordinates] : g.coordinates, n = short(f.properties.name);
    for (const p of P) {
      if (inRing(lon, lat, p[0]) && !p.slice(1).some(h => inRing(lon, lat, h))) return [0, n];
      for (const r of p) for (let i = 1; i < r.length; i++) { const d = dSeg(lon, lat, r[i - 1][0], r[i - 1][1], r[i][0], r[i][1]); if (d < best) { best = d; bn = n } }
    }
  }
  return [best, bn];
}

// เขื่อนใหญ่: {date, data:[{region, dam:[{id,name,capacity,storage,active_storage,dead_storage,volume,percent_storage,inflow,outflow}]}]}
function dams(j, cons, km = DAM_KM) {
  if (!j || !Array.isArray(j.data)) throw new Error('ข้อมูลเขื่อนใหญ่ไม่มี data');
  const o = [];
  for (const g of j.data) for (const x of g.dam || []) {
    const c = DAMS[x.id]; if (!c) continue;
    const [d, a] = nearCons(c[1], c[0], cons); if (d > km && !INC_L.has(+x.id)) continue;
    o.push({ id: 'L' + x.id, k: 'L', n: x.name, la: c[0], lo: c[1], a, km: Math.round(d * 10) / 10,
      cap: num(x.storage), max: num(x.capacity), dead: num(x.dead_storage), v: r2(num(x.volume)), p: r2(num(x.percent_storage)),
      i: num(x.inflow), o: num(x.outflow), d: num(x.volume) == null ? null : j.date || null });
  }
  return o;
}
// อ่างกลาง: {date, region:[{reservoir:[{cresv,nresv,cresv_lat,cresv_lng,tprov,cap_resv,low_qdisc,qdisc_curr,percent_resv_curr,qdisc_prev,percent_resv_prev,q_info,q_outfo,date}]}]}
function mids(j, cons, km = MID_KM) {
  if (!j || !Array.isArray(j.region)) throw new Error('ข้อมูลอ่างกลางไม่มี region');
  const o = [];
  for (const g of j.region) for (const x of g.reservoir || []) {
    const la = num(x.cresv_lat), lo = num(x.cresv_lng); if (la == null || lo == null) continue;
    const [d, a] = nearCons(lo, la, cons); if (d > km && !INC_M.has(String(x.cresv))) continue;
    const ok = !!x.date; /* date ว่าง = ยังไม่รายงานของวันนั้น (ค่าเป็น null) */
    o.push({ id: 'M' + x.cresv, k: 'M', n: x.nresv, la: Math.round(la * 1e5) / 1e5, lo: Math.round(lo * 1e5) / 1e5, a, km: Math.round(d * 10) / 10, pv: x.tprov,
      cap: num(x.cap_resv), dead: num(x.low_qdisc), v: ok ? num(x.qdisc_curr) : null, p: ok ? r2(num(x.percent_resv_curr)) : null,
      i: ok ? num(x.q_info) : null, o: ok ? num(x.q_outfo) : null, d: x.date || null,
      vy: num(x.qdisc_prev), py: r2(num(x.percent_resv_prev)) });
  }
  return o;
}
// รวมกับรายการเดิม: อ่างที่วันนี้ยังไม่รายงาน ใช้ค่าล่าสุดที่เคยมี (ติด d ของวันนั้น)
function merge(now, old) {
  const O = new Map((old || []).map(x => [x.id, x]));
  return now.map(x => { const p = O.get(x.id); return x.v == null && p && p.v != null ? { ...x, v: p.v, p: p.p, i: p.i, o: p.o, d: p.d } : x });
}
// ประวัติ {d:[วันที่ เรียง], v:{id:[ล้าน ลบ.ม.|null]}} — ใส่/แทนค่าของวันที่หนึ่ง
function histPut(h, date, rows) {
  h = h && h.d ? h : { d: [], v: {} };
  let i = h.d.indexOf(date);
  if (i < 0) {
    i = h.d.findIndex(x => x > date); if (i < 0) i = h.d.length;
    h.d.splice(i, 0, date); for (const k in h.v) h.v[k].splice(i, 0, null);
  }
  for (const r of rows) {
    if (r.d !== date || r.v == null) continue;
    const a = h.v[r.id] || (h.v[r.id] = h.d.map(() => null)); a[i] = r.v;
  }
  return h;
}
module.exports = { DAM_KM, MID_KM, DAMS, INC_L, INC_M, nearCons, dams, mids, merge, histPut, num };
