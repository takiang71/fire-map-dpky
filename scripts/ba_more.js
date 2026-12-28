// ต่อยอดภาพก่อน/หลังไฟ (28 ธ.ค. 69 ผู้ใช้สั่ง): ขยายกรอบไฟใหญ่ · ความรุนแรง · ภาพติดตามการฟื้นตัว · รอยที่ทับกับเหตุการณ์อื่น — ทำต่อจาก build_ba.js --area
// ใช้: node scripts/ba_more.js --grow <โฟลเดอร์พัก> [--only id,…]   ขยายกรอบเหตุการณ์ที่รอยชนขอบ (e.re) → ผลอยู่ในโฟลเดอร์พัก รอดูภาพก่อน
//      node scripts/ba_more.js --accept <โฟลเดอร์พัก> --only id,…    รับเหตุการณ์ที่ดูแล้วเข้า data/ba
//      node scripts/ba_more.js --more [--only id,…] [--max 40] [--budget นาที]   ความรุนแรง + ภาพ 1/3/12 เดือน (ทำต่อจากที่ค้าง)
//      node scripts/ba_more.js --rel                                 เทียบรอยทับกันทุกเหตุการณ์ (ไม่ใช้เน็ต ทำหลังสุดเสมอ)
//  data/ba/more.json {id: {g:[โซน,X,Y] มุมซ้ายบน UTM, sv:[ไร่ 4 ระดับ], rc:{1:[วัน,%|null,1=มีเมฆบางส่วน]|0, 3:…, 12:…} (0 = ไม่มีภาพใส · ไม่มีคีย์ = ยังไม่ถึงเวลา),
//    own: ไร่หลังแบ่งส่วนที่นับซ้ำ, o:[[id,ไร่ทับ]…] ไฟอื่นที่รอยเดียวกันและช่วงภาพคาบเกี่ยว, h:[[id,ไร่ทับ]…] รอยเดิมที่เคยไหม้คนละช่วง}} · ภาพ <id>-s.png ระดับ · <id>-r1/r3/r12.jpg อินฟราเรด
const fs = require('fs'), os = require('os'), path = require('path');
const { CA, iso, win, search, bmp, st, place, pairOf, jpegs } = require('./lib/bas2'), { llToUTM } = require('./lib/tiff'), { palettePNG, readPNG } = require('./lib/png');
const { addOff, dayPick, BP, burnMask, edge, sevOf, refMask, recov, RECW, splitPx } = require('./lib/ba');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }, has = k => process.argv.includes(k);
const DIR = path.join(__dirname, '..', 'data', 'ba'), IDX = path.join(DIR, 'index.json'), MORE = path.join(DIR, 'more.json'), AREA = path.join(DIR, 'area.json');
const readJ = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { if (e.code === 'ENOENT') return d; throw e } };
const lines = o => '{' + Object.keys(o).sort().map(i => JSON.stringify(i) + ':' + JSON.stringify(o[i])).join(',\n') + '}\n';
const ONLY = arg('--only') ? new Set(arg('--only').split(',')) : null, TODAY = arg('--today') ? Date.parse(arg('--today') + 'T00:00:00Z') / 864e5 : Math.floor(Date.now() / 864e5), T0 = Date.now(), BUD = +arg('--budget', 1e6) * 6e4, PAR = +arg('--par', 6);
const dayOf = s => Math.floor(Date.parse(s.slice(0, 10) + 'T00:00:00Z') / 864e5), OKC = [2, 4, 5, 7], BAD = [3, 8, 9, 10];
async function pool(L, f) { let i = 0; await Promise.all(Array.from({ length: PAR }, async () => { while (i < L.length && Date.now() - T0 < BUD) { const e = L[i++]; try { await f(e) } catch (x) { console.log('✗', e.id, x.message) } } })) }
const offOf = async (s, p, M) => s.off != null ? s.off : s.off = s.v0 ? addOff(s, (await win(s.a.red.href, p.X, p.Y, M)).v) : 0;
/* NBR 20 ม. + เมฆ/เงา/น้ำ = NaN · fog = ตรวจหมอกจากแถบน้ำเงินด้วย (เกณฑ์เดียวกับ build_ba.js --area) */
async function nbr(s, p, M, fog = true) {
  const [sc, ni, sw, bl] = await Promise.all(['scl', 'nir08', 'swir22', ...(fog ? ['blue'] : [])].map(q => win(s.a[q].href, p.X, p.Y, M))), off = await offOf(s, p, M), n = sc.n, o = new Float32Array(n * n);
  const hz = i => { if (!bl) return false; const x = i % n, y = (i - x) / n, N2 = bl.n; let t = 0; for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) t += bl.v[(2 * y + a) * N2 + 2 * x + b] + off; return t / 4 > 2200 };
  for (let i = 0; i < n * n; i++) { if (!OKC.includes(sc.v[i]) || !ni.v[i] || !sw.v[i] || hz(i)) { o[i] = NaN; continue } const N = (ni.v[i] + off - 1000) / 1e4, W = (sw.v[i] + off - 1000) / 1e4; o[i] = N + W > 0 ? (N - W) / (N + W) : NaN }
  return { o, n, nd: sc.v.reduce((c, v) => c + !v, 0) / n / n } }
