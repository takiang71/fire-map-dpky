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
//   node scripts/build_twriv.js --cache <โฟลเดอร์แคช ThaiWater> --osm <far1.json,far2.json,…,near.json>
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
    const w = { id: e.id, t, n: tg['name:th'] || (/[ก-๙]/.test(tg.name || '') ? tg.name : '') || tg['name:en'] || tg.name || '', nd: e.nodes, g: e.geometry.map(p => [p.lon, p.lat]) };
    const wi = W.push(w) - 1;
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
function seaOf([x, y]) { /* ปากน้ำอยู่ทะเลไหน (คร่าวๆ ตามพิกัด) */
  if (y < 13.6 && x < 101.5) return 'อ่าวไทย';
  if (x > 104.5 && y < 11.2) return 'ทะเลจีนใต้';
  return '';
}

module.exports = { km, lenKm, inRing, inside, dp, graph, next, trace, toOutlet, seaOf };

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
  const tw = [], exits = [];
  for (const f of byId.values()) {
    const g = f.geometry; if (!g) continue;
    for (const ln of g.type === 'LineString' ? [g.coordinates] : g.coordinates) {
      const fl = ln.map(p => isIn(p)); if (!fl.some(Boolean)) continue;
      tw.push({ type: 'Feature', properties: { k: 't', n: f.properties.str_namt || '', c: +f.properties.str_class || 0 }, geometry: { type: 'LineString', coordinates: ln.map(p => [r4(p[0]), r4(p[1])]) } });
      if (fl.some(v => !v)) for (let i = 0; i < ln.length; i++) if (!fl[i] && ((i > 0 && fl[i - 1]) || (i + 1 < ln.length && fl[i + 1]))) exits.push(ln[i]);
    }
  }
  console.log('เส้น ThaiWater ในแนวเขต', tw.length, '· จุดข้ามแนวเขต', exits.length);
  // 2) กราฟ OSM + จุดเริ่ม
  const els = []; for (const f of String(arg('osm', '')).split(',').filter(Boolean)) els.push(...JSON.parse(fs.readFileSync(f, 'utf8')).elements);
  const G = graph(els); console.log('OSM way', G.W.length);
  const grid = new Map(), K = 0.02, key = (x, y) => Math.floor(x / K) + ',' + Math.floor(y / K);
  G.W.forEach((w, wi) => w.g.forEach((p, i) => { const k = key(p[0], p[1]); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push([wi, i]) }));
  /* โหนดใกล้สุด (≤ r กม.) ที่ไม่ใช่โหนดสุดท้ายของ way · ok(wi) กรองเพิ่ม */
  const snap = (p, r = SNAP, ok = () => true) => { let bd = r, bw = null; const gx = Math.floor(p[0] / K), gy = Math.floor(p[1] / K); const R = Math.ceil(r / (K * 108)); for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) for (const [wi, i] of grid.get((gx + dx) + ',' + (gy + dy)) || []) { const d = km(p, G.W[wi].g[i]); if (d < bd && i < G.W[wi].g.length - 1 && ok(wi, i)) { bd = d; bw = [wi, i] } } return bw };
  const seeds = [], conn = []; let miss = 0;
  for (const p of exits) { const s = snap(p); if (s) { seeds.push(s); const q = G.W[s[0]].g[s[1]]; if (km(p, q) > 0.05) conn.push([p, q, s[0]]) } else miss++ }
  G.W.forEach((w, wi) => { for (let i = 1; i < w.g.length; i++) if (isIn(w.g[i - 1]) && !isIn(w.g[i]) && i < w.g.length - 1) { seeds.push([wi, i]); break } });
  console.log('จุดเริ่ม', seeds.length, '· ผูก OSM ไม่ได้', miss);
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
  const fl = [];
  for (const [wi, [j, p]] of jmp) if (oi.has(O.get(wi))) { const a = G.W[wi].g, b = G.W[j].g[p]; fl.push({ type: 'Feature', properties: { k: 'j', o: oi.get(O.get(wi)) }, geometry: { type: 'LineString', coordinates: [a[a.length - 1], b].map(q => [r4(q[0]), r4(q[1])]) } }) }
  for (const [a, b, wi] of conn) if (oi.has(O.get(wi))) fl.push({ type: 'Feature', properties: { k: 'j', o: oi.get(O.get(wi)) }, geometry: { type: 'LineString', coordinates: [a, b].map(q => [r4(q[0]), r4(q[1])]) } });
  for (const [wi, p] of best) {
    const w = G.W[wi]; if (!oi.has(O.get(wi))) continue; const g = dp(w.g.slice(p), 0.0002).map(q => [r4(q[0]), r4(q[1])]); if (g.length < 2) continue;
    fl.push({ type: 'Feature', properties: { k: 'f', n: w.n, o: oi.get(O.get(wi)), d: Math.round(segLen(wi, p) + E.get(wi)), r: RANK[w.t] }, geometry: { type: 'LineString', coordinates: g } });
  }
  const out = { type: 'FeatureCollection', src: 'เส้นลำน้ำ: คลังข้อมูลน้ำแห่งชาติ (สสน.) · เส้นทางน้ำไหลออก: © OpenStreetMap contributors', built: new Date().toISOString().slice(0, 10), outlets: outs.map(({ wi, ...o }) => o), features: [...tw, ...fl] };
  const D = path.join(ROOT, 'data', 'twriv'); fs.mkdirSync(D, { recursive: true });
  const s = JSON.stringify(out); fs.writeFileSync(path.join(D, 'riv.json'), s);
  console.log('ข้ามช่องว่าง', jmp.size, 'ครั้ง ยาวสุด', Math.max(0, ...[...jmp].map(([wi, [j, p]]) => km(G.W[wi].g[G.W[wi].g.length - 1], G.W[j].g[p]))).toFixed(1), 'กม.');
  console.log(`ThaiWater ${tw.length} เส้น ${Math.round(tw.reduce((t, f) => t + lenKm(f.geometry.coordinates), 0))} กม. · ทางน้ำไหลออก ${fl.length} way ${Math.round(fl.reduce((t, f) => t + lenKm(f.geometry.coordinates), 0))} กม. · ไฟล์ ${(s.length / 1048576).toFixed(2)} MB`);
})().catch(e => { console.error('build_twriv:', e.stack || e.message); process.exit(1) });
