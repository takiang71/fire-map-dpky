// นำเข้า shapefile จุด UTM ใน .zip ที่ผู้ใช้ส่ง 5 พ.ย. 69: "ที่ตั้งหน่วยพิทักษ์ จุดสกัด และฐานเฉพาะกิจ" → data/ranger.json · "พิกัดฐานป้องกันรักษาป่า" → data/fbase.json (เลือกตามฟิลด์ใน DBF)
// · "พื้นที่จัดทำลานเฮลิคอปเตอร์และแหล่งน้ำ2568" (ผู้ใช้ส่ง 12 ธ.ค. 69, ฟิลด์ S_N) → data/heli.json
// node scripts/import_rangers.js <ไฟล์.zip>
// ฟิลด์ DBF (UTF-8): nationalpa, station_na, short_name, remark (ที่ทำการ|หน่วยพิทักษ์|จุดสกัด|ฐานเฉพาะกิจ), Name, TUM, AMP, PROV
// ใช้พิกัดจากเรขาคณิตใน .shp (ทุกจุดเป็น UTM 47N ตาม .prj) — ช่อง X/Y ใน DBF บางแถวเป็นโซน 48 หรือ 0 จึงไม่ใช้
const fs = require('fs');
const path = require('path');
const { unzip } = require('./lib/xlsx.js');
const { utmToLL } = require('./lib/tiff.js');

const zip = process.argv[2];
if (!zip) { console.error('ใช้: node scripts/import_rangers.js <ไฟล์.zip>'); process.exit(1) }
const Z = unzip(fs.readFileSync(zip));
const find = ext => { const k = Object.keys(Z).find(n => n.toLowerCase().endsWith(ext)); if (!k) throw new Error('ไม่พบ ' + ext); return Z[k] };
const prj = find('.prj').toString();
const zone = +((prj.match(/UTM_Zone_(\d+)N/i) || [])[1] || 0);
if (!zone) throw new Error('.prj ไม่ใช่ UTM ซีกโลกเหนือ: ' + prj.slice(0, 80));
const shp = find('.shp'), dbf = find('.dbf');
const pts = []; let p = 100;
while (p < shp.length) { const len = shp.readInt32BE(p + 4) * 2, t = shp.readInt32LE(p + 8); pts.push(t === 1 ? [shp.readDoubleLE(p + 12), shp.readDoubleLE(p + 20)] : null); p += 8 + len }
const n = dbf.readUInt32LE(4), hl = dbf.readUInt16LE(8), rl = dbf.readUInt16LE(10), F = [];
for (let o = 32; dbf[o] !== 0x0d; o += 32) F.push({ n: dbf.slice(o, o + 11).toString('latin1').replace(/\0.*$/, ''), l: dbf[o + 16] });
// ชุดข้อมูลแยกตามฟิลด์: station_na = หน่วยพิทักษ์ฯ → data/ranger.json · ban = "พิกัดฐานป้องกันรักษาป่า" (ผู้ใช้ส่ง 5 พ.ย. 69) → data/fbase.json
const fbase = F.some(f => f.n === 'ban');
// ลานจอดเฮลิคอปเตอร์ (ฟิลด์ S_N T_N A_N P_N — ผู้ใช้ส่ง 12 ธ.ค. 69) แยกไปทำใน heli()
if (F.some(f => f.n === 'S_N')) { heli(); process.exit(0) }
const feats = [];
for (let i = 0; i < n; i++) {
  let o = hl + i * rl + 1; const r = {};
  for (const f of F) { r[f.n] = dbf.slice(o, o + f.l).toString('utf8').replace(/\0/g, '').trim(); o += f.l }
  if (!pts[i]) continue;
  const [lo, la] = utmToLL(pts[i][0], pts[i][1], zone);
  const properties = fbase
    ? { n: r.name, s: r.name.replace(/^ฐานปฏิบัติการป้องกันรักษาป่า/, 'ฐานฯ '), t: 'ฐานป้องกันรักษาป่า', p: r.note, ban: r.ban, mo: +r.mo || 0, tam: r.tambon, amp: r.amphoe === 'เมือง' && r.province ? 'เมือง' + r.province : r.amphoe, prov: r.province, utm: [r.zone, +r.x, +r.y] }
    : { n: r.station_na, s: r.short_name || r.Name || r.station_na, t: r.remark, p: r.nationalpa, tam: r.TUM, amp: r.AMP, prov: r.PROV };
  feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [+lo.toFixed(6), +la.toFixed(6)] }, properties });
}
const T = {}; feats.forEach(f => T[f.properties.t] = (T[f.properties.t] || 0) + 1);
const out = path.join(__dirname, '..', 'data', fbase ? 'fbase.json' : 'ranger.json');
fs.writeFileSync(out, JSON.stringify({ type: 'FeatureCollection', src: path.basename(zip), features: feats }));
console.log(path.basename(out), feats.length, 'จุด', JSON.stringify(T), fs.statSync(out).size, 'ไบต์');