/* ภาพ 10 ม. อินฟราเรด (+สีจริง) ยืดสีชุดเดียวกับ build_ba.js */
async function pics(s, p, M, out, col) {
  const off = await offOf(s, p, M), Z = {}; await Promise.all(['red', 'nir08', 'swir22', ...(col ? ['green', 'blue'] : [])].map(async q => { Z[q] = await win(s.a[q].href, p.X, p.Y, M); if (off) Z[q].v = Z[q].v.map(v => v ? v + off : v) }));
  const n = Z.red.n, n2 = Z.nir08.n, h = i => ((i - i % n) / n >> 1) * n2 + (i % n >> 1);
  bmp(out + 'i.bmp', n, i => [st(Z.swir22.v[h(i)], .4, .8), st(Z.nir08.v[h(i)], .45, .8), st(Z.red.v[i], .28, .8)]);
  if (col) bmp(out + 'c.bmp', n, i => [st(Z.red.v[i], .28, .65), st(Z.green.v[i], .28, .65), st(Z.blue.v[i], .28, .65)]) }
const xyOf = (p, M) => (la, lo) => { const u = llToUTM(lo, la, p.z); return [+((u[0] - p.X) / M * 100).toFixed(1), +((p.Y - u[1]) / M * 100).toFixed(1)] };
const outPNG = (f, n, m) => fs.writeFileSync(f, palettePNG(n, n, edge(m, n), ['#000000', '#00e5ff', '#00e5ff'], [0, 60, 255]));

