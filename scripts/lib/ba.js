// รวมจุดความร้อนเป็นเหตุการณ์ สำหรับภาพก่อน/หลังไฟ (scripts/build_ba.js) — ฟังก์ชันบริสุทธิ์ มีเทสต์ test/ba.test.js
const D = (y, m) => Date.UTC(y, m - 1, 1) / 864e5, KM = 1, DAY = 3;
const km = (a, b) => Math.hypot((a[3] - b[3]) * 1.08e-3, (a[2] - b[2]) * 1.113e-3);   // la/lo × 1e5 → กม. (ละติจูด ~14°)
const top = a => { const c = {}; a.forEach(v => { c[v] = (c[v] || 0) + 1 }); return Object.keys(c).sort((x, y) => c[y] - c[x])[0] };
// กลุ่มพื้นที่ (18 ธ.ค. 69 ผู้ใช้ขอเพิ่มดงใหญ่ + พื้นที่เฝ้าระวังพิเศษ): ต่อกลุ่มจุดแยกกันในแต่ละกลุ่ม → เหตุการณ์เดิมของ สบอ.1 ไม่เปลี่ยนรหัส (ไม่ไปต่อกับจุดข้ามเขต)
const GRP = { s1: a => !/ดงใหญ่|นอกพื้นที่|เฝ้าระวัง/.test(a), dy: a => /ดงใหญ่/.test(a), wa: a => /^พื้นที่เฝ้าระวังพิเศษ /.test(a) };
// enc = data/hotspots_api.json .enc (ต่อจุด wadata ด้วย withWA แล้ว) · คืนเหตุการณ์เรียงจำนวนจุดมาก → น้อย
function events(j, fy, min = 2, grp = 's1') {
  const y = fy - 543, ok = GRP[grp], R = j.r.filter(r => r[0] >= D(y - 1, 10) && r[0] < D(y, 10) && ok(j.ar[r[9]]));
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
// ต่อจุดพื้นที่เฝ้าระวังพิเศษ (บล็อก wadata: [day,hhmm,la5,lo5,sat,cf,tm,area,firms]) ท้าย enc ในรูปแถวเดียวกัน · ar = "พื้นที่เฝ้าระวังพิเศษ <ชื่อ>" (WA_PRE ของ tamroypao) · ไม่แก้ enc เดิม
function withWA(j, wa, names) {
  const J = { ...j, ar: [...j.ar], st: [...j.st], tm: [...j.tm], pv: [...j.pv], sat: [...j.sat], r: [...j.r] }, ix = (a, v) => { let i = a.indexOf(v); if (i < 0) { a.push(v); i = a.length - 1 } return i }, st = ix(J.st, 'ไม่มี');
  for (const r of (wa && wa.r) || []) { const t = String(wa.tm[r[6]] || 'ไม่ระบุ|ไม่ระบุ|ไม่ระบุ').split('|'), id = wa.ids[r[7]];
    J.r.push([r[0], r[1], r[2], r[3], ix(J.sat, wa.sat[r[4]]), 0, ix(J.pv, t[2] || 'ไม่ระบุ'), 0, ix(J.tm, t[0] + '|' + t[1]), ix(J.ar, 'พื้นที่เฝ้าระวังพิเศษ ' + ((names || {})[id] || id)), st]) }
  return J;
}
// ขอบเขตรอยไหม้จากภาพก่อน/หลัง (--area, 18 ธ.ค. 69): กริด 20 ม. n×n · nbA/nbB = NBR ก่อน/หลัง (NaN = ใช้ไม่ได้: เมฆ เงา น้ำ ไม่มีข้อมูล)
//  เมล็ด = พิกเซล dNBR ≥ P.s ในรัศมี P.r พิกเซลจากจุดความร้อน (pts = [[x,y] พิกเซล]) · ขยายไปพิกเซลติดกัน 8 ทิศที่ dNBR ≥ P.g และ NBR หลัง < P.b
//  ไม่ขยายจากทั้งภาพ → แปลงเกษตรที่เก็บเกี่ยวห่างจากจุดไม่ถูกนับ ถ้าไม่ต่อกับรอยไหม้ · คืน {m: Uint8Array (1 = รอยไหม้), c: จำนวนพิกเซล, v: สัดส่วนพิกเซลใช้ได้ในรัศมีเมล็ด}
const BP = { s: 0.25, g: 0.15, b: 0.3, r: 19 };   /* ทดลอง 12 เหตุการณ์ 18 ธ.ค. 69: 0.15/0.10 หมอก+ใบร่วงป่าเต็งรังเป็นรอยทั้งภาพ (1,809 ไร่ ต่อ อส. 80) · 0.25/0.15 = 114 ไร่ รอยชัดลดไม่เกิน 15% */
function burnMask(n, nbA, nbB, pts, P = BP) {
  const m = new Uint8Array(n * n), q = []; let ok = 0, all = 0;
  const d = i => nbA[i] - nbB[i], grow = i => d(i) >= P.g && nbB[i] < P.b;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; if (!pts.some(([px, py]) => (x - px) ** 2 + (y - py) ** 2 <= P.r * P.r)) continue; all++; if (Number.isNaN(d(i))) continue; ok++; if (d(i) >= P.s && nbB[i] < P.b && !m[i]) { m[i] = 1; q.push(i) } }
  while (q.length) { const i = q.pop(), x = i % n, y = (i - x) / n; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const j = Y * n + X; if (!m[j] && grow(j)) { m[j] = 1; q.push(j) } } }
  let c = 0; for (const v of m) c += v; return { m, c, v: all ? ok / all : 0 };
}
// เส้นขอบ (สำหรับ PNG ซ้อนภาพ): 2 = ขอบ (มีเพื่อนบ้าน 4 ทิศที่ไม่ใช่รอย) · 1 = ด้านใน
const edge = (m, n) => m.map((v, i) => { if (!v) return 0; const x = i % n, y = (i - x) / n; return x && y && x < n - 1 && y < n - 1 && m[i - 1] && m[i + 1] && m[i - n] && m[i + n] ? 1 : 2 });
// ---- ต่อยอดภาพก่อน/หลังไฟ (28 ธ.ค. 69 ผู้ใช้สั่ง) ใช้ใน scripts/ba_more.js ----
// ระดับการเปลี่ยนแปลงจากไฟ จาก dNBR (เกณฑ์ Key & Benson ของ USGS): 1 ต่ำ <0.27 · 2 ปานกลางค่อนต่ำ <0.44 · 3 ปานกลางค่อนสูง <0.66 · 4 สูง
const sevOf = d => d < .27 ? 1 : d < .44 ? 2 : d < .66 ? 3 : 4;
const med = a => { if (!a.length) return NaN; const b = Float64Array.from(a).sort(); return b[b.length >> 1] };
// พิกเซลอ้างอิง = ไม่ไหม้ ห่างรอยเกิน gap พิกเซล · ภาพก่อนไฟเขียวพอกับในรอย (p10–p90) · ก่อน/หลังไม่เปลี่ยน (|dNBR| < 0.1)
function refMask(n, m, A, B, gap = 5) {
  const near = new Uint8Array(n * n), v = []; for (let i = 0; i < n * n; i++) if (m[i]) { if (!Number.isNaN(A[i])) v.push(A[i]); const x = i % n, y = (i - x) / n; for (let Y = Math.max(0, y - gap); Y <= Math.min(n - 1, y + gap); Y++) for (let X = Math.max(0, x - gap); X <= Math.min(n - 1, x + gap); X++) near[Y * n + X] = 1 }
  v.sort((a, b) => a - b); const lo = v[Math.floor(v.length * .1)], hi = v[Math.floor(v.length * .9)], r = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) if (!near[i] && A[i] >= lo && A[i] <= hi && Math.abs(A[i] - B[i]) < .1) r[i] = 1; return r;
}
// การฟื้นตัว (%): ส่วนต่างมัธยฐาน NBR ของพิกเซลอ้างอิงกับในรอยไหม้ หายไปเท่าไรเทียบกับหลังไฟทันที (หักสภาพก่อนไฟ) → ตัดผลของฤดูกาลที่เปลี่ยนทั้งป่า
// คืน null เมื่อวัดไม่ได้: รอย/อ้างอิงน้อยกว่า 20/200 พิกเซล · ใช้ได้ไม่ถึงครึ่ง · ส่วนต่างหลังไฟ < 0.1
function recov(m, ref, A, B, T) {
  const g = (k, N) => { const v = []; let t = 0; for (let i = 0; i < k.length; i++) if (k[i]) { t++; if (!Number.isNaN(T[i]) && !Number.isNaN(A[i]) && !Number.isNaN(B[i])) v.push(N[i]) } return [med(v), v.length, t] };
  const [ta, n1, t1] = g(m, A), [tb] = g(m, B), [tt] = g(m, T), [ra, n2, t2] = g(ref, A), [rb] = g(ref, B), [rt] = g(ref, T);
  if (n1 < 20 || n2 < 200 || n1 < t1 / 2 || n2 < t2 / 2) return null; const d0 = (rb - tb) - (ra - ta), d1 = (rt - tt) - (ra - ta); if (!(d0 >= .1)) return null;
  return Math.max(0, Math.min(100, Math.round((1 - d1 / d0) * 100)));
}
// ช่วงวันที่หาภาพติดตาม: [เดือน, เป้าหมาย, เร็วสุด, ช้าสุด] นับจากจุดความร้อนสุดท้าย (3 เดือน = ต้องไม่ทับช่วง 1 เดือน · 12 เดือน = ฤดูเดียวกับภาพหลังไฟ)
const RECW = [[1, 30, 20, 55], [3, 90, 65, 130], [12, 365, 335, 400]];
// แบ่งพิกเซลที่หลายเหตุการณ์นับซ้ำ: ให้เหตุการณ์ที่มีจุดความร้อนใกล้พิกเซลนั้นที่สุด · evs = [{id, px: [[คีย์กริดร่วม, x ม., y ม.]…], pts: [[x, y]…]}] → {ids, own:{id:จำนวน}, pair:{'a|b':จำนวน}}
function splitPx(evs) {
  const M = new Map(), own = {}, pair = {}; evs.forEach((e, k) => { own[e.id] = 0; for (const p of e.px) { const o = M.get(p[0]); if (o) o.push(k); else M.set(p[0], [k, p[1], p[2]]) } });
  for (const v of M.values()) { const ks = [v[0], ...v.slice(3)]; let b = ks[0], bd = Infinity; if (ks.length > 1) { for (const k of ks) for (const [x, y] of evs[k].pts) { const d = (x - v[1]) ** 2 + (y - v[2]) ** 2; if (d < bd) { bd = d; b = k } }
      for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const q = [evs[ks[i]].id, evs[ks[j]].id].sort().join('|'); pair[q] = (pair[q] || 0) + 1 } } own[evs[b].id]++ }
  return { own, pair };
}
module.exports = { sevOf, refMask, recov, RECW, splitPx, events, addOff, dayPick, fyOf, autoPick, withWA, GRP, BP, burnMask, edge };
