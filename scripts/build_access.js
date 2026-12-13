// เวลาเข้าถึงจากหน่วยพิทักษ์/ฐานปฏิบัติการถึงทุกจุดในกลุ่มป่า (AX — ผู้ใช้สั่ง 13 ธ.ค. 69 ข้อ 2 "OSM + ลิงก์ Google")
// รันมือ (ไม่อยู่ใน workflow — ถนน/หน่วยเปลี่ยนไม่บ่อย): node scripts/build_access.js [--osm <ไฟล์ overpass json>] [--save-osm <ไฟล์>] [--cache <โฟลเดอร์ไทล์ AWS>]
//   ถนน/ทางเดิน/แหล่งน้ำ = OpenStreetMap (Overpass) · ความสูง = data/dem15 ซูม 12 (GEM-15) นอกชุด = Terrarium (AWS)
//   แบบจำลอง (scripts/lib/access.js): ขับรถตามถนนตามชนิดทาง · นอกถนนเดินเท้าตาม Tobler × 0.6 (ในป่าไม่มีทาง) · แหล่งน้ำข้ามไม่ได้ (ยกเว้นถนน/สะพาน)
//   ค้นเส้นทางเวลาน้อยสุดหลายต้นทาง (Dijkstra 8 ทิศ) บนผืนเมอร์เคเตอร์ซูม 12 (~37 ม.) จากทุกหน่วยพร้อมกัน → หน่วยที่ถึงเร็วสุดต่อพิกเซล
// ผล data/access/: index.json · v/{z}/{x}/{y}.png ไทล์สีระดับเวลา ซูม 8–12 (เฉพาะในแนวเขต) · d/11/{x}/{y}.png ไทล์ข้อมูล 256×512 RGB
//   (บน: หน่วย/นาทีรวม/นาทีเดิน — lib/access.enc · ล่าง: ช่องที่ลงจากถนน 24 บิต บนผืนซูม 11 — ใช้ทำลิงก์ Google Maps ไปปลายถนน)
const fs = require('fs'), path = require('path'), os = require('os');
const { canvas, at, pyramid, BB } = require('./lib/rcanvas');
const { GEO, WATCH } = require('./lib/area');
const { readPNG, rgbPNG } = require('./lib/png');
const A = require('./lib/access');
const { lon2x, lat2y } = require('./build_streams');
// ระบายรูปหลายเหลี่ยมลงผืน: ในรูปเดียวใช้คู่จุดตัด (รูโหว่ถูกเว้น) · ระหว่างรูปใช้ OR
// (rasterize ของ build_streams ใช้ XOR ข้ามรูป — แนวเขตอนุรักษ์ทับแปลงรับผิดชอบสถานีฯ แล้วหักล้างกันเป็นช่องไม่มีสี: ผู้ใช้แจ้ง 13 ธ.ค. 69)
function rasterize(features, W, H, X0, Y0, z) {
  const m = new Uint8Array(W * H);
  for (const f of features) {
    const g = f.geometry; if (!g) continue;
    for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
      const rings = poly.map(r => r.map(([lo, la]) => [lon2x(lo, z) - X0, lat2y(la, z) - Y0]));
      let ya = 1e9, yb = -1e9; for (const r of rings) for (const p of r) { if (p[1] < ya) ya = p[1]; if (p[1] > yb) yb = p[1] }
      for (let y = Math.max(0, Math.floor(ya)); y <= Math.min(H - 1, Math.ceil(yb)); y++) {
        const cy = y + 0.5, xs = [];
        for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > cy) !== (yj > cy)) xs.push(xi + (cy - yi) / (yj - yi) * (xj - xi)) }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.max(0, Math.ceil(xs[k] - 0.5)), b = Math.min(W - 1, Math.floor(xs[k + 1] - 0.5)); for (let x = a; x <= b; x++) m[y * W + x] = 1 }
      }
    }
  }
  return m;
}
const ROOT = path.join(__dirname, '..'), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d };
const OUT = path.join(ROOT, 'data', 'access'), Z = 12, ZD = 11, ZMIN = 8;

