// ภาพชั้นข้อมูลที่วาดเอง (24 ธ.ค. 69): ตัววาดแบบเร็ว (คิดตำแหน่งตามแถว/คอลัมน์ครั้งเดียว) ต้องได้พิกเซลเท่ากับสูตรต่อจุดเดิมทุกพิกเซล
//   เดิมค้างหน้าจอ 0.3–0.6 วิ/ชั้น บนมือถือ (toDataURL + คำนวณซ้ำทุกพิกเซล) → cvU/cvBm ส่ง ImageBitmap ตรง
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { ROOT, HTML, grab, load, rng } = require('./helpers.cjs');
const PROJ = grab(/const mY=la=>[^\n]*/), HX = grab(/const hx=h=>[^\n]*/), RAMP = grab(/function ramp\(st,cl,v\)[^\n]*/), RAMPTO = grab(/function rampTo\([^\n]*/);
const same = (a, b, m) => { let n = 0, f = -1; for (let i = 0; i < a.length; i++)if (a[i] !== b[i]) { n++; if (f < 0) f = i } assert.equal(n, 0, `${m}: ต่าง ${n} ค่า ตำแหน่งแรก ${f} (${a[f]} / ${b[f]})`) };
const some = (D, m) => assert.ok(D.some(v => v), m + ': ไม่มีพิกเซลเลย');

test('rampTo = ramp ทุกค่า (รวมค่าขอบและนอกช่วง)', () => {
  const W = load(`${HX}\n${RAMP}\n${RAMPTO}`, ['hx', 'ramp', 'rampTo']), st = [15, 20, 25, 30, 35, 40], cl = ['#3b6fd8', '#4fb3d9', '#7cc87a', '#f2d44e', '#f08a1c', '#c0301c'].map(W.hx), D = new Uint8ClampedArray(3), r = rng(1);
  for (const v of [...st, -50, 14.999, 40.001, 99, ...Array.from({ length: 3000 }, () => 10 + 35 * r())]) { W.rampTo(D, 0, st, cl, v); assert.deepEqual([...D], W.ramp(st, cl, v), 'v=' + v) }
});

test('อากาศรายชั่วโมง: wxPix = wxAt + wxCol ต่อพิกเซล (ทุกชั้น · มีช่องไม่มีค่า)', () => {
  const src = [PROJ, HX, RAMP, RAMPTO, 'let WX=null;', grab(/const WXV=\{[\s\S]*?\},WXK=/).replace(/,WXK=$/, ';'), grab(/const WXRGB=\{\};[^\n]*/), grab(/function wxCol\([^\n]*/), grab(/function wxAt\([\s\S]*?\n(?=const wxLab)/), grab(/function wxPix\([\s\S]*?\n(?=function drawWx)/)].join('\n');
  const W = load(src + '\nconst setWX=o=>{WX=o};', ['WXV', 'wxCol', 'wxAt', 'wxPix', 'setWX', 'mY', 'iY']), r = rng(7), nx = 9, ny = 7, S = 96;
  const G = { x0: 100.2, x1: 103.7, y0: 13.1, y1: 15.6, nx, ny, v: {} }; G.dx = (G.x1 - G.x0) / (nx - 1); G.dy = (G.y1 - G.y0) / (ny - 1);
  const rg = { t: [12, 43], rh: [15, 100], pr: [0, 22], cc: [0, 100], ws: [0, 50] };
  for (const k in rg) G.v[k] = Array.from({ length: nx * ny }, (_, i) => Array.from({ length: 3 }, (_, h) => i % 23 === 5 && h === 1 ? null : rg[k][0] + (rg[k][1] - rg[k][0]) * r()));
  W.setWX(G);
  for (const k in rg) for (const h of [0, 1]) {
    const D = new Uint8ClampedArray(S * S * 4), R = new Uint8ClampedArray(S * S * 4), ya = W.mY(G.y1), yb = W.mY(G.y0); W.wxPix(D, G, k, h, S);
    for (let py = 0; py < S; py++) { const la = W.iY(ya + (yb - ya) * (py + .5) / S); for (let px = 0; px < S; px++) { const v = W.wxAt(k, h, G.x0 + (G.x1 - G.x0) * (px + .5) / S, la); if (v == null) continue; const c = W.wxCol(k, v); if (c) R.set(c, (py * S + px) * 4) } }
    some(R, k); same(D, R, k + ' ชม. ' + h);
  }
});

test('ความแห้ง: surfPix = bil + ramp ต่อพิกเซลในขอบไทย', () => {
  const src = [PROJ, HX, RAMP, RAMPTO, grab(/const inside=\(q,r\)=>[^\n]*/), grab(/const TH=\[\[[^\n]*/), grab(/const GR=\[\];[^\n]*/), grab(/const GX0=[^\n]*/), grab(/function bil\([\s\S]*?\n(?=\/\* put)/), grab(/let SFM=null;[\s\S]*?\n(?=function surf\()/)].join('\n');
  const W = load(src, ['surfPix', 'bil', 'ramp', 'rampTo', 'hx', 'inside', 'TH', 'GR', 'IW', 'IH', 'GX0', 'GX1', 'GY0', 'GY1', 'mY', 'iY']), r = rng(3), V = W.GR.map((_, i) => i === 60 ? null : 20 + 85 * r()), st = [25, 62, 82, 94, 100], cl = ['#cfe3d0', '#e8d9a0', '#f6b26b', '#c0503c', '#7e0023'].map(W.hx);
  const D = new Uint8ClampedArray(W.IW * W.IH * 4), R = new Uint8ClampedArray(D.length), y0 = W.mY(W.GY1), y1 = W.mY(W.GY0);
  for (let k = 0; k < 2; k++) { D.fill(0); W.surfPix(D, i => V[i], (d, o, v) => { W.rampTo(d, o, st, cl, v); d[o + 3] = 125 }) } /* รอบสองใช้หน้ากากที่จำไว้ */
  for (let py = 0; py < W.IH; py++) { const la = W.iY(y0 + (y1 - y0) * (py + .5) / W.IH); for (let px = 0; px < W.IW; px++) { const lo = W.GX0 + (W.GX1 - W.GX0) * (px + .5) / W.IW; if (!W.inside([lo, la], W.TH)) continue; const v = W.bil(i => V[i], lo, la); if (v == null) continue; const c = W.ramp(st, cl, v); R.set([c[0], c[1], c[2], 125], (py * W.IW + px) * 4) } }
  some(R, 'dry'); same(D, R, 'dry');
});

test('PM2.5 CAMS: cmPix = cmAt + แถบสี ต่อพิกเซล (ขอบเลยจุดนอกสุดครึ่งช่อง · มีช่องไม่มีค่า)', () => {
  const src = [PROJ, 'let CMX=null;', grab(/( CMTH=\[\[15,[\s\S]*?),\n CMAR=/).replace(/^ /, 'const '), grab(/function cmAt\([\s\S]*?\n(?=\/\*)/), grab(/function cmPix\([\s\S]*?\n(?=\/\* ภาพ: ระบายทั้งกรอบตาราง)/)].join('\n');
  const W = load(src + '\nconst setX=o=>{CMX=o};', ['CMLUT', 'cmAt', 'cmPix', 'setX', 'mY', 'iY']), r = rng(11), X = { x0: 92, y0: 5.2, d: .4, nx: 12, ny: 15 }, f = Float32Array.from({ length: 180 }, (_, i) => i === 77 ? NaN : 120 * r() ** 2); W.setX(X);
  const d = X.d, x0 = X.x0 - d / 2, x1 = X.x0 + (X.nx - .5) * d, y0 = X.y0 - d / 2, y1 = X.y0 + (X.ny - .5) * d, w = 160, h = 203, ya = W.mY(y1), yb = W.mY(y0), cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const D = new Uint8ClampedArray(w * h * 4), R = new Uint8ClampedArray(D.length); W.cmPix(D, w, h, f, X, x0, x1, ya, yb);
  for (let py = 0; py < h; py++) { const la = cl(W.iY(ya + (yb - ya) * (py + .5) / h), X.y0, X.y0 + (X.ny - 1) * d); for (let px = 0; px < w; px++) { const v = W.cmAt(f, cl(x0 + (x1 - x0) * (px + .5) / w, X.x0, X.x0 + (X.nx - 1) * d), la); if (v != null) { const k = Math.min(2000, Math.max(0, Math.round(v * 10))) * 4; R.set([W.CMLUT[k], W.CMLUT[k + 1], W.CMLUT[k + 2], 255], (py * w + px) * 4) } } }
  some(R, 'cm'); same(D, R, 'cm');
});

test('วันแล้งต่อเนื่อง: kdPix = ช่องใกล้สุดของตาราง + สีระดับ', () => {
  const kl = grab(/ (kdLow=v=>[^\n]*?-1),/), W = load(`${PROJ}\nconst ${kl};\n` + grab(/function kdPix\([\s\S]*?\n(?=\/\* ภาพ: แต่ละแถว)/), ['kdPix', 'kdLow', 'mY', 'iY']), I = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cdd/index.json'), 'utf8')), g = { ...I.grid, nx: 40, ny: 60 }, r = rng(5);
  const a = Uint8Array.from({ length: g.nx * g.ny }, () => { const v = r() * 40 | 0; return v > 35 ? 255 : v }), w = g.nx * 2, h = 117, yN = g.y0 - g.dy / 2, yS = g.y0 + (g.ny - .5) * g.dy, ya = W.mY(yN), yb = W.mY(yS), RGB = I.col.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  const D = new Uint8ClampedArray(w * h * 4), R = new Uint8ClampedArray(D.length); W.kdPix(D, w, h, a, { grid: g, col: I.col }, ya, yb);
  for (let py = 0; py < h; py++) { const j = Math.round((W.iY(ya + (yb - ya) * (py + .5) / h) - g.y0) / g.dy); if (j < 0 || j >= g.ny) continue; for (let px = 0; px < w; px++) { const k = W.kdLow(a[j * g.nx + Math.floor(px / 2)]); if (k >= 0) R.set([...RGB[k], 255], (py * w + px) * 4) } }
  some(R, 'kd'); same(D, R, 'kd');
});

test('ชนิดป่า: ftLine (ทั้งแถว) = ftUTM ต่อจุด < 1 ไมโครเมตร และได้ช่องตารางเดียวกันทุกพิกเซล', () => {
  const W = load(grab(/function ftUTM\([\s\S]*?\n(?=\/\* ftUTM ทั้งแถว)/) + '\n' + grab(/function ftLine\([\s\S]*?\n(?=const ftRaw)/), ['ftUTM', 'ftLine']), j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ftype/ftype.json'), 'utf8')), z0 = j.z * 6 - 183; let mx = 0, dif = 0, n = 0;
  for (const [z, tx, ty] of [[8, 200, 117], [9, 401, 235], [11, 1602, 941], [13, 6406, 3767]]) {
    const Q = 256 * 2 ** z, lon0 = tx * 256 / Q * 360 - 180, lon1 = (tx + 1) * 256 / Q * 360 - 180, lat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / Q))) * 180 / Math.PI, DL = new Float64Array(256), E = new Float64Array(256), N = new Float64Array(256);
    for (let px = 0; px < 256; px++)DL[px] = (lon0 + (px + .5) / 256 * (lon1 - lon0) - z0) * Math.PI / 180;
    for (let py = 0; py < 256; py += 3) {
      const la = lat(ty * 256 + py + .5); W.ftLine(la, DL, E, N);
      for (let px = 0; px < 256; px++) { const [e, k] = W.ftUTM(lon0 + (px + .5) / 256 * (lon1 - lon0), la, j.z); mx = Math.max(mx, Math.abs(e - E[px]), Math.abs(k - N[px])); n++; if (Math.floor((e - j.x0) / j.px) !== Math.floor((E[px] - j.x0) / j.px) || Math.floor((j.y0 - k) / j.px) !== Math.floor((j.y0 - N[px]) / j.px)) dif++ }
    }
  }
  assert.ok(mx < 1e-6, 'ต่างสูงสุด ' + mx + ' ม.'); assert.equal(dif, 0, dif + '/' + n + ' พิกเซลคนละช่อง');
});

test('inFeat ตรวจกรอบก่อน: ผลเท่ากับไล่เส้นแนวเขตตรงๆ ทุกจุด (แนวเขตจริง · รวมจุดบนมุมกรอบ)', () => {
  const G = JSON.parse(grab(/<script[^>]*id="geo"[^>]*>([\s\S]*?)<\/script>/)), W = load(grab(/const inside=\(q,r\)=>[^\n]*/) + '\n' + grab(/const inFeat=\(q,f\)=>[^\n]*/), ['inside', 'inFeat']), r = rng(9);
  const old = (q, f) => f.geometry.coordinates.some(p => W.inside(q, p[0]) && !p.slice(1).some(x => W.inside(q, x))), P = Array.from({ length: 4000 }, () => [100.9 + 2.4 * r(), 13.7 + 1.1 * r()]); let hit = 0;
  for (const f of [...G.cons.features, ...G.resp.features]) { const X = f.geometry.coordinates[0][0].map(p => p[0]), Y = f.geometry.coordinates[0][0].map(p => p[1]); P.push([Math.min(...X), Math.min(...Y)], [Math.max(...X), Math.max(...Y)]) }
  for (const f of [...G.cons.features, ...G.resp.features]) for (const q of P) { const a = W.inFeat(q, f); if (a) hit++; assert.equal(a, old(q, f), `${f.properties.name || f.properties.station} ${q}`) }
  assert.ok(hit > 500, 'โดน ' + hit);
});

test('ภาพชั้นข้อมูลไม่บีบ PNG บนหน้าจอ: ใช้ cvU/cvBm ทุกชั้น · cvBm เลือกทางที่เร็วสุดที่มี', async () => {
  for (const v of ['WXU', 'VRU', 'CMU', 'KDU', 'FWIU']) assert.ok(new RegExp(`\\b${v}=cvU\\('`).test(HTML), v);
  assert.ok(/DRYU=surf\('dry'/.test(HTML)); assert.ok(!/\b(WXU|DRYU|VRU|CMU|KDU|FWIU)=[^;\n]*toDataURL/.test(HTML));
  for (const p of ['dct', 'ftype', 'chm', 'hima', 'lsmr', 'vcm']) { const i = HTML.indexOf(`maplibregl.addProtocol('${p}',`), s = HTML.slice(i, HTML.indexOf('return{data:await cvBm(c,1)}});\n', i)); assert.ok(i > 0 && s.length < 5000 && !s.includes('bnBlob'), p + ' ' + s.length) }
  const src = grab(/const CVU=\{\};[^\n]*/) + '\n' + grab(/async function cvBm\([^\n]*/), log = [];
  const mk = env => load(src, ['cvU', 'cvBm', 'CVU'], { dbg: (t, e) => log.push(t), bnBlob: async () => ({ arrayBuffer: async () => 'png' }), createImageBitmap: undefined, ...env });
  let W = mk({ createImageBitmap: async c => 'bm:' + c.id });
  const u1 = W.cvU('wx', { id: 1 }), u2 = W.cvU('wx', { id: 2 }); assert.notEqual(u1, u2); assert.match(u2, /^cvu:\/\/wx\?\d+$/); assert.equal(W.CVU.wx.id, 2);
  assert.equal(await W.cvBm({ id: 3 }), 'bm:3'); assert.equal(await W.cvBm({ id: 4, transferToImageBitmap: () => 'tr' }), 'bm:4'); /* ภาพที่เก็บไว้ใช้ซ้ำ ห้ามโอนออก */
  assert.equal(await W.cvBm({ id: 5, transferToImageBitmap: () => 'tr' }, 1), 'tr'); assert.equal(await W.cvBm({ id: 6 }, 1), 'bm:6');
  W = mk({}); assert.equal(await W.cvBm({ id: 7 }), 'png'); assert.deepEqual(log, []);
  W = mk({ createImageBitmap: async () => { throw new Error('x') } }); assert.equal(await W.cvBm({ id: 8 }), 'png'); assert.deepEqual(log, ['cvBm']);
});

// ---------- งานตอนเปิดหน้า (24 ธ.ค. 69) ----------
test('nf จำตัวจัดรูปแบบไว้ใช้ซ้ำ: ข้อความเท่ากับ toLocaleString เดิมทุกค่า รวมค่าที่ไม่ใช่ตัวเลข', () => {
  const { nf } = load(grab(/const nf=[^\n]*/), ['nf']), old = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  for (const d of [undefined, 0, 1, 2, 4]) for (const x of [0, -0, 1, 999.5, 1000, 1234567.891, -1234.55, 0.05, 1e-7, 1e21, NaN, Infinity, -Infinity, '1234.5', '', true]) assert.equal(nf(x, d), old(x, d), String(x) + ' ทศนิยม ' + d);
  for (const x of [null, undefined]) assert.throws(() => nf(x), TypeError); /* เดิมก็โยนข้อผิดพลาด — ห้ามเงียบ */
});

test('แนวเขตสถานีฯ: คำนวณเมื่อเปิดชั้นครั้งแรก · ครั้งเดียวต่อ source · เปลี่ยนแผนที่ฐาน (source ใหม่) ใส่ข้อมูลให้ใหม่', () => {
  let src = null, n = 0; const mk = () => ({ got: [], setData(d) { this.got.push(d) } });
  const { respFill } = load(grab(/function respFill\(\)\{[^\n]*/), ['respFill'], { map: { getSource: k => (assert.equal(k, 'resp'), src) }, respSmooth: () => (n++, 'เส้นเรียบ') });
  respFill(); assert.equal(n, 0); /* สไตล์ยังไม่พร้อม = ไม่ล้ม */
  const a = src = mk(); respFill(); respFill(); assert.deepEqual(a.got, ['เส้นเรียบ']);
  const b = src = mk(); respFill(); assert.deepEqual(b.got, ['เส้นเรียบ']);
  assert.match(HTML, /if\(S\.resp\)respFill\(\);set\('resp-f',S\.resp\)/); /* apply() เรียกก่อนแสดงชั้น */
  assert.equal(HTML.split("map.addSource('resp',{type:'geojson',data:{type:'FeatureCollection',features:[]}})").length, 2);
});
