#!/usr/bin/env node
// ชั้น "แม่น้ำ ลำน้ำ (ThaiWater)" + เส้นทางน้ำจากกลุ่มป่าถึงทะเล (13 ธ.ค. 69 ผู้ใช้สั่ง: แบบ ก "แต่ให้ไล่เส้นทางลำน้ำทุกเส้นที่ออกไปจากกลุ่มป่าฯ ไปด้วยไปออกทะเล")
//   1) เส้นลำน้ำจริง (ลากจากแผนที่ ไม่ใช่คำนวณ) จากคลังข้อมูลน้ำแห่งชาติ (สสน.) — GeoServer ของ thaiwater.net ไม่เปิด WFS
//      ใช้ WMS GetFeatureInfo (info_format=application/json) ทีละช่อง 0.1° (buffer ครอบทั้งช่อง) · ช่องที่ได้ ≥ CAP เส้น แบ่ง 4 ช่องย่อย
//      เก็บเส้นที่มีจุดยอดในแนวเขต (geo.cons + data/watch.json จปร.) ทั้งเส้น {k:'t', n: ชื่อ str_namt, c: str_class}
//   2) เส้นทางน้ำไหลออก: กราฟทางน้ำ OpenStreetMap (ทิศของ way = ทิศน้ำไหล ตามข้อตกลง OSM)
//      จุดเริ่ม = ลำน้ำ ThaiWater ที่ข้ามแนวเขตออกไป (ผูกกับโหนด OSM ใกล้สุด ≤ SNAP กม.) + way OSM ที่ไหลจากในเขตออกนอกเขต
//      ไล่ตามทิศ way ไปจนสุด → ต่อ way ที่ผ่านโหนดปลาย (เลือกประเภทดีสุด river > canal > stream > drain/ditch) จนไม่มีทางต่อ = ปากน้ำ
//      {k:'f', n: ชื่อ, o: ลำดับปากน้ำใน outlets, d: กม. ถึงปากน้ำ}
// ผล: data/twriv/riv.json {type, src, built, outlets:[{n, sea, c:[lon,lat], s: จำนวนสายที่ไหลไป}], features}
// รันมือ (ข้อมูลเส้นลำน้ำไม่เปลี่ยนบ่อย):
//   node scripts/import_river25.js <river_wgs84_25basin.shp> <sh.json>   (19 ธ.ค. 69: เส้นในแนวเขต + ลำน้ำสาขา ใช้ชุด 25 ลุ่มน้ำแทน ThaiWater)
//   node --max-old-space-size=8000 scripts/build_twriv.js --shp <sh.json> --cache <โฟลเดอร์แคช ThaiWater> --osm <far1.json,far2.json,…,near.json>
//   ไฟล์ OSM = ผล Overpass `way["waterway"="river"](bbox);out body geom qt;` (ภูมิภาค 8.3–17.8°N 99.8–107.3°E แบ่ง 4 ช่อง)
//     + `way["waterway"~"^(river|stream|canal|drain|ditch)$"](13.3,100.7,15.0,103.6);out body geom qt;`
// เทสต์ฟังก์ชันหลัก: test/twriv.test.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] };
const TW = 'https://www.thaiwater.net/api/geoserver/wms', LAYER = '27afb926-8017-4617-8cb2-528b5e747fa1';
const CAP = 1500, SNAP = 8, JUMP = [1, 2, 4, 8, 16];
/* ชื่อปากน้ำที่แสดง (ตามชื่อ way ปลายทางใน OSM) */
const OUTN = { 'แม่น้ำบางปะกง': 'ปากแม่น้ำบางปะกง จ.ฉะเชิงเทรา', 'แม่น้ำเจ้าพระยา': 'ปากแม่น้ำเจ้าพระยา จ.สมุทรปราการ', 'แม่น้ำบาสัก': 'ปากแม่น้ำโขง (สาขาบาสัก) เวียดนาม' };
/* ทะเลสาบที่ OSM ไม่มีเส้นลำน้ำผ่าน: ลำน้ำที่สิ้นสุดในกรอบ bb ไปต่อที่ทางออก out (ทะเลสาบเขมร → แม่น้ำโตนเลสาบ ไหลลงโขงที่พนมเปญ) */
const LAKES = [{ n: 'ทะเลสาบเขมร (โตนเลสาบ)', bb: [103.3, 12.4, 104.5, 13.5], out: [104.4304, 12.5663] }];

/* ชื่อแม่น้ำใน OSM ที่ไม่มีชื่อไทย → ชื่อไทยที่แสดง */
const NM = { 'Mae Lam Chi': 'ลำชี', 'Svay Chek River': 'สตึงสวายเจก', 'ស្ទឹងស្វាយចេក': 'สตึงสวายเจก', 'ស្ទឹងម្កាក់': 'สตึงมกัก', 'Sisophon River': 'สตึงศรีโสภณ', 'ស្ទឹងស៊ីសុផុន': 'สตึงศรีโสภณ', 'Mongkol Borei River': 'สตึงมงคลบุรี', 'ตลองบ้านด่าน': 'คลองบ้านด่าน' };

// ---------- เรขาคณิต ----------
const km = (a, b) => { const dx = (b[0] - a[0]) * 111.32 * Math.cos((a[1] + b[1]) / 2 * Math.PI / 180), dy = (b[1] - a[1]) * 110.57; return Math.hypot(dx, dy) };
const lenKm = c => { let t = 0; for (let i = 1; i < c.length; i++) t += km(c[i - 1], c[i]); return t };
function inRing(p, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c } return c }
/* polys: [[ring,…],…] (MultiPolygon coordinates) → ฟังก์ชันทดสอบจุด (เช็กกรอบก่อน) */
function inside(polys) {
  const P = polys.map(p => { let b = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of p[0]) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return { p, b } });
  return q => P.some(({ p, b }) => q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3] && inRing(q, p[0]) && !p.slice(1).some(h => inRing(q, h)));
}
function dp(pts, tol) { /* Douglas–Peucker (องศา) */
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]], t2 = tol * tol;
  while (st.length) {
    const [a, b] = st.pop(); const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
    let mi = -1, md = t2;
    for (let i = a + 1; i < b; i++) { const [px, py] = pts[i]; let t = ((px - ax) * dx + (py - ay) * dy) / L; t = Math.max(0, Math.min(1, t)); const ex = ax + t * dx - px, ey = ay + t * dy - py, e = ex * ex + ey * ey; if (e > md) { md = e; mi = i } }
    if (mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]) }
  }
  return pts.filter((_, i) => keep[i]);
}

// ---------- กราฟทางน้ำ OSM ----------
const RANK = { river: 0, canal: 1, stream: 2, drain: 3, ditch: 3 };
/* els: way จาก Overpass (out body geom) → {W:[{id,t,n,nd,g}], occ: Map โหนด → [[ลำดับ way, ตำแหน่ง]]} */
function graph(els) {
  const W = [], seen = new Set(), occ = new Map();
  for (const e of els) {
    if (e.type !== 'way' || seen.has(e.id) || !e.nodes || !e.geometry || e.nodes.length < 2 || e.nodes.length !== e.geometry.length) continue;
    const t = e.tags && e.tags.waterway; if (!(t in RANK)) continue;
    seen.add(e.id); const tg = e.tags;
    const w = { id: e.id, t, n: tg['name:th'] || (/[ก-๙]/.test(tg.name || '') ? tg.name : '') || tg['name:en'] || tg.name || '', sat: tg.source === 'sentinel-2', nd: e.nodes, g: e.geometry.map(p => [p.lon, p.lat]) };
    w.n = NM[w.n] || w.n; const wi = W.push(w) - 1;
    w.nd.forEach((n, i) => { let a = occ.get(n); if (!a) occ.set(n, a = []); a.push([wi, i]) });
  }
  return { W, occ };
}
/* ทางต่อจากโหนดปลายของ way wi: way อื่นที่ผ่านโหนดนี้ (ไม่ใช่โหนดสุดท้ายของมัน) ประเภทดีสุดเท่านั้น */
function next(G, wi) {
  const w = G.W[wi], c = (G.occ.get(w.nd[w.nd.length - 1]) || []).filter(([j, p]) => j !== wi && p < G.W[j].nd.length - 1);
  if (!c.length) return c;
  const r = Math.min(...c.map(([j]) => RANK[G.W[j].t])); return c.filter(([j]) => RANK[G.W[j].t] === r);
}
/* ไล่ตามทิศน้ำจากจุดเริ่ม [[wi,pos],…] → best: Map wi → ตำแหน่งแรกสุดที่ผ่าน, ends: Set wi ที่ไม่มีทางต่อ,
   jmp: Map wi → [j,pos] ข้ามช่องว่างข้อมูล (jump(wi, best) คืนจุดต่อหรือ null; ไม่ส่ง = ไม่ข้าม) */