// ---------- ลานจอดเฮลิคอปเตอร์ → data/heli.json ----------
// S_N ปนชื่อสถานที่กับลักษณะพื้นผิว ("เลิงไผ่เลิงลี ทุ่งหญ้า", "ทุ่งหญ้า/หน่วยพิทักษ์ฯ ที่ 10 (วังครก)") → แยกเป็น s (ชื่อสั้น) + g (พื้นผิว)
// จุดที่ห่างกัน <50 ม. รวมเป็นแห่งเดียว c = จำนวนลาน (ไฟล์มีลานคอนกรีตที่ทำการ ทล. 2 แถวห่าง ~40 ม. และแถว ID 28 "ลานหิน/ทุ่งหญ้า" ซ้ำพิกัดกับ ID 5 ทุ่งบังเอิญ → ใช้เป็นพื้นผิว)
// p = พื้นที่อนุรักษ์จากแนวเขตในเว็บ (scripts/lib/area.js) · X/Y ใน DBF บางแถวเป็นโซน 48 หรือ 0 จึงใช้เรขาคณิต .shp
function heli() {
  const { where } = require('./lib/area.js');
  const SURF = /\s*((ลาน(หิน|ดิน|คอนกรีต)(สลับกับทุ่งหญ้า)?|ทุ่งหญ้า))$/;
  const cut = (v, pre) => String(v || '').replace(new RegExp('^' + pre + '\\.\\s*'), '').trim();
  const rows = [];
  for (let i = 0; i < n; i++) {
    let o = hl + i * rl + 1; const r = {};
    for (const f of F) { r[f.n] = dbf.slice(o, o + f.l).toString('utf8').replace(/\0/g, '').trim(); o += f.l }
    if (!pts[i]) continue;
    const [lo, la] = utmToLL(pts[i][0], pts[i][1], zone), raw = r.S_N;
    let s = raw, g = '';
    const sl = raw.indexOf('/');
    if (sl > 0) { g = raw.slice(0, sl).trim(); s = raw.slice(sl + 1).trim() } else { const m = raw.match(SURF); if (m && m.index > 0) { g = m[1]; s = raw.slice(0, m.index).trim() } }
    if (g === 'ดิน') g = 'ลานดิน';
    if (/^(ทุ่งหญ้า|ลาน(หิน|ดิน))$/.test(s)) { s = raw; g = raw } /* ไม่มีชื่อสถานที่ มีแต่พื้นผิว (ID 29) */
    let amp = cut(r.A_N, 'อ'); const prov = cut(r.P_N, 'จ');
    if (amp === 'เมือง' && prov) amp = 'เมือง' + prov;
    const w = where(lo, la);
    rows.push({ lo, la, n: raw, s, g, tam: cut(r.T_N, 'ต'), amp, prov, p: w ? w.ar : '' });
  }
  const dm = (a, b) => Math.hypot((a.lo - b.lo) * 107900, (a.la - b.la) * 110600);
  const out = [];
  for (const r of rows) {
    const k = out.find(x => dm(x, r) < 50);
    if (k) { if (r.n === k.n) k.c++; else if (!k.g) k.g = r.n; continue }
    out.push(Object.assign({ c: 1 }, r));
  }
  const feats = out.map(r => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [+r.lo.toFixed(6), +r.la.toFixed(6)] }, properties: Object.assign({ n: r.n, s: r.s, t: 'ลานจอดเฮลิคอปเตอร์' }, r.g ? { g: r.g } : {}, r.p ? { p: r.p } : {}, { tam: r.tam, amp: r.amp, prov: r.prov }, r.c > 1 ? { c: r.c } : {}) }));
  const P = {}; feats.forEach(f => { const k = f.properties.p || 'นอกแนวเขต'; P[k] = (P[k] || 0) + 1 });
  const fn = path.join(__dirname, '..', 'data', 'heli.json');
  fs.writeFileSync(fn, JSON.stringify({ type: 'FeatureCollection', src: path.basename(zip), features: feats }));
  console.log('heli.json', rows.length, 'แถว →', feats.length, 'แห่ง', JSON.stringify(P), fs.statSync(fn).size, 'ไบต์');
}
