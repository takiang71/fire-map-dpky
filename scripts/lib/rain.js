// ฝนรายวันของสถานีกรมอุตุฯ (TMD API WeatherToday V2) — ใช้กับ scripts/sync_rain.js และ test/rain.test.js
// ต้นทางให้เฉพาะ "วันนี้" (ฝน 24 ชม. ถึง 07:00 น.) ไม่มีย้อนหลัง → ต้องเก็บเองทุกวัน (ผู้ใช้สั่ง 4 ธ.ค. 69 "เก็บเลย")
// วันที่ของฝน = วันที่ตรวจวัด − 1 วัน: ค่าที่วัด 07:00 น. วันที่ 4 คือฝนตั้งแต่ 07:00 น. วันที่ 3 → นับเป็นวันที่ 3
//   ตรงกับแผนที่ CDD กรมอุตุฯ ที่ "วันที่ 3" นับฝนช่วงนี้แล้ว (ตรวจ 4 ธ.ค. 69: อรัญประเทศ 3.6 มม. → แผนที่วันที่ 3 ลดเหลือ 2–4 วัน)
const TH = 3; /* เกณฑ์วันแล้ง: ฝน < 3 มม. (นิยามเดียวกับแผนที่ CDD กรมอุตุฯ) */
const addD = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const num = v => { const x = parseFloat(v); return v == null || v === '' || isNaN(x) || x < 0 ? null : Math.round(x * 10) / 10 };

/** แปลงผล WeatherToday (JSON) → {day, obs, st:{wmo:[ชื่อ,lat,lon,จังหวัด]}, v:{wmo:มม.|null}} · day = วันที่ของฝน */
function parse(j) {
  const a = j && j.Stations && j.Stations.Station;
  if (!Array.isArray(a) || !a.length) throw new Error('รูปแบบ WeatherToday ไม่ถูกต้อง (ไม่มี Stations.Station)');
  const st = {}, v = {}, cnt = {};
  for (const s of a) {
    const o = s.Observation || {}, t = String(o.DateTime || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) continue;
    cnt[t] = (cnt[t] || 0) + 1;
  }
  const obs = Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x])[0];
  if (!obs) throw new Error('WeatherToday ไม่มีวันที่ตรวจวัด');
  for (const s of a) {
    const id = String(s.WmoStationNumber || '').trim(), o = s.Observation || {};
    if (!id || String(o.DateTime || '').slice(0, 10) !== obs) continue;
    st[id] = [String(s.StationNameThai || '').trim(), +(+s.Latitude).toFixed(4), +(+s.Longitude).toFixed(4), String(s.Province || '').trim()];
    v[id] = num(o.Rainfall);
  }
  return { day: addD(obs, -1), obs, st, v };
}

/** วันแล้งต่อเนื่องของสถานี นับถอยจากวันที่ last · D = {วันที่:{wmo:มม.}}
 *  คืน {n, ge, rain} — n วันติดกันที่ฝน < 3 มม. · ge = true เมื่อนับชนต้นประวัติหรือวันที่ขาด (ค่าจริง ≥ n) · rain = วันที่ฝนถึงเกณฑ์ล่าสุด */
function stCdd(D, id, last) {
  let n = 0;
  for (let d = last; ; d = addD(d, -1)) {
    const day = D[d], x = day ? day[id] : undefined;
    if (x == null) return { n, ge: true, rain: null };
    if (x >= TH) return { n, ge: false, rain: d };
    n++;
  }
}

module.exports = { parse, stCdd, addD, TH };