async function grow(I, OUT) {
  fs.mkdirSync(OUT, { recursive: true }); const F = path.join(OUT, 'grow.json'), R = readJ(F, {}), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bag-')), L = I.ev.filter(e => ONLY ? ONLY.has(e.id) : e.ra > 0 && e.re && !R[e.id]);
  console.log('ขยายกรอบ', L.length);
  await pool(L, async e => {
    let M = e.m, best;
    for (let t = 0; t < 5; t++) {
      let m2 = Math.min(16000, Math.ceil(M * 1.6 / 40) * 40); if (m2 <= M) break;
      let p = await pairOf(e, m2); if (!p) throw Error('หาภาพคู่เดิมไม่พบ');
      let lim = 0; if (p.m < 0) { m2 = Math.floor((m2 + 2 * p.m) / 40) * 40; lim = 1; if (m2 <= M * 1.05) break; p = await pairOf(e, m2) }   /* ชนขอบไทล์ดาวเทียม → กว้างสุดเท่าที่ไทล์มี */
      const [A, B] = await Promise.all([nbr(p.a, p, m2), nbr(p.b, p, m2)]); if (Math.max(A.nd, B.nd) > .02) break;
      const n = A.n, xy = xyOf(p, m2), r = burnMask(n, A.o, B.o, e.p.map(q => xy(q[2], q[3]).map(v => v / 100 * n)), BP);
      let ed = 0; for (let i = 0; i < n; i++) ed += r.m[i] + r.m[(n - 1) * n + i] + r.m[i * n] + r.m[i * n + n - 1];
      best = { p, M: m2, r, n, ed, xy }; M = m2; if (!ed || lim) break }
    if (!best) { R[e.id] = null; console.log('–', e.id, 'ขยายไม่ได้ (ชนขอบไทล์)'); return }
    const { p, r, n, ed, xy } = best; await pics(p.a, p, M, path.join(TMP, e.id + '-a'), 1); await pics(p.b, p, M, path.join(TMP, e.id + '-b'), 1); outPNG(path.join(OUT, e.id + '-m.png'), n, r.m);
    R[e.id] = { m: M, p: e.p.map(q => xy(q[2], q[3])), ar: [Math.round(r.c / 4), r.c, +r.v.toFixed(2), ed ? 1 : 0] }; console.log('✓', e.id, e.ra + ' → ' + R[e.id].ar[0] + ' ไร่', e.m + ' → ' + M + ' ม.', ed ? 'ยังชนขอบ' : '') });
  jpegs(TMP, OUT); fs.rmSync(TMP, { recursive: true }); fs.writeFileSync(F, lines(R)) }
function accept(I, OUT) {
  const R = readJ(path.join(OUT, 'grow.json')), A = readJ(AREA); for (const id of ONLY) { const g = R[id], e = I.ev.find(e => e.id === id); if (!g || !e) throw Error(id);
    for (const k of ['ai.jpg', 'ac.jpg', 'bi.jpg', 'bc.jpg', 'm.png']) fs.copyFileSync(path.join(OUT, id + '-' + k), path.join(DIR, id + '-' + k));
    e.m = g.m; e.p.forEach((q, i) => { q[5] = g.p[i][0]; q[6] = g.p[i][1] }); A[id] = g.ar }
  fs.writeFileSync(AREA, lines(A)); fs.writeFileSync(IDX, JSON.stringify(I)); console.log('รับ', ONLY.size, '→ รัน build_ba.js --meta ต่อ') }

