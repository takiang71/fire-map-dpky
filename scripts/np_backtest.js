// ตรวจย้อนหลังแท็บ NP (บริเวณที่มักเกิดไฟ / โอกาสพบไฟวันถัดไป) — รันมือ: node scripts/np_backtest.js [--test 2566,2567,2568,2569] [--json]
//  ใช้ฟังก์ชัน NP-LIB ชุดเดียวกับหน้าเว็บ (ดึงจาก index.html) + จุดทุกดาวเทียมใน adata · ไม่รวมดงใหญ่ (กติกา dyAS)
//  zn: จัดอันดับช่อง 2 กม. จากปีงบก่อนปีทดสอบเท่านั้น แล้วนับ ช่อง-วัน ที่มีไฟจริงซึ่งอยู่ใน 50/100/200 ช่องแรกของเดือนนั้น (ไฟใหม่ = ไม่มีจุดใน 2 กม. ช่วง 7 วันก่อน)
//  nd: กองไฟของแต่ละวัน (ลูกโซ่ 1 กม.) มีจุดใหม่ใน 2 กม. ในวันถัดมาหรือไม่ แยกตามระดับ
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const lib = vm.runInThisContext('(()=>{' + html.slice(html.indexOf('/*NP-LIB-BEGIN*/'), html.indexOf('/*NP-LIB-END*/')) + ';return{npRank,npCe,npMo,npFy,npKm,npClus,npLv,npNear,NPN}})()');
const block = id => { const i = html.indexOf('id="' + id + '"'), a = html.indexOf('>', i) + 1; return JSON.parse(html.slice(a, html.indexOf('</script>', a))) };
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] };
const DY = /ดงใหญ่/, dyAS = (ar, st) => DY.test(ar || '') || ((!ar || ar === 'นอกพื้นที่อนุรักษ์') && DY.test(st || ''));
const D = block('adata'), geo = block('geo');
const R = D.r.map(r => ({ d: r[0], la: r[2] / 1e5, lo: r[3] / 1e5, ar: D.ar[r[9]], st: D.st[r[10]] })).filter(r => !dyAS(r.ar, r.st));
const polys = []; for (const k of ['cons', 'resp']) for (const f of geo[k].features) { if (DY.test(JSON.stringify(f.properties))) continue; const g = f.geometry; for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) polys.push(p) }
const inR = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c };
const ins = (x, y) => polys.some(p => inR(x, y, p[0]) && !p.slice(1).some(h => inR(x, y, h)));
const by = new Map(); R.forEach(r => by.has(r.d) ? by.get(r.d).push(r) : by.set(r.d, [r]));
const pct = (a, b) => b ? Math.round(a / b * 100) : null, out = { zn: {}, nd: {} };
for (const T of (arg('--test') || '2566,2567,2568,2569').split(',').map(Number)) {
  const P = R.filter(r => lib.npFy(r.d) < T), K = {}, ev = new Map();
  R.filter(r => lib.npFy(r.d) === T).forEach(r => ev.set(lib.npCe(r) + '|' + r.d, r));
  const E = [...ev.values()], rk = m => K[m] || (K[m] = new Map(lib.npRank(P, m, ins, lib.NPN[2]).map((c, i) => [c.k, i])));
  const N = E.filter(r => { for (let d = 1; d <= 7; d++) if (lib.npNear(r, by.get(r.d - d) || [], 2)) return false; return true });
  const f = E => lib.NPN.map(n => pct(E.filter(r => { const i = rk(lib.npMo(r.d)).get(lib.npCe(r)); return i != null && i < n }).length, E.length));
  out.zn[T] = { n: E.length, all: f(E), nNew: N.length, new: f(N) };
}
for (const [d, A] of by) { const F = lib.npFy(d), X = by.get(d + 1) || [], o = out.nd[F] = out.nd[F] || { 1: [0, 0], 2: [0, 0], 3: [0, 0] }; for (const C of lib.npClus(A)) { const v = o[lib.npLv(C.length)]; v[1]++; if (X.some(p => lib.npNear(p, C, 2))) v[0]++ } }
if (process.argv.includes('--json')) console.log(JSON.stringify(out)); else {
  console.log('บริเวณที่มักเกิดไฟ: % ของช่อง-วันที่มีไฟจริงซึ่งอยู่ใน 50/100/200 ช่องแรก'); for (const T in out.zn) { const z = out.zn[T]; console.log(`  ปีงบ ${T}: ทุกไฟ (${z.n}) ${z.all.join('/')} · ไฟใหม่ (${z.nNew}) ${z.new.join('/')}`) }
  console.log('โอกาสพบไฟวันถัดไป: กองที่มีจุดใหม่ใน 2 กม. วันถัดมา / กองทั้งหมด (ต่ำ 1–3 · กลาง 4–9 · สูง 10+)'); const S = { 1: [0, 0], 2: [0, 0], 3: [0, 0] };
  for (const F of Object.keys(out.nd).sort()) { const o = out.nd[F]; console.log(`  ปีงบ ${F}: ` + [1, 2, 3].map(v => o[v].join('/')).join(' · ')); for (const v of [1, 2, 3]) { S[v][0] += o[v][0]; S[v][1] += o[v][1] } }
  console.log('  รวม: ' + [1, 2, 3].map(v => S[v].join('/') + ' = ' + pct(...S[v]) + '%').join(' · '));
}