function trace(G, seeds, jump) {
  const best = new Map(), ends = new Set(), jmp = new Map(), q = seeds.slice();
  while (q.length) {
    const [wi, p] = q.pop(); const b = best.get(wi);
    if (b !== undefined && b <= p) continue;
    const first = b === undefined; best.set(wi, p);
    if (!first) continue; /* ส่วนปลายเคยไล่แล้ว */
    const nx = next(G, wi);
    if (nx.length) { q.push(...nx); continue }
    const j = jump && jump(wi, best); if (j) { jmp.set(wi, j); q.push(j) } else ends.add(wi);
  }
  return { best, ends, jmp };
}
/* ไล่ตามน้ำทางเดียวจากจุดเริ่ม: ที่ทางแยกเลือกชื่อเดียวกับสายที่มา > ขึ้นต้น "แม่น้ำ" > ระยะถึงปากน้ำ dist(wi) สั้นสุด (Infinity = ไม่ถึงทะเล ไม่ไป)
   → {best: Map wi → ตำแหน่งแรกสุด, last(wi): way สุดท้ายที่ไหลไปถึง} */
function follow(G, seeds, jmp, dist) {
  const best = new Map(), nx = new Map();
  for (const s of seeds) for (let e = s; e;) {
    const [wi, p] = e, b = best.get(wi); if (b !== undefined) { if (p < b) best.set(wi, p); break }
    best.set(wi, p); const w = G.W[wi], c = next(G, wi).filter(([j]) => dist(j) < Infinity), sc = ([j]) => (w.n && G.W[j].n === w.n ? 0 : /^แม่น้ำ/.test(G.W[j].n) ? 1 : 2);
    c.sort((x, y) => sc(x) - sc(y) || dist(x[0]) - dist(y[0])); e = c[0] || jmp.get(wi); if (e) nx.set(wi, e[0]);
  }
  return { best, last: wi => { const z = new Set(); while (nx.has(wi) && !z.has(wi)) { z.add(wi); wi = nx.get(wi) } return wi } };
}
/* ระยะจากโหนดปลายของแต่ละ way ถึงปากน้ำ (สั้นสุด) + ปากน้ำ (way ปลายทาง) — Dijkstra ย้อนทาง (กันวน) */
function toOutlet(G, best, ends, jmp = new Map()) {
  const segLen = (wi, p) => lenKm(G.W[wi].g.slice(p));
  const E = new Map(), O = new Map(), rev = new Map(), end = wi => G.W[wi].g[G.W[wi].g.length - 1];
  for (const wi of best.keys()) {
    const J = jmp.get(wi), ed = J ? [[...J, km(end(wi), G.W[J[0]].g[J[1]])]] : next(G, wi).map(e => [...e, 0]);
    for (const [j, p, x] of ed) if (best.has(j)) { let a = rev.get(j); if (!a) rev.set(j, a = []); a.push([wi, segLen(j, p) + x]) }
  }
  const pq = []; for (const wi of ends) { E.set(wi, 0); O.set(wi, wi); pq.push([0, wi]) }
  while (pq.length) {
    pq.sort((a, b) => b[0] - a[0]); const [d, j] = pq.pop(); if (d > E.get(j)) continue;
    for (const [wi, l] of rev.get(j) || []) { const nd = d + l; if (!(E.get(wi) <= nd)) { E.set(wi, nd); O.set(wi, O.get(j)); pq.push([nd, wi]) } }
  }
  return { E, O, segLen };
}

// ---------- เส้น ThaiWater ต่อจากแนวเขต (13 ธ.ค. 69 ผู้ใช้สั่ง "ใช้เส้นลำน้ำ ThaiWater เป็นเส้นต่อเนื่องออกไปจากป่าด้วย ถ้าออกนอกประเทศค่อยใช้ OSM") ----------
class PQ { constructor() { this.a = [] } push(k, v) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p } }
  pop() { const a = this.a, t = a[0], l = a.pop(); if (a.length) { a[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[c][0] >= a[i][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c } } return t } get n() { return this.a.length } }
/* ดัชนีส่วนของเส้น: lines [[[lon,lat]…]…] → near(p, r กม.) = {d กม., l เส้น, s ส่วน, t 0..1} ใกล้สุดภายใน r หรือ null */
function segIndex(lines, K = 0.01) {
  const G = new Map();
  lines.forEach((c, l) => { for (let s = 0; s + 1 < c.length; s++) { const a = c[s], b = c[s + 1];
    for (let x = Math.floor(Math.min(a[0], b[0]) / K); x <= Math.floor(Math.max(a[0], b[0]) / K); x++) for (let y = Math.floor(Math.min(a[1], b[1]) / K); y <= Math.floor(Math.max(a[1], b[1]) / K); y++) { const k = x * 1e6 + y; let A = G.get(k); if (!A) G.set(k, A = []); A.push(l, s) } } });
  return (p, r) => {
    const R = Math.ceil(r / (K * 108)), gx = Math.floor(p[0] / K), gy = Math.floor(p[1] / K), cx = 111.32 * Math.cos(p[1] * Math.PI / 180), cy = 110.57; let best = null;
    for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) { const A = G.get((gx + dx) * 1e6 + gy + dy); if (!A) continue;
      for (let i = 0; i < A.length; i += 2) { const l = A[i], s = A[i + 1], a = lines[l][s], b = lines[l][s + 1];
        const ax = (a[0] - p[0]) * cx, ay = (a[1] - p[1]) * cy, bx = (b[0] - p[0]) * cx, by = (b[1] - p[1]) * cy, vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy;
        let t = L ? -(ax * vx + ay * vy) / L : 0; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(ax + t * vx, ay + t * vy);
        if (d <= r && (!best || d < best.d)) best = { d, l, s, t } } }
    return best;
  };
}
/* กราฟไม่มีทิศของเส้น ThaiWater ระดับจุดยอด (ปัดพิกัด ~20 ม. = โหนดเดียวกัน) — ลำน้ำสาขาบรรจบกลางเส้นได้เอง
   ข้อมูลเส้นมักไม่แตะกันจริง (ปลายห่างลำน้ำหลัก ~100 ม.) → ปลายเส้นที่ไม่ต่อกับใคร เชื่อมกับจุดยอดของเส้นอื่นที่ใกล้สุด ≤ bridge กม.
   → {pos: Map โหนด → [lon,lat], adj: Map โหนด → [[โหนด, กม., ลำดับเส้นเดิม (-1 = เส้นเชื่อม)]], nk, near(p, r) โหนดใกล้สุด} */
function twGraph(parts, bridge = 0.2) {
  const nk = p => Math.round(p[0] / 2e-4) + ',' + Math.round(p[1] / 2e-4), pos = new Map(), adj = new Map(), own = new Map();
  const edge = (u, v, d, i) => { if (u === v) return; let A = adj.get(u); if (!A) adj.set(u, A = []); A.push([v, d, i]); let B = adj.get(v); if (!B) adj.set(v, B = []); B.push([u, d, i]) };
  parts.forEach((c, i) => { let u = null; c.forEach(p => { const k = nk(p); if (!pos.has(k)) pos.set(k, p); let o = own.get(k); if (!o) own.set(k, o = new Set()); o.add(i); if (u !== null) edge(u, k, km(pos.get(u), p), i); u = k }) });
  const K = 0.005, grid = new Map(), gk = p => Math.floor(p[0] / K) * 1e6 + Math.floor(p[1] / K);
  for (const [k, p] of pos) { const g = gk(p); let A = grid.get(g); if (!A) grid.set(g, A = []); A.push(k) }
  const near = (p, r, ok = () => true) => { const R = Math.ceil(r / (K * 108)), gx = Math.floor(p[0] / K), gy = Math.floor(p[1] / K); let bk = null, bd = r;
    for (let q = 0; q <= R && !(bk && (q - 1) * K * 107 > bd); q++) for (let dx = -q; dx <= q; dx++) for (let dy = -q; dy <= q; dy += Math.abs(dx) === q ? 1 : 2 * q || 1) for (const k of grid.get((gx + dx) * 1e6 + gy + dy) || []) { const d = km(p, pos.get(k)); if (d <= bd && ok(k)) { bd = d; bk = k } } return bk }; /* ขยายวงค้นทีละช่อง หยุดเมื่อวงถัดไปไกลกว่าที่พบแล้ว */
  if (bridge > 0) for (const [k, A] of [...adj]) { if (new Set(A.map(e => e[0])).size !== 1) continue; const mine = own.get(k);
    const o = near(pos.get(k), bridge, j => j !== k && ![...own.get(j)].some(i => mine.has(i))); if (o) edge(k, o, km(pos.get(k), pos.get(o)), -1) }
  return { pos, adj, nk, near };
}
/* ทางสั้นสุดบนกราฟ ThaiWater จากโหนดใกล้ p (≤ 0.5 กม.) ถึงโหนดแรกที่ห่าง q ≤ rq กม. ยาวไม่เกิน max กม.
   → [[พิกัด…] ทิศจาก p ไป q, [ลำดับเส้นเดิมที่ใช้…]] หรือ null */