const SEV = ['#000000', '#ffe45c', '#ff9f1c', '#e4262c', '#7a0f7d'];
async function more(I) {
  const R = readJ(MORE, {}), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bam-')); let k = 0;
  const due = (e, x) => RECW.filter(([m, , a]) => !(x.rc && m in x.rc) && TODAY >= dayOf(e.d1) + a);
  const L = I.ev.filter(e => e.ra > 0 && (ONLY ? ONLY.has(e.id) : !R[e.id] || due(e, R[e.id]).length)).slice(0, +arg('--max', 1e6)); console.log('ความรุนแรง/ฟื้นตัว', L.length);
  await pool(L, async e => {
    const x = R[e.id] || {}, M = e.m, p = await pairOf(e); if (!p) throw Error('หาภาพคู่เดิมไม่พบ');
    const im = readPNG(fs.readFileSync(path.join(DIR, e.id + '-m.png'))), n = im.w, m = Uint8Array.from({ length: n * n }, (_, i) => im.rgba[i * 4 + 3] ? 1 : 0); if (n !== M / 20) throw Error('ขนาดรอยไม่ตรงกรอบ');
    const [A, B] = await Promise.all([nbr(p.a, p, M), nbr(p.b, p, M)]); x.g = [p.z, p.X, p.Y];
    if (!x.sv) { const v = new Uint8Array(n * n), c = [0, 0, 0, 0]; for (let i = 0; i < n * n; i++) if (m[i]) { const s = sevOf(A.o[i] - B.o[i]); v[i] = s; c[s - 1]++ } x.sv = c.map(v => Math.round(v / 4)); fs.writeFileSync(path.join(DIR, e.id + '-s.png'), palettePNG(n, n, v, SEV, [0, 205, 205, 205, 205])) }
    x.rc = x.rc || {}; const ref = refMask(n, m, A.o, B.o), d1 = dayOf(e.d1), W = due(e, x);
    if (W.length) { const S = []; for (const [, , a, b] of W) for (const c of ['sentinel-2-c1-l2a', 'sentinel-2-l2a']) S.push(...await search(e.c, d1 + a, Math.min(d1 + b, TODAY), c));
      const G = dayPick(S).filter(s => s.g === p.q);
      for (const [mo, tg, a, b] of W) {
        const C = G.filter(s => s.d >= d1 + a && s.d <= d1 + b && s.d > dayOf(e.b) && s.cc < 85 && s.d !== (x.rc[1] || [])[3]).sort((u, v) => Math.abs(u.d - d1 - tg) - Math.abs(v.d - d1 - tg)); let ok, soft;
        for (const s of C) { let w; try { w = await win(s.a.scl.href, p.X, p.Y, M) } catch (_) { continue } let c = 0, nd = 0, cc = 0, ct = 0; for (let i = 0; i < w.v.length; i++) { const t = w.v[i], bad = BAD.includes(t); c += bad; nd += !t; if (m[i]) { ct++; cc += bad || !t } }
          c /= w.v.length; nd /= w.v.length; cc /= ct || 1; if (nd > .02 || c >= .35 || cc >= .2) continue;
          if (s.v0) { const f = await win(s.a.blue.href, p.X, p.Y, M), off = await offOf(s, p, M); let z = 0; for (const t of f.v) z += t + off > 2200; if (z / f.v.length > .35) continue; if (z / f.v.length > .1) { soft = soft || s; continue } }
          if (c < .1 && cc < .05) { ok = s; break } soft = soft || s }
        const s = ok || (TODAY > d1 + b ? soft : null); if (!s) { if (TODAY > d1 + b) x.rc[mo] = 0; continue }
        const T = await nbr(s, p, M); await pics(s, p, M, path.join(TMP, e.id + '-r' + mo)); x.rc[mo] = [iso(s.d), recov(m, ref, A.o, B.o, T.o), ok ? 0 : 1] } }
    R[e.id] = x; k++; console.log('✓', e.id, x.sv.join('/'), JSON.stringify(x.rc)) });
  /* <id>-r1i.bmp → <id>-r1.jpg */
  for (const f of fs.readdirSync(TMP)) fs.renameSync(path.join(TMP, f), path.join(TMP, f.replace(/i\.bmp$/, '.bmp'))); jpegs(TMP, DIR, 78); fs.rmSync(TMP, { recursive: true });
  const o = Object.assign(readJ(MORE, {}), Object.fromEntries(L.filter(e => R[e.id]).map(e => [e.id, R[e.id]]))); fs.writeFileSync(MORE, lines(o)); console.log('เสร็จ', k, 'เหลือ', L.length - k, ((Date.now() - T0) / 6e4).toFixed(1) + ' นาที') }

