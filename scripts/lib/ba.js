// รวมจุดความร้อนเป็นเหตุการณ์ สำหรับภาพก่อน/หลังไฟ (scripts/build_ba.js) — ฟังก์ชันบริสุทธิ์ มีเทสต์ test/ba.test.js
const D = (y, m) => Date.UTC(y, m - 1, 1) / 864e5, KM = 1, DAY = 3;
const km = (a, b) => Math.hypot((a[3] - b[3]) * 1.08e-3, (a[2] - b[2]) * 1.113e-3);   // la/lo × 1e5 → กม. (ละติจูด ~14°)
const top = a => { const c = {}; a.forEach(v => { c[v] = (c[v] || 0) + 1 }); return Object.keys(c).sort((x, y) => c[y] - c[x])[0] };
// enc = data/hotspots_api.json .enc · คืนเหตุการณ์เรียงจำนวนจุดมาก → น้อย
function events(j, fy, min = 2) {
  const y = fy - 543, R = j.r.filter(r => r[0] >= D(y - 1, 10) && r[0] < D(y, 10) && !/ดงใหญ่|นอกพื้นที่/.test(j.ar[r[9]]));
  const p = R.map((_, i) => i), f = i => p[i] === i ? i : p[i] = f(p[i]);
  for (let a = 0; a < R.length; a++) for (let b = a + 1; b < R.length; b++) if (Math.abs(R[a][0] - R[b][0]) <= DAY && km(R[a], R[b]) <= KM) p[f(a)] = f(b);
  const G = {}; R.forEach((r, i) => (G[f(i)] = G[f(i)] || []).push(r));
  return Object.values(G).filter(g => g.length >= min).map(g => {
    g.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const la = g.map(r => r[2] / 1e5), lo = g.map(r => r[3] / 1e5), s = Math.min(...la), n = Math.max(...la), w = Math.min(...lo), e = Math.max(...lo), c = [(s + n) / 2, (w + e) / 2], iso = d => new Date(d * 864e5).toISOString().slice(0, 10);
    return { id: iso(g[0][0]).replace(/-/g, '') + '-' + Math.round(c[0] * 1e3) + '-' + Math.round(c[1] * 1e3), n: g.length, d0: g[0][0], d1: g[g.length - 1][0], c, ext: [(n - s) * 111.3, (e - w) * 108],
      ar: top(g.map(r => j.ar[r[9]])), st: top(g.map(r => j.st[r[10]])), tm: top(g.map(r => j.tm[r[8]])), pv: top(g.map(r => j.pv[r[6]])), pts: g.map(r => ({ d: iso(r[0]), t: r[1], la: r[2] / 1e5, lo: r[3] / 1e5, s: j.sat[r[4]] })) }
  }).sort((a, b) => b.n - a.n || a.d0 - b.d0);
}
// ค่าที่ต้องบวกให้ภาพ v0 มีหน่วยเท่า c1 (DN = สะท้อน×1e4 + 1000) · วัด 17 ธ.ค. 69 จากภาพวันเดียวกัน: ต่างคงที่ 1000
// รุ่น 04.00 ธง boa_offset_applied ผิดบางภาพ (มี.ค.–เม.ย. 2565 บอก false ทั้งที่หักแล้ว) → ดูเปอร์เซ็นไทล์ 0.1 ของแถบแดง
function addOff(s, red) {
  if (!s.v0) return 0; if (s.boa || s.bl < 4) return 1000;
  const a = [...red].filter(v => v).sort((x, y) => x - y); return a.length && a[Math.floor(a.length * .001)] < 900 ? 1000 : 0;
}
// วันเดียวกัน กริดเดียวกัน มีหลายรุ่น → c1 ก่อน แล้วรุ่นประมวลผลใหม่สุด
function dayPick(L) {
  const m = new Map(); for (const s of L) { const k = s.g + s.d, o = m.get(k); if (!o || (o.v0 && (!s.v0 || s.bl > o.bl))) m.set(k, s) } return [...m.values()];
}
// ปีงบของวัน (วันนับจาก 1970) · ต.ค. ขึ้นปีงบใหม่
const fyOf = d => { const t = new Date(d * 864e5); return t.getUTCFullYear() + 543 + (t.getUTCMonth() >= 9 ? 1 : 0) };
// โหมดอัตโนมัติ: เหตุการณ์ที่ยังไม่มีใน index/skip · จุดสุดท้ายผ่านมา ≥3 วัน (กลุ่มปิดแล้ว ตามเกณฑ์ต่อกลุ่ม ≤3 วัน) และ ≤70 วัน (ค้นภาพหลัง ±60 วัน + เผื่อ) · เก่าก่อน
function autoPick(all, today, done, skip) {
  return all.filter(g => !done.has(g.id) && !(g.id in skip) && today - g.d1 > DAY && today - g.d1 <= 70).sort((a, b) => a.d1 - b.d1 || b.n - a.n);
}
module.exports = { events, addOff, dayPick, fyOf, autoPick };