function twPath(TG, p, q, max, rq = 0.4) {
  const s = TG.near(p, 0.5); if (!s) return null;
  const dist = new Map([[s, 0]]), prev = new Map(), pq = new PQ(); pq.push(0, s);
  while (pq.n) {
    const [d, k] = pq.pop(); if (d > dist.get(k) || d > max) continue;
    if (km(TG.pos.get(k), q) <= rq) {
      const g = [], used = new Set(); let z = k; while (z !== undefined) { g.unshift(TG.pos.get(z)); const e = prev.get(z); if (!e) break; if (e[1] >= 0) used.add(e[1]); z = e[0] }
      return g.length >= 2 ? [g, [...used]] : null;
    }
    for (const [v, L, i] of TG.adj.get(k) || []) { const nd = d + L; if (!(dist.get(v) <= nd)) { dist.set(v, nd); prev.set(v, [k, i]); pq.push(nd, v) } }
  }
  return null;
}
/* ไล่ทวนน้ำพร้อมกันจากโหนดราก (เส้นทางถึงทะเล) ออกไปทุกแขนง (13 ธ.ค. 69 ผู้ใช้เสนอ "ไล่จากปากแม่น้ำย้อนขึ้นมาทุกสาย")
   roots: Map โหนด → ข้อมูลราก · ok(k) = เดินผ่านได้ (ไม่เข้าแนวเขตป่า) · ยาวไม่เกิน max กม.
   cost(k, v, กม., ลำดับเส้น) = ค่าผ่านทางจาก k (ท้ายน้ำ) ขึ้นไป v (เหนือน้ำ)
   → {dist: ค่าผ่านทางรวม, len: กม. จริง, prev: โหนด → [โหนดถัดไปทางท้ายน้ำ, ลำดับเส้นเดิม], root: โหนด → ข้อมูลรากที่ไปถึง} */
function twTree(TG, roots, max, ok = () => true, cost = (k, v, L) => L) {
  const dist = new Map(), len = new Map(), prev = new Map(), root = new Map(), pq = new PQ();
  for (const [k, r] of roots) { dist.set(k, 0); len.set(k, 0); root.set(k, r); pq.push(0, k) }
  while (pq.n) {
    const [d, k] = pq.pop(); if (d > dist.get(k)) continue;
    for (const [v, L, i] of TG.adj.get(k) || []) { const nd = d + cost(k, v, L, i); if (nd > max || !ok(v) || dist.get(v) <= nd) continue; dist.set(v, nd); len.set(v, len.get(k) + L); prev.set(v, [k, i]); root.set(v, root.get(k)); pq.push(nd, v) }
  }
  return { dist, len, prev, root };
}
/* เส้นเชื่อมช่วงที่ข้อมูลขาด (ลำดับเส้น -2 = เส้นประ): ปลายเส้นที่ไม่ต่อใคร → โหนดใกล้สุดของกลุ่มเส้นอื่นอีก ≤ n กลุ่ม ภายใน gap กม. (ข้ามกลุ่มที่ยาวรวม < min กม.) · คืนจำนวนที่เพิ่ม
   z(โหนด) = ความสูง (ไม่บังคับ): เส้นสองฝั่งที่ปิดเป็นวงไม่มีปลาย → ใช้จุดต่ำสุดของกลุ่มเป็นปลายด้วย */
function twGaps(TG, gap, min = 1, n = 3, z) {
  const comp = new Map(), size = []; let c = 0;
  for (const k of TG.adj.keys()) { if (comp.has(k)) continue; const st = [k]; comp.set(k, c); let t = 0; while (st.length) { const u = st.pop(); for (const [v, L] of TG.adj.get(u)) { t += L / 2; if (!comp.has(v)) { comp.set(v, c); st.push(v) } } } size[c++] = t }
  const low = new Map(); if (z) for (const [k, g] of comp) { if (size[g] < min) continue; const h = z(k); if (!Number.isNaN(h) && (!low.has(g) || h < low.get(g)[0])) low.set(g, [h, k]) }
  const add = []; for (const [k, A] of TG.adj) { const ck = comp.get(k); if (size[ck] < min || (new Set(A.map(e => e[0])).size !== 1 && !(low.has(ck) && low.get(ck)[1] === k))) continue; const p = TG.pos.get(k), used = new Set([ck]); for (let j = 0; j < n; j++) { const o = TG.near(p, gap, z => comp.has(z) && !used.has(comp.get(z)) && size[comp.get(z)] >= min); if (!o) break; used.add(comp.get(o)); add.push([k, o, km(p, TG.pos.get(o))]) } }
  for (const [k, o, d] of add) { TG.adj.get(k).push([o, d, -2]); TG.adj.get(o).push([k, d, -2]) }
  return add.length;
}
/* จากโหนด s ตามลูกศรของ twTree ลงไปถึงราก → [[โหนด…] ทิศตามน้ำ, [ลำดับเส้นเดิมของแต่ละช่วง…]] */
function twDown(T, s) { const ks = [s], es = []; let k = s; while (T.prev.has(k)) { const [n, i] = T.prev.get(k); es.push(i); ks.push(n); k = n } return [ks, es] }
/* แบ่งเส้นเป็นช่วง ≤ step กม. (ไว้ตรวจว่าช่วงไหนมีเส้น ThaiWater ทับแล้ว) */
function densify(c, step) { const o = [c[0]]; for (let i = 1; i < c.length; i++) { const n = Math.ceil(km(c[i - 1], c[i]) / step); for (let k = 1; k <= n; k++) o.push([c[i - 1][0] + (c[i][0] - c[i - 1][0]) * k / n, c[i - 1][1] + (c[i][1] - c[i - 1][1]) * k / n]) } return o }
/* ช่วงต่อเนื่องที่ cov[i] เป็นเท็จ (ต่อปลายเข้าจุดที่ทับ pad จุดให้เส้นไม่ขาด) */
function runs(c, cov, pad = 1) { const out = []; let a = -1; for (let i = 0; i <= c.length; i++) { const u = i < c.length && !cov[i]; if (u && a < 0) a = i; if (!u && a >= 0) { const s = c.slice(Math.max(0, a - pad), Math.min(c.length, i + pad)); if (s.length >= 2) out.push(s); a = -1 } } return out }
/* นอกประเทศไทยแน่ ๆ (ไม่ต้องขอ ThaiWater): ตะวันออกของโขง / ใต้แนวพนมดงรักทางตะวันออกของสระแก้ว
   20 ธ.ค. 69: แนวพนมดงรักช่วงบ้านกรวดไม่ใช่เส้นตรง 14.3° (เดิมตีต้นน้ำลำชีฝั่งไทยเป็นต่างประเทศ) → ไล่ตามแนวเขตแดนคร่าวๆ BD */
