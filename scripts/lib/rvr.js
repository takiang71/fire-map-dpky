// ระดับน้ำ/ปริมาณน้ำในแม่น้ำรอบกลุ่มป่า — แปลงข้อมูล ThaiWater (สสน.) public/waterlevel_load เป็นรายการสถานีที่ใช้บนเว็บ
// ผู้ใช้สั่ง 12 ธ.ค. 69 ("อยากเพิ่มชั้นข้อมูลปริมาณน้ำในแม่น้ำในพื้นที่รอบกลุ่มป่า" → "เริ่มเลย") · ขอบเขต: สถานีโทรมาตรระดับน้ำ ≤ KM กม. จากแนวเขตพื้นที่อนุรักษ์ (geo.cons)
// ใช้โดย scripts/sync_rvr.js และ test/rvr.test.js
'use strict';
const { nearCons, num } = require('./rsv');
const KM = 15;
// เกณฑ์ของ ThaiWater (scale.rule_web ใน waterlevel_load): % ความจุลำน้ำ = (ระดับน้ำ − ท้องน้ำ) / (ตลิ่งต่ำสุด − ท้องน้ำ) × 100
const AG = { RID: 'กรมชลประทาน', HII: 'สสน.', EGAT: 'กฟผ.', DWR: 'กรมทรัพยากรน้ำ', FOP: 'มูลนิธิเพื่อนพึ่ง (ภาฯ)', MD: 'กรมเจ้าท่า' };
const r2 = v => v == null ? null : Math.round(v * 100) / 100;
const pct = (wl, gl, mb) => wl == null || gl == null || mb == null || mb - gl <= 0 ? null : r2((wl - gl) / (mb - gl) * 100);

// j = {waterlevel_data:{data:[{waterlevel_datetime, waterlevel_msl, waterlevel_msl_previous, discharge, storage_percent, situation_level, agency, station, geocode, river_name}]}}
/* สถานีที่ผู้ใช้ระบุให้แสดงเสมอแม้ห่างแนวเขตเกิน KM (12 ธ.ค. 69 — รหัสเต็มที่ผู้ใช้ให้มา เช่น G07003-S.32 = หน่วยงาน-รหัสสถานี tele_station_oldcode)
   ป่าสัก/ลำตะคอง/ลำพระเพลิง/มูล/ลำปะเทีย/พระปรง/บางปะกง · TB0004 คลองแม่น้ำใน, K.56A สะพานบ้านหม้อ-สร้อยฟ้า
   (ผู้ใช้สั่งใช้ Kgt.34 บ้านชะอม ปราจีนบุรี แทน Ny.6 และ PRC004 ประจันตคาม สสน. แทน Kgt.51 — สองรหัสเดิมไม่มีใน ThaiWater)
   ยังไม่มีใน waterlevel_load ของ ThaiWater (12 ธ.ค. 69 — อาจหยุดส่งข้อมูล) → ขึ้นเองเมื่อกลับมามีค่า */