async function osm() {
  const f = arg('osm'); if (f) return JSON.parse(fs.readFileSync(f, 'utf8'));
  const b = [BB[1] - .03, BB[0] - .03, BB[3] + .03, BB[2] + .03].map(v => v.toFixed(4)).join(',');
  const q = `[out:json][timeout:300];(way["highway"](${b});way["natural"="water"](${b});way["landuse"="reservoir"](${b});relation["natural"="water"](${b});relation["landuse"="reservoir"](${b}););out geom;`;
  for (let k = 0; k < 3; k++) try {
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'User-Agent': 'fire-map-dpky (https://takiang71.github.io/fire-map-dpky/)' }, signal: AbortSignal.timeout(400e3) });
    if (!r.ok) throw new Error('Overpass HTTP ' + r.status);
    const j = await r.json(); if (arg('save-osm')) fs.writeFileSync(arg('save-osm'), JSON.stringify(j)); return j;
  } catch (e) { console.log('Overpass', e.message, '— ลองใหม่'); await new Promise(r => setTimeout(r, 30e3)) }
  throw new Error('ดึง OSM ไม่ได้');
}
// ต่อเส้นขอบ (outer) ของ relation ที่แตกเป็นหลายท่อนให้เป็นวงปิด
function rings(segs) {
  const R = [], S = segs.filter(s => s.length > 1).map(s => s.slice()), key = p => p[0].toFixed(7) + ',' + p[1].toFixed(7);
  while (S.length) {
    let r = S.shift();
    for (let g = 0; key(r[0]) !== key(r[r.length - 1]) && g < 1e4; g++) {
      const e = key(r[r.length - 1]), i = S.findIndex(s => key(s[0]) === e || key(s[s.length - 1]) === e); if (i < 0) break;
      const s = S.splice(i, 1)[0]; r = r.concat(key(s[0]) === e ? s.slice(1) : s.reverse().slice(1));
    }
    if (r.length > 3) R.push(r);
  }
  return R;
}
async function dem(C) {
  const z = new Float32Array(C.W * C.H), cache = arg('cache', path.join(os.tmpdir(), 'fire-map-terrarium')); fs.mkdirSync(cache, { recursive: true });
  let loc = 0, aws = 0;
  for (let ty = 0; ty < C.H / 256; ty++) for (let tx = 0; tx < C.W / 256; tx++) {
    const X = C.x0 + tx, Y = C.y0 + ty, l = path.join(ROOT, 'data', 'dem15', String(Z), String(X), Y + '.png'), c = path.join(cache, `${Z}_${X}_${Y}.png`);
    let buf;
    if (fs.existsSync(l)) { buf = fs.readFileSync(l); loc++ }
    else if (fs.existsSync(c)) { buf = fs.readFileSync(c); aws++ }
    else {
      for (let k = 0; k < 4 && !buf; k++) try { const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${X}/${Y}.png`, { signal: AbortSignal.timeout(60e3) }); if (!r.ok) throw new Error('HTTP ' + r.status); buf = Buffer.from(await r.arrayBuffer()) } catch (e) { console.log('AWS', X, Y, e.message) }
      if (!buf) throw new Error('ไทล์ความสูง ' + X + '/' + Y + ' ไม่ได้'); fs.writeFileSync(c, buf); aws++;
    }
    const { w, rgba } = readPNG(buf);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = (y * w + x) * 4; z[(ty * 256 + y) * C.W + tx * 256 + x] = rgba[k] * 256 + rgba[k + 1] + rgba[k + 2] / 256 - 32768 }
  }
  console.log(`ความสูง: GEM-15 ${loc} แผ่น · AWS ${aws} แผ่น`);
  return z;
}
// ลากเส้นบนผืน (DDA ทีละครึ่งพิกเซล) — ค่าเร็วกว่าทับค่าช้า
function line(R, C, pts, code) {
  for (let k = 1; k < pts.length; k++) {
    const x0 = lon2x(pts[k - 1].lon, Z) - C.x0 * 256, y0 = lat2y(pts[k - 1].lat, Z) - C.y0 * 256, x1 = lon2x(pts[k].lon, Z) - C.x0 * 256, y1 = lat2y(pts[k].lat, Z) - C.y0 * 256;
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    let pi = -1, pj = -1;
    for (let s = 0; s <= n; s++) {
      const i = Math.floor(x0 + (x1 - x0) * s / n), j = Math.floor(y0 + (y1 - y0) * s / n);
      if (i < 0 || j < 0 || i >= C.W || j >= C.H) { pi = -1; continue }
      /* เดินเฉียงแบบ 4 ทิศให้ต่อเนื่อง (เส้นเฉียงไม่ทะลุมุมพิกเซลถนนอื่น) */
      if (pi >= 0 && pi !== i && pj !== j) { const m = pj * C.W + i; if (R[m] === 0 || R[m] === 255 || R[m] < code) R[m] = code }
      const m = j * C.W + i; if (R[m] === 0 || R[m] === 255 || R[m] < code) R[m] = code; pi = i; pj = j;
    }
  }
}

function stations() {
  const h = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), a = h.indexOf('id="geo">') + 9, g = JSON.parse(h.slice(a, h.indexOf('</script>', a)));
  return g.stn.features.map(f => { const n = f.properties.name, s = n.replace(/^สถานีควบคุมไฟป่า/, 'สถานีฯ ').replace(/^หน่วยดับไฟป่าเคลื่อนที่/, 'หน่วยดับไฟเคลื่อนที่ '); return { n, s, t: /^หน่วย/.test(n) ? 'หน่วยดับไฟป่าเคลื่อนที่' : 'สถานีควบคุมไฟป่า', p: '', lo: f.geometry.coordinates[0], la: f.geometry.coordinates[1] } });
}
(async () => {
  const t0 = Date.now(), C = canvas(Z), N = C.W * C.H, W = C.W;
  console.log(`ผืนซูม ${Z}: ${C.W}×${C.H} = ${(N / 1e6).toFixed(1)} ล้านช่อง`);
  // หน่วย = หน่วยพิทักษ์/ที่ทำการ/จุดสกัด/ฐานเฉพาะกิจ (data/ranger.json) + ฐานปฏิบัติการป้องกันรักษาป่า (data/fbase.json)
  const U = [...JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'ranger.json'), 'utf8')).features, ...JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'fbase.json'), 'utf8')).features]
    .map(f => ({ n: f.properties.n, s: f.properties.s, t: f.properties.t, p: f.properties.p, lo: f.geometry.coordinates[0], la: f.geometry.coordinates[1] }))
    // + สถานีควบคุมไฟป่า/หน่วยดับไฟป่าเคลื่อนที่ 8 แห่ง (บล็อก geo.stn ใน index.html จาก KMZ ผู้ใช้) — เดิมไม่ได้ใส่ ผู้ใช้แจ้ง 13 ธ.ค. 69 (จุดใกล้สถานีฯ ทับลานกลับขึ้นหน่วยพิทักษ์ที่ไกลกว่า)
    .concat(stations()).filter(u => at(C, u.lo, u.la) >= 0);
  if (U.length > 254) throw new Error('หน่วยเกิน 254');
  const J = await osm(), R = new Uint8Array(N);
  // แหล่งน้ำก่อน (255) แล้วทาง (ทับน้ำ = สะพาน)
  const wf = [];
  for (const e of J.elements) {
    const t = e.tags || {}; if (!(t.natural === 'water' || t.landuse === 'reservoir')) continue;
    const segs = e.type === 'way' ? [e.geometry] : (e.members || []).filter(m => m.role === 'outer' && m.geometry).map(m => m.geometry);
    for (const r of rings(segs.map(g => g.map(p => [p.lon, p.lat])))) wf.push({ geometry: { type: 'Polygon', coordinates: [r] } });
  }
  const WM = rasterize(wf, C.W, C.H, C.x0 * 256, C.y0 * 256, Z); let nw = 0; for (let i = 0; i < N; i++) if (WM[i]) { R[i] = 255; nw++ }
  const cnt = {}; let nr = 0;
  for (const e of J.elements) { if (e.type !== 'way' || !e.tags || !e.tags.highway || !e.geometry) continue; const c = A.wayCode(e.tags); if (!c) continue; cnt[e.tags.highway] = (cnt[e.tags.highway] || 0) + 1; nr++; line(R, C, e.geometry, c) }
  console.log(`OSM: ทาง ${nr} เส้น · แหล่งน้ำ ${wf.length} รูป (${nw} ช่อง)`, JSON.stringify(cnt));
  const E = await dem(C);
  // ขนาดช่องจริงต่อแถว (ม.)
  const PX = Float64Array.from({ length: C.H }, (_, j) => 40075016.7 * Math.cos(C.LAT[j] * Math.PI / 180) / (256 * 2 ** Z));
  // ---- Dijkstra หลายต้นทาง (ฮีปมีดัชนี: ไม่ต้องเก็บรายการซ้ำ) ----
  const T = new Float32Array(N).fill(Infinity), S = new Uint8Array(N), EX = new Int32Array(N).fill(-1), HP = new Int32Array(N), POS = new Int32Array(N).fill(-1); let hn = 0;
  const up = i => { let k = POS[i]; const t = T[i]; while (k > 0) { const p = (k - 1) >> 1, q = HP[p]; if (T[q] <= t) break; HP[k] = q; POS[q] = k; k = p } HP[k] = i; POS[i] = k };
  const pop = () => { const top = HP[0]; POS[top] = -2; const last = HP[--hn]; if (hn) { let k = 0; const t = T[last]; for (; ;) { let c = 2 * k + 1; if (c >= hn) break; if (c + 1 < hn && T[HP[c + 1]] < T[HP[c]]) c++; if (T[HP[c]] >= t) break; HP[k] = HP[c]; POS[HP[c]] = k; k = c } HP[k] = last; POS[last] = k } return top };
  U.forEach((u, k) => { const i = at(C, u.lo, u.la); if (T[i] === 0) return; T[i] = 0; S[i] = k + 1; if (R[i] > 1) EX[i] = i; if (POS[i] === -1) { POS[i] = hn; HP[hn++] = i; up(i) } });
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], DD = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
  let done = 0;
  while (hn) {
    const i = pop(), x = i % W, y = (i - x) / W, a = R[i], ti = T[i]; done++;
    for (let k = 0; k < 8; k++) {
      const nx = x + DX[k], ny = y + DY[k]; if (nx < 0 || ny < 0 || nx >= W || ny >= C.H) continue;
      const j = ny * W + nx; if (POS[j] === -2) continue; const b = R[j];
      if (b === 255 || a === 255) continue; /* น้ำ (ต้นทางในน้ำ = จุดหน่วยคลาดเคลื่อน ข้ามไป) */
      const t = ti + A.stepSec(DD[k] * PX[y], a, b, E[j] - E[i]);
      if (t < T[j]) { T[j] = t; S[j] = S[i]; EX[j] = b > 1 ? j : EX[i]; if (POS[j] === -1) { POS[j] = hn; HP[hn++] = j } up(j) }
    }
  }
  console.log(`Dijkstra ${(done / 1e6).toFixed(1)} ล้านช่อง ${((Date.now() - t0) / 1e3).toFixed(0)} วิ`);
  // ---- ในแนวเขต: กลุ่มป่า (cons) + พื้นที่รับผิดชอบ (resp) + พื้นที่เฝ้าระวังพิเศษ ----
  const AR = GEO.cons.features.map(f => f.properties.name), X0 = C.x0 * 256, Y0 = C.y0 * 256;
  const own = new Uint8Array(N); GEO.cons.features.forEach((f, k) => { const m = rasterize([f], C.W, C.H, X0, Y0, Z); for (let i = 0; i < N; i++) if (m[i] && !own[i]) own[i] = k + 1 });
  const msk = rasterize([...GEO.cons.features, ...GEO.resp.features, ...WATCH.map(a => ({ geometry: { type: 'MultiPolygon', coordinates: a.c } }))], C.W, C.H, X0, Y0, Z);
  const px = new Uint8Array(N), st = {}, stw = {}, wm = WATCH.map(a => [a, rasterize([{ geometry: { type: 'MultiPolygon', coordinates: a.c } }], C.W, C.H, X0, Y0, Z)]);
  const NC = A.AXB.length + 1;
  { /* ตรวจช่องในแนวเขตที่ไม่มีสี: น้ำ / ไปไม่ถึง — แยกเป็นกลุ่มหยาบ 0.05° */
    let mw = 0, mu = 0, mt = 0; const G = {};
    for (let i = 0; i < N; i++) { if (!msk[i]) continue; mt++; if (R[i] === 255) mw++; else if (!S[i] || !isFinite(T[i])) { mu++; const k = (Math.floor(C.LON[i % W] * 20) / 20).toFixed(2) + ',' + (Math.floor(C.LAT[Math.floor(i / W)] * 20) / 20).toFixed(2); G[k] = (G[k] || 0) + 1 } }
    console.log(`ในแนวเขต ${mt} ช่อง · น้ำ ${mw} (${(mw / mt * 100).toFixed(2)}%) · ไปไม่ถึง ${mu}`, JSON.stringify(Object.entries(G).sort((x, y) => y[1] - x[1]).slice(0, 8)));
    if (process.env.AXDBG) { const G2 = {}; for (let i = 0; i < N; i++) if (msk[i] && R[i] === 255) { const k = (Math.floor(C.LON[i % W] * 20) / 20).toFixed(2) + ',' + (Math.floor(C.LAT[Math.floor(i / W)] * 20) / 20).toFixed(2); G2[k] = (G2[k] || 0) + 1 } console.log('น้ำ', JSON.stringify(Object.entries(G2).sort((x, y) => y[1] - x[1]).slice(0, 12))) }
  }
  for (let i = 0; i < N; i++) {
    if (!msk[i] || !S[i] || !isFinite(T[i])) continue;
    const c = A.lvT(T[i] / 60); px[i] = c;
    const y = Math.floor(i / W), rai = PX[y] * PX[y] / 1600;
    if (own[i]) { const g = st[AR[own[i] - 1]] = st[AR[own[i] - 1]] || new Array(NC).fill(0); g[c - 1] += rai }
    for (const [a, m] of wm) if (m[i]) { const g = stw[a.n] = stw[a.n] || new Array(NC).fill(0); g[c - 1] += rai }
  }
  const r0 = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map(Math.round)]));
  fs.rmSync(OUT, { recursive: true, force: true });
  const vt = pyramid(path.join(OUT, 'v'), C, px, ZMIN, A.PAL);
  // ---- ไทล์ข้อมูลซูม 11: ช่องละ 2×2 ของซูม 12 เลือกช่องที่เวลาน้อยสุดในแนวเขต (ผืนซูม 11 เริ่มที่ไทล์ floor(x0/2) — x0/y0 ซูม 12 อาจเป็นเลขคี่) ----
  const T0x = C.x0 >> 1, T0y = C.y0 >> 1, NX2 = ((C.x0 + C.W / 256 - 1) >> 1) - T0x + 1, NY2 = ((C.y0 + C.H / 256 - 1) >> 1) - T0y + 1, W2 = NX2 * 256, OX = C.x0 * 256 - T0x * 512, OY = C.y0 * 256 - T0y * 512, dl = [];
  let db = 0;
  for (let ty = 0; ty < NY2; ty++) for (let tx = 0; tx < NX2; tx++) {
    const buf = new Uint8Array(256 * 512 * 3); let any = false;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const X = tx * 256 + x, Y = ty * 256 + y; let best = -1;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const cx = X * 2 + dx - OX, cy = Y * 2 + dy - OY; if (cx < 0 || cy < 0 || cx >= W || cy >= C.H) continue; const i = cy * W + cx; if (msk[i] && S[i] && isFinite(T[i]) && (best < 0 || T[i] < T[best])) best = i }
      if (best < 0) continue; any = true;
      const ex = EX[best], walk = ex < 0 ? T[best] : T[best] - T[ex];
      buf.set(A.enc(S[best] - 1, T[best] / 60, walk / 60), (y * 256 + x) * 3);
      buf.set(A.enc24(ex < 0 ? -1 : ((Math.floor(ex / W) + OY) >> 1) * W2 + ((ex % W + OX) >> 1)), ((256 + y) * 256 + x) * 3);
    }
    if (!any) continue;
    const d = path.join(OUT, 'd', String(ZD), String(T0x + tx)); fs.mkdirSync(d, { recursive: true });
    const png = rgbPNG(256, 512, buf); fs.writeFileSync(path.join(d, (T0y + ty) + '.png'), png); db += png.length; dl.push((T0x + tx) + '_' + (T0y + ty));
  }
  const ix = {
    v: 1, at: new Date().toISOString(), src: 'ถนน/ทางเดิน/แหล่งน้ำ © ผู้ร่วมให้ข้อมูล OpenStreetMap (ODbL) · ความสูง GEM-15 (Google, CC-BY 4.0) + Terrarium (AWS)',
    osm: J.osm3s && J.osm3s.timestamp_osm_base || null, ways: nr, cnt,
    units: U.map(u => [u.s || u.n, u.t, u.p, +u.lo.toFixed(5), +u.la.toFixed(5)]),
    z: Z, zd: ZD, dw: W2, dx0: T0x * 256, dy0: T0y * 256, b: A.AXB, pal: A.PAL, tiles: vt.tiles, d: dl, s: r0(st), wa: r0(stw)
  };
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(ix));
  console.log(`ไทล์สี ${Object.values(vt.tiles).flat().length} แผ่น ${(vt.bytes / 1e6).toFixed(2)} MB · ไทล์ข้อมูล ${dl.length} แผ่น ${(db / 1e6).toFixed(2)} MB · รวม ${((Date.now() - t0) / 1e3).toFixed(0)} วิ`);
})().catch(e => { console.error(e); process.exit(1) });