const BD = [[102.93, 14.17], [103.03, 14.25], [103.23, 14.32], [103.4, 14.35]], bdY = x => { if (x >= 103.4) return 14.3; for (let i = 1; i < BD.length; i++) if (x < BD[i][0]) { const [a, b] = [BD[i - 1], BD[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) } };
const abroad = ([x, y]) => x > 105.65 || (x > 102.95 && y < bdY(x)) || (y < 13.3 && x > 102.6);

// ---------- ThaiWater ----------
async function twCell(b, cache) {
  const f = cache && path.join(cache, b.map(v => v.toFixed(3)).join('_') + '.json');
  if (f && fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8')).features;
  const span = b[2] - b[0], W = 101, buf = Math.ceil(W * 0.6);
  const u = `${TW}?service=WMS&version=1.1.1&request=GetFeatureInfo&layers=${LAYER}&query_layers=${LAYER}&info_format=application/json&srs=EPSG:4326&bbox=${b.join(',')}&width=${W}&height=${W}&x=50&y=50&feature_count=${CAP + 1}&buffer=${buf}`;
  let j, e0;
  for (let t = 0; t < 3; t++) {
    try { const r = await fetch(u, { signal: AbortSignal.timeout(60e3) }); if (!r.ok) throw new Error('HTTP ' + r.status); j = await r.json(); break } catch (e) { e0 = e; await new Promise(r => setTimeout(r, 3000 * (t + 1))) }
  }
  if (!j) throw new Error('ThaiWater ' + b.join(',') + ': ' + e0.message);
  let fs_ = j.features || [];
  if (fs_.length > CAP && span > 0.02) { const h = span / 2; fs_ = []; for (const [x, y] of [[0, 0], [h, 0], [0, h], [h, h]]) fs_.push(...await twCell([b[0] + x, b[1] + y, b[0] + x + h, b[1] + y + h], cache)) }
  if (f) fs.writeFileSync(f, JSON.stringify({ features: fs_ }));
  return fs_;
}
/* ความสูง GEM-15 (data/dem15 ซูม 12 ≈ 37 ม.) เติมแอ่งแล้ว → ฟังก์ชัน [lon,lat] → ค่าต่ำสุดใน 3×3 ช่อง (เส้นลำน้ำคลาดจากร่องน้ำในโมเดล ~30 ม.) หรือ NaN นอกพื้นที่ */
function demFill() {
  const { readPNG } = require('./lib/png'), { flow, lon2x, lat2y } = require('./build_streams'), Z = 12, DIR = path.join(ROOT, 'data', 'dem15', String(Z)), T = [];
  for (const x of fs.readdirSync(DIR)) for (const f of fs.readdirSync(path.join(DIR, x))) T.push([+x, parseInt(f)]);
  const tx0 = Math.min(...T.map(t => t[0])), ty0 = Math.min(...T.map(t => t[1])), W = (Math.max(...T.map(t => t[0])) - tx0 + 1) * 256, H = (Math.max(...T.map(t => t[1])) - ty0 + 1) * 256, z = new Float32Array(W * H).fill(NaN);
  for (const [tx, ty] of T) { const { w, rgba } = readPNG(fs.readFileSync(path.join(DIR, String(tx), ty + '.png'))), ox = (tx - tx0) * 256, oy = (ty - ty0) * 256; for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = (y * w + x) * 4; z[(oy + y) * W + ox + x] = rgba[k] * 256 + rgba[k + 1] + rgba[k + 2] / 256 - 32768 } }
  const f = flow(z, W, H).filled;
  return p => { const x = Math.floor(lon2x(p[0], Z)) - tx0 * 256, y = Math.floor(lat2y(p[1], Z)) - ty0 * 256; if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return NaN; let m = Infinity; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const v = f[(y + j) * W + x + i]; if (v < m) m = v } return m === Infinity ? NaN : m };
}
function seaOf([x, y]) { /* ปากน้ำอยู่ทะเลไหน (คร่าวๆ ตามพิกัด) */
  if (y < 13.6 && x < 101.5) return 'อ่าวไทย';
  if (x > 104.5 && y < 11.2) return 'ทะเลจีนใต้';
  return '';
}

/* ลำน้ำที่ต้นน้ำชิดแนวเขต: จุด via = ก่อนบรรจบสายหลัก · e = ระยะหัวลำห้วยถึงแนวเขตสูงสุด (กม.) */
const NEARBY = [{ n: 'ห้วยพรมโหด (ปางสีดา)', via: [102.421, 13.757], e: 3 }, { n: 'คลองเพรียว (เขาใหญ่)', via: [100.954, 14.529], e: 5 }];
/* แก้ชุด 25 ลุ่มน้ำแถวสระบุรี (ตรวจกับ Sentinel-2 15 ม.ค. 69): คลองเพรียวขาดช่วงที่ผ่านอ่างเก็บน้ำในเมือง · เส้นไม่มีชื่อ = ห้วยกุดนกเปล้า (ชื่อจาก OSM way 817146126) ไม่งั้นน้ำถูกไล่ไปตามคลองส่งน้ำห้วยนาดี */
function patchSH(SH) {
  const e = (p, q) => km(p, q) < 0.05, k = SH.filter(f => !f.n && e(f.c[0], [100.9581, 14.5288]) && e(f.c[f.c.length - 1], [101.0000, 14.4978]));
  if (k.length !== 1) console.warn('patchSH: ไม่พบเส้นห้วยกุดนกเปล้า', k.length); for (const f of k) f.n = 'ห้วยกุดนกเปล้า';
  return [...SH, { n: 'คลองเพรียว', s: 'c', c: [[100.9411, 14.5340], [100.9385, 14.5338], [100.9352, 14.5325], [100.9330, 14.5302], [100.9323, 14.5287]] }];
}

module.exports = { NEARBY, patchSH, NM, km, lenKm, inRing, inside, dp, graph, next, trace, follow, toOutlet, seaOf, segIndex, twGraph, twPath, twTree, twDown, twGaps, densify, runs, abroad };

