// คลังผลดัชนีเสี่ยงไฟป่า F2 รายวัน (ผู้ใช้สั่ง 9 ธ.ค. 69 "เริ่มเก็บเลย") — ไว้ตรวจปลายฤดู 2570 ว่าระดับที่ออกล่วงหน้าแม่นจริงแค่ไหน
// (ผลตรวจย้อนหลังเดิมใช้อากาศจริง ERA5 = พยากรณ์สมบูรณ์) + เก็บ VR (NOAA GFS) ต่อหน่วยคู่กันไว้ตัดสินว่าจะใส่ VR ในโมเดลไหม
// 1 บรรทัด = ผลที่ออกในวันนั้น (ครั้งแรกของวัน) → data/risk/arch/YYYY-MM.jsonl
//   {v, iss (วันที่ออก, ไทย), gen, model, run (วันที่คำนวณ FWI), cyc (รอบ GFS), cols, days:[{d, lead, tm|st|wa:[[หน่วย,lat,lon,ระดับ,p,FWI,จุด3วัน,ความถี่ในอดีต,VRเฉลี่ย,VRสูงสุด]…]}], g:{"la,lo":[[FFMC,DMC,DC,ISI,BUI,FWI] ต่อวันใน days]}}
// VR ของหน่วย = ค่าที่พิกัดหน่วย (bilinear จากตาราง 0.25°) ของวัน UTC (07:00–06:00 น. ไทย แบบกรมอุตุฯ/vrsum) · เฉลี่ย = ค่าเฉลี่ยรายชั่วโมง · สูงสุด = ชั่วโมงสูงสุด · ข้อมูลครอบไม่ถึง 21 ชม. = null (เช่นรอบ GFS เริ่มกลางวัน — ค่าเฉลี่ยจะเอียงไปช่วงบ่าย/กลางคืน)
const fs = require('fs'), path = require('path');

function vrDays(j) {
  if (!j || !j.v || !j.h) return null;
  const c0 = Date.parse(String(j.cyc).replace('Z', ':00Z')), V = j.v.map(s => Buffer.from(s, 'base64')), t = j.h.map(h => c0 + h * 36e5), q = j.q || 100;
  const sz = k => k < t.length - 1 ? t[k + 1] - t[k] : t[k] - t[k - 1], D = {};
  t.forEach((ms, k) => { const d = new Date(ms).toISOString().slice(0, 10); (D[d] = D[d] || []).push(k) });
  const at = (a, la, lo) => {
    const fx = (lo - j.x0) / j.d, fy = (la - j.y0) / (j.dy || j.d);
    if (fx < 0 || fy < 0 || fx > j.nx - 1 || fy > j.ny - 1) return null;
    const i = Math.min(j.nx - 2, Math.floor(fx)), k = Math.min(j.ny - 2, Math.floor(fy)), u = fx - i, w = fy - k, p = k * j.nx + i;
    return (a[p] * (1 - u) * (1 - w) + a[p + 1] * u * (1 - w) + a[p + j.nx] * (1 - u) * w + a[p + j.nx + 1] * u * w) * q;
  };
  return { cyc: j.cyc, unit(d, la, lo) {
    const ks = D[d]; if (!ks || ks.reduce((s, k) => s + sz(k), 0) < 756e5) return null;
    const v = ks.map(k => at(V[k], la, lo)); if (v.some(x => x == null)) return null;
    const r = x => Math.round(x / 10) * 10;
    return [r(v.reduce((s, x) => s + x, 0) / v.length), r(Math.max(...v))];
  } };
}

/* K = ผลของ risksum.riskDays · gfs = เนื้อ data/gfs_vr.json (หรือ null) · om = เนื้อ data/risk/fwi_om.json (หรือ null) */
function snap(K, gfs, om, now = Date.now()) {
  const VR = vrDays(gfs), iss = new Date(now + 7 * 36e5).toISOString().slice(0, 10);
  const days = K.days.map(D => {
    const o = { d: D.d, lead: D.lead };
    for (const kind of ['tm', 'st', 'wa']) if (D[kind]) o[kind] = D[kind].map(r => r.concat(VR ? (VR.unit(D.d, r[1], r[2]) || [null, null]) : [null, null]));
    return o;
  });
  let g = null;
  if (om && om.days && om.g) { const ix = days.map(D => om.days.indexOf(D.d)); g = {}; for (const [k, rows] of Object.entries(om.g)) g[k] = ix.map(i => i < 0 ? null : rows[i] || null) }
  return { v: 1, iss, gen: K.generated, model: K.model, run: om && om.upd || null, cyc: VR ? VR.cyc : null, cols: K.cols.concat(['VR เฉลี่ย', 'VR สูงสุด']), days, g };
}

/* เพิ่มบรรทัดของวันนี้ลงไฟล์เดือน ถ้ายังไม่มีวันนั้น (ผลที่ออกครั้งแรกของวัน = ผลที่ผู้ใช้เห็นตอนเช้า) · คืนค่า path หรือ null ถ้ามีแล้ว */
function append(dir, rec) {
  const f = path.join(dir, rec.iss.slice(0, 7) + '.jsonl');
  let txt = ''; try { txt = fs.readFileSync(f, 'utf8') } catch (e) { }
  if (txt.split('\n').some(l => l.startsWith(`{"v":1,"iss":"${rec.iss}"`))) return null;
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(f, (txt && !txt.endsWith('\n') ? '\n' : '') + JSON.stringify(rec) + '\n');
  return f;
}
module.exports = { vrDays, snap, append };