/* รอยทับ: แปลงพิกเซล 20 ม. ของทุกเหตุการณ์เป็นคีย์กริดร่วม (โซน 48 → พิกัดเมตรเทียบโซน 47 ด้วยแอฟฟินต่อเหตุการณ์ คลาด < 1 พิกเซลในกรอบ ≤16 กม.) */
function rel(I) {
  const R = readJ(MORE, {}), E = I.ev.filter(e => e.ra > 0 && R[e.id] && R[e.id].g), X = E.map(e => {
    const im = readPNG(fs.readFileSync(path.join(DIR, e.id + '-m.png'))), n = im.w, g = R[e.id].g, u0 = llToUTM(e.c[1], e.c[0], g[0]), h = .02, U = (la, lo) => llToUTM(lo, la, 47), c = U(e.c[0], e.c[1]);
    let f = (x, y) => [x, y]; if (g[0] !== 47) { const a = (la, lo) => { const p = llToUTM(lo, la, g[0]), q = U(la, lo); return [p[0] - u0[0], p[1] - u0[1], q[0] - c[0], q[1] - c[1]] }, p = a(e.c[0], e.c[1] + h), q = a(e.c[0] + h, e.c[1]), D = p[0] * q[1] - q[0] * p[1];
      f = (x, y) => { const dx = x - u0[0], dy = y - u0[1], s = (dx * q[1] - q[0] * dy) / D, t = (p[0] * dy - dx * p[1]) / D; return [c[0] + s * p[2] + t * q[2], c[1] + s * p[3] + t * q[3]] } }
    const px = []; for (let i = 0; i < n * n; i++) if (im.rgba[i * 4 + 3]) { const x = i % n, y = (i - x) / n, q = f(g[1] + x * 20 + 10, g[2] - y * 20 - 10); px.push([Math.floor(q[0] / 20) * 1e6 + Math.floor(q[1] / 20), q[0], q[1]]) }
    return { id: e.id, e, px, key: new Set(px.map(p => p[0])), pts: e.p.map(p => U(p[2], p[3])), c, r: e.m / 2 } });
  const cut = X.map(() => []), ov = (a, b) => a.e.a < b.e.b && b.e.a < a.e.b; for (const e of E) { delete R[e.id].o; delete R[e.id].h; delete R[e.id].own }
  const pr = X.map((_, i) => i), fd = i => pr[i] === i ? i : pr[i] = fd(pr[i]);
  for (let i = 0; i < X.length; i++) for (let j = i + 1; j < X.length; j++) { const a = X[i], b = X[j]; if (Math.abs(a.c[0] - b.c[0]) > a.r + b.r || Math.abs(a.c[1] - b.c[1]) > a.r + b.r) continue;
    let k = 0; const [s, t] = a.key.size < b.key.size ? [a, b] : [b, a]; for (const v of s.key) if (t.key.has(v)) k++; const rai = Math.round(k / 4); if (rai < 2) continue;
    const f = ov(a, b) ? 'o' : 'h'; (R[a.id][f] = R[a.id][f] || []).push([b.id, rai]); (R[b.id][f] = R[b.id][f] || []).push([a.id, rai]); if (f === 'o') pr[fd(i)] = fd(j) }
  const G = {}; X.forEach((x, i) => (G[fd(i)] = G[fd(i)] || []).push(x)); let dup = 0;
  for (const g of Object.values(G)) if (g.length > 1) { const s = splitPx(g); for (const x of g) if (R[x.id].o) { R[x.id].own = Math.round(s.own[x.id] / 4); dup += x.e.ra - R[x.id].own } }
  for (const e of E) for (const f of ['o', 'h']) if (R[e.id][f]) R[e.id][f].sort((a, b) => b[1] - a[1]);
  const ids = new Set(E.map(e => e.id)); for (const k in R) if (!ids.has(k)) delete R[k]; fs.writeFileSync(MORE, lines(R));
  console.log('รอยทับช่วงเดียวกัน', E.filter(e => R[e.id].o).length, '· นับซ้ำ', dup, 'ไร่ จาก', E.reduce((s, e) => s + e.ra, 0), '· ไหม้ซ้ำรอยเดิมคนละช่วง', E.filter(e => R[e.id].h).length) }

(async () => { fs.mkdirSync(CA, { recursive: true }); const I = readJ(IDX); if (has('--grow')) await grow(I, arg('--grow')); else if (has('--accept')) accept(I, arg('--accept')); else if (has('--more')) await more(I); else if (has('--rel')) rel(I); else console.log('ดูวิธีใช้ในหัวไฟล์') })().catch(e => { console.error(e); process.exit(1) });