if (require.main === module) (async () => {
  const geo = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'geo.json'), 'utf8'));
  let wa = []; try { wa = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'watch.json'), 'utf8')).areas || [] } catch (e) { }
  const polys = [];
  for (const f of geo.cons.features) { const g = f.geometry; polys.push(...(g.type === 'Polygon' ? [g.coordinates] : g.coordinates)) }
  for (const a of wa) polys.push(...a.c);
  const isIn = inside(polys);
  let bb = [1e9, 1e9, -1e9, -1e9]; for (const p of polys) for (const [x, y] of p[0]) bb = [Math.min(bb[0], x), Math.min(bb[1], y), Math.max(bb[2], x), Math.max(bb[3], y)];
  // 1) ThaiWater ทีละช่อง 0.1° ที่แตะแนวเขต
  const cache = arg('cache'); if (cache) fs.mkdirSync(cache, { recursive: true });
  const S = 0.1, cells = [];
  for (let x = Math.floor(bb[0] / S) * S; x < bb[2]; x += S) for (let y = Math.floor(bb[1] / S) * S; y < bb[3]; y += S) {
    const c = [x, y, x + S, y + S].map(v => Math.round(v * 1000) / 1000); let hit = false;
    for (let i = 0; i <= 6 && !hit; i++) for (let k = 0; k <= 6 && !hit; k++) hit = isIn([c[0] + S * i / 6, c[1] + S * k / 6]);
    for (const p of polys) { if (hit) break; for (const [px, py] of p[0]) if (px >= c[0] && px <= c[2] && py >= c[1] && py <= c[3]) { hit = true; break } }
    if (hit) cells.push(c);
  }
  console.log('ThaiWater', cells.length, 'ช่อง');
  const byId = new Map(); let n = 0;
  for (const c of cells) {
    for (const f of await twCell(c, cache)) byId.set(f.properties.gid, f);
    if (++n % 20 === 0) console.log(' ', n, '/', cells.length, 'เส้นสะสม', byId.size);
    if (!cache || !fs.existsSync(path.join(cache, c.map(v => v.toFixed(3)).join('_') + '.json'))) await new Promise(r => setTimeout(r, 250));
  }
  const r4 = v => Math.round(v * 1e4) / 1e4;
  const tw = [], exits = []; let nT = 0;
  for (const f of byId.values()) {
    const g = f.geometry; if (!g) continue;
    for (const ln of g.type === 'LineString' ? [g.coordinates] : g.coordinates) {
      const fl = ln.map(p => isIn(p)); if (!fl.some(Boolean)) continue;
      nT++;
      if (fl.some(v => !v)) for (let i = 0; i < ln.length; i++) if (!fl[i] && ((i > 0 && fl[i - 1]) || (i + 1 < ln.length && fl[i + 1]))) exits.push(ln[i]);
    }
  }
  console.log('เส้น ThaiWater ในแนวเขต', nT, '· จุดข้ามแนวเขต', exits.length);
  // 2) กราฟ OSM + จุดเริ่ม
  /* ช่วงที่ OSM ขาดฝั่งกัมพูชา ลากจากภาพ Sentinel-2 (build_twriv_trace.js) ต้องมาก่อน: way id ซ้ำใช้ตัวแรก */
  const els = JSON.parse(fs.readFileSync(path.join(__dirname, 'twriv_trace.json'), 'utf8')).elements.slice(); for (const f of String(arg('osm', '')).split(',').filter(Boolean)) els.push(...JSON.parse(fs.readFileSync(f, 'utf8')).elements);
  const G = graph(els); console.log('OSM way', G.W.length);
  const grid = new Map(), K = 0.02, key = (x, y) => Math.floor(x / K) + ',' + Math.floor(y / K);
  G.W.forEach((w, wi) => w.g.forEach((p, i) => { const k = key(p[0], p[1]); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push([wi, i]) }));
  /* โหนดใกล้สุด (≤ r กม.) ที่ไม่ใช่โหนดสุดท้ายของ way · ok(wi) กรองเพิ่ม */
  const snap = (p, r = SNAP, ok = () => true) => { let bd = r, bw = null; const gx = Math.floor(p[0] / K), gy = Math.floor(p[1] / K); const R = Math.ceil(r / (K * 108)); for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) for (const [wi, i] of grid.get((gx + dx) + ',' + (gy + dy)) || []) { const d = km(p, G.W[wi].g[i]); if (d < bd && i < G.W[wi].g.length - 1 && ok(wi, i)) { bd = d; bw = [wi, i] } } return bw };
  /* จุดเริ่ม: way ที่ไหลจากในเขตออกนอกเขต + แม่น้ำ (river) ทุกสายรอบกลุ่มป่า ±0.6° เป็น "ปลายทางที่เป็นไปได้" ให้ขั้น 6b เลือก แล้วตัดสายที่ไม่มีน้ำจากป่าทิ้งตอนท้าย (pos2)
     20 ธ.ค. 69: เดิมผูกจุดออกกับ way ใกล้สุด ≤ 8 กม. (รวมคลองชลประทาน) ทำให้ไม่มีลำชี/สตึงสวายเจกเป็นปลายทาง น้ำถูกไล่ย้อนไปลำปะเทียและคลองแทน */
  const seeds = []; let nR = 0;
  G.W.forEach((w, wi) => { for (let i = 1; i < w.g.length; i++) if (isIn(w.g[i - 1]) && !isIn(w.g[i]) && i < w.g.length - 1) { seeds.push([wi, i]); break } });
  const seedOut = seeds.slice();
  G.W.forEach((w, wi) => { const p = w.g[0]; if (w.t === 'river' && !isIn(p) && p[0] > bb[0] - 0.6 && p[0] < bb[2] + 0.6 && p[1] > bb[1] - 0.6 && p[1] < bb[3] + 0.6) { seeds.push([wi, 0]); nR++ } });
  console.log('จุดเริ่ม', seeds.length, '· แม่น้ำรอบป่า', nR);
  /* ข้ามช่องว่างข้อมูล (อ่าง/เขื่อน/เส้นไม่ต่อ): ปลายที่ยังไม่ถึงทะเล → โหนดของ way ที่ยังไม่เคยผ่าน ใกล้สุด ขยายรัศมี 1→16 กม.
     way ปลายทางต้องไหลห่างจากจุดเดิม (ไม่กระโดดไปลำน้ำที่ไหลเข้าหา) และปลายไม่อยู่ในแนวเขต · ลงทะเลสาบ (LAKES) → ต่อที่ทางน้ำไหลออกของทะเลสาบ */
  const jump = (wi, best) => {
    const w = G.W[wi], e = w.g[w.g.length - 1]; if (seaOf(e)) return null;
    for (const L of LAKES) if (e[0] >= L.bb[0] && e[0] <= L.bb[2] && e[1] >= L.bb[1] && e[1] <= L.bb[3]) { const s = snap(L.out, 5, j => !best.has(j)); if (s) return s }
    for (const r of JUMP) { const s = snap(e, r, (j, i) => { const g = G.W[j].g, z = g[g.length - 1]; return !best.has(j) && !isIn(z) && km(e, z) > km(e, g[i]) + 0.5 }); if (s) return s }
    return null;
  };
  const { best, ends, jmp } = trace(G, seeds, jump);
  const { E, O, segLen } = toOutlet(G, best, ends, jmp);
  // ปากน้ำ: way ปลายทางที่มีสายไหลไปถึง
  const oc = new Map(); for (const s of seeds) { const o = O.get(s[0]); if (o !== undefined) oc.set(o, (oc.get(o) || 0) + 1) }
  const all = [...oc.entries()].sort((a, b) => b[1] - a[1]).map(([wi, s]) => { const w = G.W[wi], c = w.g[w.g.length - 1]; return { wi, n: OUTN[w.n] || w.n, sea: seaOf(c), c: [r4(c[0]), r4(c[1])], s } });
  for (const o of all) console.log('ปลายทาง', o.n || '(ไม่มีชื่อ)', o.sea || '— ไม่ถึงทะเล (ไม่แสดง)', o.c.join(','), o.s, 'สาย');
  const outs = all.filter(o => o.sea); /* สายที่ไปไม่ถึงทะเล (ไหลเข้าแนวเขต/ข้อมูลขาด) ไม่แสดง */
  const oi = new Map(outs.map((o, i) => [o.wi, i]));
  // 3) เส้นทาง OSM ที่ไปถึงทะเล (ยังไม่ตัด) + ระยะถึงปากน้ำของทุกจุดยอด
  let of = [];
  for (const [wi, p] of best) { const w = G.W[wi]; if (!oi.has(O.get(wi))) continue; const g = w.g.slice(p); if (g.length < 2) continue; of.push({ wi, p, n: w.n, o: oi.get(O.get(wi)), r: RANK[w.t], d0: segLen(wi, p) + E.get(wi), g }) }
  for (const f of of) { let t = f.d0; f.dv = f.g.map((q, i) => (i && (t -= km(f.g[i - 1], q)), Math.max(0, t))) }
  let nearO = segIndex(of.map(f => f.g)); const dAt = h => { const f = of[h.l]; return f.dv[h.s] + (f.dv[h.s + 1] - f.dv[h.s]) * h.t };
  const gaps = [...[...jmp].filter(([wi]) => oi.has(O.get(wi))).map(([wi, [j, p]]) => [G.W[wi].g[G.W[wi].g.length - 1], G.W[j].g[p], oi.get(O.get(wi)), wi])];
  // 4) ขอเส้น ThaiWater ตามแนวเส้นทาง (ช่อง 0.1° ที่เส้นผ่าน เฉพาะในประเทศไทย)
  const have = new Set(cells.map(c => c.slice(0, 2).join())), more = new Map();
  const cellOf = q => { const c = [Math.floor(q[0] / S) * S, Math.floor(q[1] / S) * S].map(v => Math.round(v * 1000) / 1000); return c };
  for (const ln of [...of.map(f => f.g), ...gaps.map(([a, b]) => [a, b])]) for (const q of densify(ln, 3)) { if (abroad(q)) continue; const c = cellOf(q), k = c.join(); if (!have.has(k) && !more.has(k)) more.set(k, [c[0], c[1], Math.round((c[0] + S) * 1000) / 1000, Math.round((c[1] + S) * 1000) / 1000]) }
  console.log('ThaiWater ตามเส้นทาง', more.size, 'ช่อง');
  n = 0;
  for (const c of more.values()) {
    const cached = cache && fs.existsSync(path.join(cache, c.map(v => v.toFixed(3)).join('_') + '.json'));
    for (const f of await twCell(c, cache)) byId.set(f.properties.gid, f);
    if (++n % 50 === 0) console.log(' ', n, '/', more.size, 'เส้นสะสม', byId.size);
    if (!cached) await new Promise(r => setTimeout(r, 250));
  }
  const P = [], PP = []; /* ทุกเส้น ThaiWater: พิกัด + {n, c, inT} */
  for (const f of byId.values()) { const g = f.geometry; if (!g) continue; for (const ln of g.type === 'LineString' ? [g.coordinates] : g.coordinates) if (ln.length >= 2) { P.push(ln); PP.push({ n: f.properties.str_namt || '', c: +f.properties.str_class || 0, inT: ln.some(q => isIn(q)) }) } }
  /* 4b) เส้นลำน้ำ 25 ลุ่มน้ำ (--shp จาก import_river25.js) = เส้นในแนวเขต + ลำน้ำสาขาที่ไหลออก (19 ธ.ค. 69 ผู้ใช้สั่ง "ใช้แทนเลย" — ข้อมูลชุดเดียวกับ ThaiWater (ห่างกัน ~3 ม.) แต่ละเอียดกว่า ~4 เท่า)
     c: 1 = ThaiWater ระดับ 1 · 2 = มีใน ThaiWater · 3 = ลำห้วยที่มีเฉพาะชุดนี้ */
  const SH = patchSH(JSON.parse(fs.readFileSync(arg('shp'), 'utf8'))), nearP = segIndex(P), mid = c => c[c.length >> 1];
  const cls = c => { let one = 0, two = 0; const D = densify(c, 0.1); for (const q of D) { const h = nearP(q, 0.03); if (h) { two++; if (PP[h.l].c === 1) one++ } } return one > D.length / 2 ? 1 : two > D.length / 2 ? 2 : 3 };
  const SP = SH.map(f => ({ n: f.n, c: 0, ...(f.s ? { s: f.s } : {}) }));
  { const K = 2e-4, seen = new Set(), cand = []; SH.forEach((f, i) => { if (f.c.some(q => isIn(q))) cand.push([lenKm(f.c), i]) }); cand.sort((a, b) => b[0] - a[0]); let dup = 0;
    for (const [L, i] of cand) { const c = SH[i].c, D = densify(c, 0.015).map(q => Math.round(q[0] / K) + ',' + Math.round(q[1] / K)); if (D.length > 4 && D.filter(k => seen.has(k)).length > 0.75 * D.length) { dup += L; continue } D.forEach(k => seen.add(k));
      tw.push({ type: 'Feature', properties: { k: 't', n: SH[i].n, c: SP[i].c = cls(c) }, geometry: { type: 'LineString', coordinates: dp(c, 0.00012).map(q => [r4(q[0]), r4(q[1])]) } }) }
    console.log('ลำน้ำ 25 ลุ่มน้ำ', SH.length, 'เส้นในกรอบ · ในแนวเขต', tw.length, 'เส้น · ตัดเส้นซ้อน', dup.toFixed(0), 'กม.') }
  /* ทางน้ำ OSM รอบกลุ่มป่า (เส้นเดียวกับที่แผนที่ธรรมชาติแสดง) เติมช่วงที่ชุด 25 ลุ่มน้ำไม่มี (20 ธ.ค. 69 ผู้ใช้สั่ง) — ลำดับเส้น ≥ NS */
  const NS = SH.length, nearSH = segIndex(SH.map(f => f.c)), OW = G.W.filter(w => w.t !== 'ditch' && w.t !== 'drain' && w.g.some(q => q[0] > bb[0] - 0.6 && q[0] < bb[2] + 0.6 && q[1] > bb[1] - 0.6 && q[1] < bb[3] + 0.6 && !abroad(q)))
    .flatMap(w => { const D = densify(w.g, 0.04); return runs(D, D.map(q => !!nearSH(q, 0.12))).filter(g => lenKm(g) > 0.15).map(g => ({ ...w, g })) }); /* ตัดช่วงที่ขนานกับเส้นชุด 25 ลุ่มน้ำ ≤ 120 ม. ไม่ให้วาดซ้อน */
  for (const w of OW) SP.push({ n: /[ก-๙]/.test(w.n) ? w.n : '', c: w.t === 'river' ? 2 : 3, s: 'o' });
  const TG = twGraph(P), SG = twGraph([...SH.map(f => f.c), ...OW.map(w => w.g)]), useT = new Map(); /* ลำดับเส้น → {o, r} */
  const fl = [], tf = [];
  // 5) ช่วงที่เคยต่อเป็นเส้นตรง (ข้ามช่องว่าง/ผูกจุดออก) → ลองเดินบนเส้น ThaiWater ก่อน
  let gOk = 0; const cut = new Set();
  for (const [a, b, o, wi] of gaps) {
    const M = 3 * km(a, b) + 2, r = abroad(a) && abroad(b) ? null : twPath(TG, a, b, M) || twPath(SG, a, b, M);
    const own = r && twPath(TG, a, b, M);
    if (r) { gOk++; const h = nearO(b, 0.5), d = h ? dAt(h) : 0; let t = d + lenKm(r[0]); const g = r[0];
      tf.push({ type: 'Feature', properties: { k: 'f', n: '', o, d: Math.round(t), r: 1, wi }, geometry: { type: 'LineString', coordinates: g } }); if (own) for (const i of r[1]) useT.set(i, { o, r: 1 }) }
    else if (!abroad(a) && SG.near(a, 3)) cut.add(wi);
    else fl.push({ type: 'Feature', properties: { k: 'j', o, wi }, geometry: { type: 'LineString', coordinates: [a, b].map(q => [r4(q[0]), r4(q[1])]) } });
  }
  /* สาย OSM ที่ต้องกระโดดข้ามช่องว่างในกรอบที่มีเส้น 25 ลุ่มน้ำ: ตัดทั้งสายเหนือช่องว่าง (ทุกทางต่อถูกตัด) ให้ขั้น 6b ไล่ด้วยเส้นจริงแทนเส้นประยาว */
  for (let ch = true; ch;) { ch = false; for (const wi of best.keys()) { if (cut.has(wi) || jmp.has(wi)) { const J = jmp.get(wi); if (J && !cut.has(wi) && cut.has(J[0])) { cut.add(wi); ch = true } continue } const nx = next(G, wi).filter(([j]) => best.has(j)); if (nx.length && nx.every(([j]) => cut.has(j))) { cut.add(wi); ch = true } } }
  of = of.filter(f => !cut.has(f.wi)); nearO = segIndex(of.map(f => f.g)); console.log('ตัดสาย OSM ที่ข้ามช่องว่าง', cut.size, 'way');
  // 6) เส้น ThaiWater ที่ทับแนวเส้นทาง OSM (จุดยอด ≥ 60% อยู่ห่าง ≤ 300 ม.) = ใช้แทน · หันทิศตามระยะถึงปากน้ำ
  let mOk = 0, mRg = 0; const rough = c => lenKm(c) / (c.length - 1) > 0.25; /* เส้น ThaiWater หยาบ (จุดยอดห่างเฉลี่ย > 250 ม. เช่น แควหนุมาน) → ใช้เส้น 25 ลุ่มน้ำ/OSM ที่ละเอียดกว่า (20 ธ.ค. 69) */
  P.forEach((c, i) => { if (PP[i].inT || useT.has(i)) return; const D = densify(c, 0.2), H = D.map(q => nearO(q, 0.3)), k = H.filter(Boolean).length; if (k < 0.6 * D.length) return; if (rough(c)) { mRg += lenKm(c); return }
    const h0 = H.find(Boolean), h1 = [...H].reverse().find(Boolean), f = of[h0.l]; mOk++; useT.set(i, { o: f.o, r: f.r });
    const d0 = dAt(h0), d1 = dAt(h1), g = d0 < d1 ? c.slice().reverse() : c;
    tf.push({ type: 'Feature', properties: { k: 'f', n: PP[i].n, o: f.o, d: Math.round(Math.max(d0, d1)), r: f.r }, geometry: { type: 'LineString', coordinates: g } }) });
  // 6a) เส้น OSM ช่วงที่ ThaiWater ไม่มี แต่ชุด 25 ลุ่มน้ำมีเส้นทับ (จุดยอด ≥ 80% ห่าง ≤ 100 ม.) → ใช้ชุด 25 ลุ่มน้ำ
  { const nT0 = segIndex(tf.map(f => f.geometry.coordinates)); let a6 = 0;
    SH.forEach((f, i) => { if (!nearO(mid(f.c), 0.1) || nT0(mid(f.c), 0.03)) return; const D = densify(f.c, 0.1), H = D.map(q => nearO(q, 0.1)), k = H.filter(Boolean).length; if (k < 0.8 * D.length || D.filter(q => isIn(q)).length > D.length / 2) return;
      const h0 = H.find(Boolean), h1 = [...H].reverse().find(Boolean), d0 = dAt(h0), d1 = dAt(h1); a6++;
      tf.push({ type: 'Feature', properties: { k: 'f', n: f.n, o: of[h0.l].o, d: Math.round(Math.max(d0, d1)), r: of[h0.l].r }, geometry: { type: 'LineString', coordinates: d0 < d1 ? f.c.slice().reverse() : f.c } }) });
    console.log('เส้นหลักเติมจากชุด 25 ลุ่มน้ำ', a6, 'เส้น') }
  // 6b) ลำน้ำทุกสายที่ออกจากกลุ่มป่า: ไล่ทวนน้ำบนเส้น 25 ลุ่มน้ำ จากเส้นทางถึงทะเลที่วาดแล้ว ขึ้นไปทุกแขนงจนถึงป่า
  //     ไฟล์ไม่มีทิศน้ำ → ค่าผ่านทางเพิ่มเมื่อต้องไหลขึ้นที่สูง (ความสูง GEM-15 ที่เติมแอ่งแล้ว) · เส้นขาด = twGaps (เส้นประ) ใช้เมื่อไม่มีทางอื่น
  const zAt = demFill(), GAP = +arg('gap', 5), GC = +arg('gapcost', 30), GU = +arg('gapup', 1), UPC = +arg('up', 0.5), nz = new Map(), zN = k => { let z = nz.get(k); if (z === undefined) nz.set(k, z = zAt(SG.pos.get(k))); return z };
  console.log('เส้นเชื่อมช่วงขาดที่ลองได้', twGaps(SG, GAP, 0.5, 3, zN));
  const up = (k, v) => { const a = zN(k), b = zN(v); return Number.isNaN(a) || Number.isNaN(b) ? 0 : Math.max(0, a - b - 0.5) }; /* k ท้ายน้ำ v เหนือน้ำ: เหนือน้ำต่ำกว่า = ไหลขึ้น */
  /* ลำน้ำธรรมชาติมาก่อนคลองส่งน้ำ (20 ธ.ค. 69: เดิมลัดตามคลองชลประทานแทนลำนางรอง/คลองปูน): มีใน ThaiWater หรือ OSM river/stream = 1 · มีเฉพาะชุด 25 ลุ่มน้ำและไม่มีชื่อ = 3 · คลองส่งน้ำ/คลองขุด = 5 */
  const CN = /ส่?งน้ำ|ชลประทาน|ระบายน้ำ|คลองซอย/, wt = i => { const q = SP[i]; if (!q) return 1; if (q.w) return q.w; if (i >= NS) return q.w = OW[i - NS].t === 'canal' ? 5 : 1.2; if (!q.c) q.c = cls(SH[i].c); return q.w = CN.test(q.n) ? 5 : q.c < 3 ? 1 : q.n ? 1.2 : 3 };
  const cost = (k, v, L, i) => { if (i !== -2) return L * wt(i) + UPC * up(k, v); const p = SG.pos.get(k), q = SG.pos.get(v); let hi = zN(k); for (let t = 1; t < 10; t++) { const z = zAt([p[0] + (q[0] - p[0]) * t / 10, p[1] + (q[1] - p[1]) * t / 10]); if (z > hi) hi = z } const b = zN(v); return 3 + GC * L + (Number.isNaN(hi) || Number.isNaN(b) ? 0 : GU * Math.max(0, hi - b - 2)) };
  const inK = new Map(), okK = k => { let v = inK.get(k); if (v === undefined) inK.set(k, v = !isIn(SG.pos.get(k))); return v };
  /* สันปันน้ำหลัก (data/basin/basin.json สทนช.): บางปะกง / มูล / ป่าสัก / โตนเลสาบ · เส้นที่ข้ามลุ่มน้ำหลักมีค่าผ่านทาง +250 (ไม่ห้ามขาด เพราะแนวกฎหมายคลาดจากสันเขาจริงได้) */
  const BJ = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'basin', 'basin.json'), 'utf8')).features.filter(f => f.properties.l === 'm' && !f.properties.t), BW = { x: bb[0] - 0.6, y: bb[1] - 0.6, g: 0.001, W: Math.ceil((bb[2] - bb[0] + 1.2) / 0.001), H: Math.ceil((bb[3] - bb[1] + 1.2) / 0.001) };
  const BR = require('./build_basin').ras(BJ.map(f => f.geometry.coordinates.flat()), BW), bsAt = p => { const x = Math.floor((p[0] - BW.x) / BW.g), y = Math.floor((p[1] - BW.y) / BW.g); return x < 0 || y < 0 || x >= BW.W || y >= BW.H ? -1 : BR[y * BW.W + x] };
  const nb = new Map(), bsN = k => { let b = nb.get(k); if (b === undefined) nb.set(k, b = bsAt(SG.pos.get(k))); return b }, cross = (k, v) => { const a = bsN(k), b = bsN(v); return a >= 0 && b >= 0 && a !== b ? 250 : 0 };
  const nearF = segIndex(tf.map(f => f.geometry.coordinates)), roots = new Map();
  for (const [k, p] of SG.pos) { if (abroad(p)) continue; const h = nearO(p, 0.35); if (!h || !okK(k) || !(nearF(p, 0.04) || (h.d < 0.3 && !nearF(p, 0.3)))) continue; roots.set(k, { o: of[h.l].o, d: dAt(h) }) }
  const T = twTree(SG, roots, 900, () => true, (k, v, L, i) => cost(k, v, L, i) + cross(k, v)), seen = new Set(), rootUsed = new Set(), hasUp = new Set([...T.prev.values()].map(e => e[0])), cnt = new Map(); let bOk = 0, bJ = 0, bKm = 0, xt = 0;
  /* วาดจากโหนด s ตามน้ำถึงราก เฉพาะช่วงนอกป่า · ช่วงที่สายอื่นวาดแล้วหยุด (โครงต้นไม้ ไม่ซ้อน) */
  const draw = s => {
    const [ks, es] = twDown(T, s), R = T.root.get(s); let run = null;
    const flush = () => { if (run && run.g.length >= 2) { bKm += lenKm(run.g); const q = SP[run.i] || { n: '', c: 3 }; tf.push({ type: 'Feature', properties: { k: 'f', n: q.n, o: R.o, d: Math.round(run.d), r: (q.c || (q.c = cls(SH[run.i].c))) === 1 ? 0 : 2, ...(q.s ? { s: q.s } : { b: 1 }), ...(xt ? { x: 1 } : {}) }, geometry: { type: 'LineString', coordinates: run.g } }) } run = null };
    for (let j = 0; j < es.length; j++) {
      const a = ks[j], b = ks[j + 1], e = a < b ? a + '|' + b : b + '|' + a, i = es[j] >= 0 ? es[j] : (run ? run.i : -1);
      if (seen.has(e)) break; seen.add(e);
      if (!okK(a) && !okK(b)) { flush(); continue }
      if (es[j] === -2) { flush(); bJ++; fl.push({ type: 'Feature', properties: { k: 'j', o: R.o }, geometry: { type: 'LineString', coordinates: [a, b].map(k => SG.pos.get(k).map(r4)) } }); continue }
      if (run && i !== run.i && SP[i] && SP[run.i] && (SP[i].n !== SP[run.i].n || SP[i].s !== SP[run.i].s)) flush();
      if (!run) run = { i, d: R.d + T.len.get(a), g: [SG.pos.get(a)] };
      run.g.push(SG.pos.get(b)); }
    flush(); rootUsed.add(ks[ks.length - 1]); cnt.set(R.o, (cnt.get(R.o) || 0) + 1); bOk++;
  };
  /* จุดออกจากป่า = ช่วงที่ต้นทางอยู่ในป่า ปลายทางท้ายน้ำอยู่นอกป่า + หัวลำห้วยตีนเขา (ไม่มีแขนงเหนือขึ้นไป) ห่างแนวเขต ≤ EDGE กม. */
  const EDGE = +arg('edge', 1), nearB = segIndex(polys.map(p => p[0])); let exE = 0;
  for (const [k, [d]] of T.prev) if (!okK(k) && okK(d)) draw(k);
  for (const k of T.prev.keys()) if (okK(k) && !hasUp.has(k) && nearB(SG.pos.get(k), EDGE)) { exE++; draw(k) }
  /* สายที่ผู้ใช้ขอเพิ่ม (20 ธ.ค. 69): ต้นน้ำเริ่มจากตีนเขาชิดแนวเขต แต่หัวเส้นในข้อมูลห่างเกิน EDGE · วาดหัวลำห้วยที่ห่างแนวเขต ≤ e กม. และไหลผ่านจุด via · x:1 = ไม่ได้รับน้ำจากในแนวเขตโดยตรง (วัดจาก DEM 30 ม.) */
  for (const z of NEARBY) { let m = 0; xt = 1; for (const k of [...T.prev.keys()]) { const p = SG.pos.get(k); if (!okK(k) || hasUp.has(k) || km(p, z.via) > 45 || !nearB(p, z.e) || !twDown(T, k)[0].some(q => km(SG.pos.get(q), z.via) < 0.6)) continue; m++; draw(k) } xt = 0; console.log('ออกจากป่า (ผู้ใช้ขอ)', z.n, m, 'หัว') }
  let kmIn = 0, kmOk = 0; for (const [k, A] of SG.adj) if (!okK(k)) for (const [v, L, i] of A) if (i !== -2 && !okK(v)) { kmIn += L / 2; if (T.dist.has(k)) kmOk += L / 2 }
  const chk = {}; for (const [k, r] of T.root) { const b = bsN(k); if (b < 0 || !T.prev.has(k)) continue; const q = BJ[b].properties.n + ' → ' + outs[r.o].n; chk[q] = (chk[q] || 0) + km(SG.pos.get(k), SG.pos.get(T.prev.get(k)[0])) } console.log('ปลายทางตามลุ่มน้ำหลัก (กม.)', Object.entries(chk).map(([k, v]) => k + ' ' + v.toFixed(0)).join(' · '));
  for (const o of outs) o.s = 0; for (const [o, c] of cnt) outs[o].s = c;
  console.log('ลำน้ำออกจากป่า: ไล่ถึงเส้นทางหลัก', bOk, 'จุด (หัวลำห้วยตีนเขา', exE, ') · เส้นประ', bJ, '· เพิ่ม', Math.round(bKm), 'กม. · ลำน้ำในป่าที่ต่อถึงทะเล', Math.round(kmOk), '/', Math.round(kmIn), 'กม.', JSON.stringify([...cnt]));
  // 6c) ตัดแม่น้ำที่ไม่มีน้ำจากกลุ่มป่าไหลผ่าน: ไล่ตามน้ำใหม่เฉพาะจากจุดที่ลำน้ำสาขาไหลลงจริง → pos2 = way → ตำแหน่งแรกที่มีน้ำจากป่า
  const seeds2 = seedOut.filter(([wi]) => !cut.has(wi)); for (const k of rootUsed) { const h = nearO(SG.pos.get(k), 0.35); if (h) seeds2.push([of[h.l].wi, of[h.l].p + h.s]) }
  /* ทางแยกปลายน้ำ (คลองเชื่อมรอบกรุงเทพฯ) ไปทางเดียว: ชื่อเดิม > แม่น้ำ > ใกล้ปากน้ำสุด — ไม่แตกไปทุกคลอง */
  const { best: pos2, last } = follow(G, seeds2, jmp, wi => oi.has(O.get(wi)) ? E.get(wi) : Infinity), wet = q => { const h = nearO(q, 0.35); return !!h && pos2.has(of[h.l].wi) && of[h.l].p + h.s + 1 >= pos2.get(of[h.l].wi) };
  { const keep = f => f.properties.wi === undefined || pos2.has(f.properties.wi), f2 = []; let dr = 0;
    for (const f of tf) { if (f.properties.b || f.properties.s) { f2.push(f); continue } if (f.properties.wi !== undefined) { if (keep(f)) f2.push(f); delete f.properties.wi; continue }
      const g = f.geometry.coordinates, R = runs(g, g.map(q => !wet(q)), 1); dr += lenKm(g) - R.reduce((t, c) => t + lenKm(c), 0); for (const c of R) f2.push({ ...f, properties: { ...f.properties }, geometry: { type: 'LineString', coordinates: c } }) }
    const k2 = fl.filter(keep); for (const f of k2) delete f.properties.wi; fl.length = 0; fl.push(...k2); tf.length = 0; tf.push(...f2);
    of = of.filter(f => pos2.has(f.wi)).map(f => { const c = Math.max(0, pos2.get(f.wi) - f.p); return { ...f, o: oi.get(last(f.wi)) ?? f.o, g: f.g.slice(c), dv: f.dv.slice(c), d0: f.dv[c] } }).filter(f => f.g.length > 1); nearO = segIndex(of.map(f => f.g));
    for (const f of tf) if (!f.properties.b && !f.properties.s) { const h = nearO(mid(f.geometry.coordinates), 0.35); if (h) f.properties.o = of[h.l].o } /* ปลายทางตามสายที่เหลือจริง (เดิมอาจจับคลองข้างเคียงที่ถูกตัดไปแล้ว) */
    console.log('ตัดแม่น้ำที่ไม่รับน้ำจากป่า', Math.round(dr), 'กม.') }
  // ชื่อ/ชั้นของเส้นที่ได้จากการเดิน (5) ใช้ของ ThaiWater
  // 7) เส้น OSM เหลือเฉพาะช่วงที่ไม่มีเส้น ThaiWater ทับ (นอกประเทศ หรือ ThaiWater ไม่มี)
  const nearU = segIndex(tf.filter(f => !f.properties.b).map(f => f.geometry.coordinates)); /* ลำน้ำสาขา (b) ไม่นับเป็นเส้นทับ ไม่งั้นสายหลักขาดตรงปากลำห้วย */
  console.log('ไม่ใช้เส้น ThaiWater หยาบ', Math.round(mRg), 'กม.');
  let oKm = 0;
  for (const f of of) { const D = densify(f.g, 0.2), cov = D.map(q => !abroad(q) && !!nearU(q, 0.3));
    for (const r of runs(D, cov, 3)) { const g = dp(r, 0.0002).map(q => [r4(q[0]), r4(q[1])]); if (g.length < 2) continue; const h = nearO(r[0], 0.05); oKm += lenKm(g);
      fl.push({ type: 'Feature', properties: { k: 'f', n: f.n, o: f.o, d: Math.round(h ? dAt(h) : f.d0), r: f.r, s: G.W[f.wi].sat ? 'c' : 'o' }, geometry: { type: 'LineString', coordinates: g } }) } }
  for (const f of tf) f.geometry.coordinates = dp(f.geometry.coordinates, 0.0001).map(q => [r4(q[0]), r4(q[1])]);
  console.log('เส้นทางน้ำ: ThaiWater', tf.length, 'เส้น', Math.round(tf.reduce((t, f) => t + lenKm(f.geometry.coordinates), 0)), 'กม. (เดินแทนเส้นตรง', gOk, '/', gaps.length, '· ทับแนว OSM', mOk, ') · OSM เหลือ', Math.round(oKm), 'กม.');
  fl.push(...tf);
  /* ปากน้ำที่ไม่มีน้ำจากป่าไปถึงตัดทิ้ง · ลำดับคงที่ (สีในหน้าเว็บ TWC ผูกกับลำดับ): บางปะกง, โขง, เจ้าพระยา แล้วจึงที่เหลือ */
  const OO = Object.values(OUTN), rk = o => { const i = [OO[0], OO[2], OO[1]].indexOf(o.n); return i < 0 ? 9 : i }, useO = new Set(fl.map(f => f.properties.o)), ord = outs.map((o, i) => i).filter(i => useO.has(i)).sort((a, b) => rk(outs[a]) - rk(outs[b]) || outs[b].s - outs[a].s), newO = new Map(ord.map((i, k) => [i, k]));
  for (const f of fl) f.properties.o = newO.get(f.properties.o); console.log('ปากน้ำที่ใช้', ord.map(i => outs[i].n + ' ' + outs[i].s).join(' · '));
  const out = { type: 'FeatureCollection', src: 'ลำน้ำในแนวเขตและลำน้ำสาขา: ชั้นข้อมูลลำน้ำ 25 ลุ่มน้ำ (river_wgs84_25basin, GISTDA Portal) · แม่น้ำสายหลักในประเทศ: คลังข้อมูลน้ำแห่งชาติ (สสน.) · ทิศน้ำ/เส้นทางนอกประเทศ: © OpenStreetMap contributors · ช่วงที่ขาดฝั่งกัมพูชา: ลากจากภาพ Sentinel-2 (Copernicus)', built: new Date().toISOString().slice(0, 10), outlets: ord.map(i => outs[i]).map(({ wi, ...o }) => o), features: [...tw, ...fl] };
  const D = path.join(ROOT, 'data', 'twriv'); fs.mkdirSync(D, { recursive: true });
  const s = JSON.stringify(out); fs.writeFileSync(arg('out', path.join(D, 'riv.json')), s);
  { const j = fl.filter(f => f.properties.k === 'j' && !abroad(f.geometry.coordinates[0])).map(f => lenKm(f.geometry.coordinates)); console.log('เส้นประในไทย', j.length, 'ช่วง', j.reduce((t, v) => t + v, 0).toFixed(0), 'กม. ยาวสุด', Math.max(0, ...j).toFixed(1), '· ใช้ OSM เติม', fl.filter(f => f.properties.s === 'o' && f.properties.r === 2 || f.properties.s === 'o' && f.properties.b).length) }
  console.log('ข้ามช่องว่าง', jmp.size, 'ครั้ง ยาวสุด', Math.max(0, ...[...jmp].map(([wi, [j, p]]) => km(G.W[wi].g[G.W[wi].g.length - 1], G.W[j].g[p]))).toFixed(1), 'กม.');
  console.log(`ในแนวเขต ${tw.length} เส้น ${Math.round(tw.reduce((t, f) => t + lenKm(f.geometry.coordinates), 0))} กม. · ทางน้ำไหลออก ${fl.length} way ${Math.round(fl.reduce((t, f) => t + lenKm(f.geometry.coordinates), 0))} กม. · ไฟล์ ${(s.length / 1048576).toFixed(2)} MB`);
})().catch(e => { console.error('build_twriv:', e.stack || e.message); process.exit(1) });