const INC = new Set(['TBW017', 'SKE001', 'TB0004', 'HDA012', 'KGT.34', 'PRC004', 'S.32', 'S.9', 'S.7A', 'S.28', 'M.89', 'M.183B', 'M.177', 'M.180', 'M.173', 'KGT.6', 'KGT.13A', 'K.56A']);
const inc = c => INC.has(String(c || '').trim().toUpperCase());
function stations(j, cons, km = KM) {
  const a = j && j.waterlevel_data && j.waterlevel_data.data;
  if (!Array.isArray(a)) throw new Error('ข้อมูลระดับน้ำไม่มี waterlevel_data.data');
  const o = [];
  for (const x of a) {
    const s = x.station || {}, la = num(s.tele_station_lat), lo = num(s.tele_station_long);
    if (la == null || lo == null) continue;
    const [d, ar] = nearCons(lo, la, cons); if (d > km && !inc(s.tele_station_oldcode)) continue;
    const g = x.geocode || {}, ag = x.agency && x.agency.agency_shortname && x.agency.agency_shortname.en;
    const wl = num(x.waterlevel_msl), gl = num(s.ground_level), mb = num(s.min_bank);
    o.push({ id: 'T' + s.id, n: (s.tele_station_name && s.tele_station_name.th || '').trim(), c: s.tele_station_oldcode || null,
      rv: (x.river_name || '').trim() || null, la: Math.round(la * 1e5) / 1e5, lo: Math.round(lo * 1e5) / 1e5, a: ar, km: Math.round(d * 10) / 10,
      pv: g.province_name && g.province_name.th || null, ag: AG[ag] || (x.agency && x.agency.agency_name && x.agency.agency_name.th || '').trim() || null,
      wl, wy: num(x.waterlevel_msl_previous), q: num(x.discharge), qx: s.qmax ? r2(num(s.qmax)) : null,
      p: num(x.storage_percent) != null ? r2(num(x.storage_percent)) : pct(wl, gl, mb), mb, gl,
      t: wl == null ? null : x.waterlevel_datetime || null });
  }
  return o;
}
// EWS กรมทรัพยากรน้ำ (ews.dwr.go.th ระบบเตือนภัยล่วงหน้าน้ำหลาก-ดินถล่ม, เพิ่ม 12 ธ.ค. 69 ผู้ใช้สั่ง "เพิ่มให้รอบทั้งหมดกลุ่มป่า")
//   POST ews/web-service/stn action=LoadStation → [{stn, name, stn_type 'wl'|'RF', amphoe, province, sub_basin, latitude, longitude, status, rain, rain12h, wl, date 'DD/MM/YY HH:MM น.' (พ.ศ. 2 หลัก)}]
//   เอาเฉพาะสถานีวัดระดับน้ำ (stn_type wl) · wl = ระดับน้ำ (ม.) ที่จุดวัดของสถานี — ไม่ใช่ ม.รทก. ไม่มีค่าตลิ่ง/ปริมาณไหล
//   status: 0 ปกติ · 9 มีฝน · 1 เฝ้าระวัง · 2 เตรียมพร้อม · 3 วิกฤติ (ตามหน้าเว็บ EWS)
const ewsT = d => { const m = /^(\d{2})\/(\d{2})\/(\d{2})\s+(\d{2}):(\d{2})/.exec(String(d || '')); return m ? `${2500 + +m[3] - 543}-${m[2]}-${m[1]} ${m[4]}:${m[5]}` : null };
function ews(a, cons, km = KM) {
  if (!Array.isArray(a)) throw new Error('ข้อมูล EWS ไม่ใช่รายการสถานี');
  const o = [];
  for (const x of a) {
    if (String(x.stn_type || '').trim().toLowerCase() !== 'wl') continue;
    const la = num(x.latitude), lo = num(x.longitude); if (la == null || lo == null) continue;
    const [d, ar] = nearCons(lo, la, cons); if (d > km) continue;
    const wl = num(x.wl), t = wl == null ? null : ewsT(x.date);
    o.push({ id: 'E' + x.stn, k: 'E', n: String(x.name || '').replace(/\*+$/, '').trim(), c: x.stn, rv: (x.sub_basin || '').trim() || null,
      la: Math.round(la * 1e5) / 1e5, lo: Math.round(lo * 1e5) / 1e5, a: ar, km: Math.round(d * 10) / 10, pv: x.province || null, am: x.amphoe || null,
      ag: 'กรมทรัพยากรน้ำ', wl, wy: null, q: null, qx: null, p: null, mb: null, gl: null, t,
      st: num(x.status), r: num(x.rain), r12: num(x.rain12h) });
  }
  return o;
}
// รวมกับรายการเดิม: สถานีที่รอบนี้ไม่มีค่า ใช้ค่าล่าสุดที่เคยมี (พร้อมเวลาเดิม) · สถานีที่หายจากต้นทางไม่เก็บ
function merge(now, old) {
  const O = new Map((old || []).map(x => [x.id, x]));
  return now.map(x => { const p = O.get(x.id); return x.wl == null && p && p.wl != null ? { ...x, wl: p.wl, wy: p.wy, q: p.q, p: p.p, t: p.t } : x });
}
// กราฟรายชั่วโมง ThaiWater public/waterlevel_graph → ค่ารายวัน [[YYYY-MM-DD, ระดับน้ำเฉลี่ย ม.รทก.]] (วันละอย่างน้อย 1 ค่า)
function daily(g) {
  const a = g && g.data && g.data.graph_data; if (!Array.isArray(a)) throw new Error('กราฟระดับน้ำไม่มี graph_data');
  const M = new Map();
  for (const x of a) { const v = num(x.value); if (v == null || !x.datetime) continue; const d = x.datetime.slice(0, 10), m = M.get(d) || [0, 0]; m[0] += v; m[1]++; M.set(d, m) }
  return [...M].sort((p, q) => p[0] < q[0] ? -1 : 1).map(([d, [s, n]]) => [d, r2(s / n)]);
}
// ประวัติ {d:[วันที่ เรียง], v:{id:[ระดับน้ำ ม.รทก.|null]}} — ใส่ค่าของสถานีหนึ่งหลายวัน (เขียนทับเฉพาะวันที่ให้มา)
function histSet(h, id, rows) {
  h = h && h.d ? h : { d: [], v: {} };
  for (const [date, v] of rows) {
    let i = h.d.indexOf(date);
    if (i < 0) {
      i = h.d.findIndex(x => x > date); if (i < 0) i = h.d.length;
      h.d.splice(i, 0, date); for (const k in h.v) h.v[k].splice(i, 0, null);
    }
    (h.v[id] || (h.v[id] = h.d.map(() => null)))[i] = v;
  }
  return h;
}
// ตัดวันที่เก่ากว่า from ออก (เก็บ ~3 ปี) และสถานีที่ไม่อยู่ในรายการแล้ว
function histTrim(h, from, ids) {
  if (!h || !h.d) return h;
  const k = h.d.findIndex(d => d >= from), i = k < 0 ? h.d.length : k, keep = ids && new Set(ids), v = {};
  for (const id in h.v) if (!keep || keep.has(id)) v[id] = h.v[id].slice(i);
  return { d: h.d.slice(i), v };
}
/* EWS จากเครื่องผู้ดูแล (12 ธ.ค. 69 ผู้ใช้สั่ง "ดึงจากเครื่องผม" — ews.dwr.go.th ไม่ตอบเครื่อง GitHub และ Cloudflare Worker: HTTP 522)
   ewsPick ตัดรายการทั้งประเทศเหลือสถานีวัดระดับน้ำในกรอบรอบกลุ่มป่า เฉพาะฟิลด์ที่ใช้ (รูปแบบเดียวกับ Worker GET /ews) → data/rvr/ews.json {at, src, n, r} */
const EWS_BB = [100.8, 13.4, 103.3, 15.2];
const EWS_K = ['stn', 'name', 'stn_type', 'amphoe', 'province', 'sub_basin', 'latitude', 'longitude', 'status', 'rain', 'rain12h', 'wl', 'date'];
const ewsPick = a => (a || []).filter(x => String(x.stn_type || '').trim().toLowerCase() === 'wl' && +x.longitude >= EWS_BB[0] && +x.longitude <= EWS_BB[2] && +x.latitude >= EWS_BB[1] && +x.latitude <= EWS_BB[3])
  .map(x => Object.fromEntries(EWS_K.map(k => [k, x[k] ?? null])));
async function ewsFetch(url = 'https://ews.dwr.go.th/ews/web-service/stn', ms = 30e3) {
  const f = new FormData(); f.append('action', 'LoadStation');
  const r = await fetch(url, { method: 'POST', body: f, headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const a = await r.json(); if (!Array.isArray(a)) throw new Error('ไม่ใช่รายการสถานี'); return a;
}
module.exports = { KM, INC, inc, AG, pct, stations, ews, ewsT, ewsPick, ewsFetch, merge, daily, histSet, histTrim };
