// scripts/lib/fxrows.js (การดับไฟป่าในรายงานประจำเดือน) ต้องได้แถวเดียวกับหน้าเว็บ — รันโค้ดจริงใน index.html (ตัวอ่าน fxdata, dfXT, vfXT, xXT) เทียบทีละแถว
const test = require('node:test'), assert = require('node:assert/strict');
const { grab, load, HTML } = require('./helpers.cjs');
const FX = require('../scripts/lib/fxrows');
const X = JSON.parse(grab(/<script type="application\/json" id="fxdata">([\s\S]*?)<\/script>/).split('<\\/').join('</'));
const day = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5, ms = (y, m, d, h) => Date.UTC(y, m - 1, d, h - 7);

// หน้าเว็บ: XT หลังเติมแบบรับแจ้งเหตุ + บันทึกผ่านเว็บ
function page(df, rep) {
  const src = [grab(/(const XD=\{pv:[\s\S]*?console\.warn\('อ่าน fxdata ไม่ได้',err\)\}\}\)\(\);)/), grab(/(const DYR=\/ดงใหญ่\/,dyAS=[^\n]*?DYR\.test\(st\|\|''\)\))/) + ';', grab(/(const xXT=r=>[^\n]*?)(?:,XB=)/) + ';',
    grab(/(const vfLL=r=>[^\n]*?null;)/), grab(/(const FDRP=\[\[[\s\S]*?\]\];\nconst fdRpF=[^\n]*)/), grab(/(function xtNear\([\s\S]*?)\n\/\* ---- การ์ดในแท็บการดับไฟ/), grab(/(function dfXT\(\)\{[\s\S]*?)\n\/\* ที่มาในป๊อปอัป/)].join('\n');
  const env = { document: { getElementById: id => id === 'fxdata' ? { textContent: JSON.stringify(X) } : null }, HD: [], S: { xdy: true }, DNF: { L: df, fys: null, n: 0 }, VF: { L: rep.slice().sort((a, b) => a.c - b.c) },
    ymd: d => { const x = new Date(d * 864e5); return [x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()] }, utm: () => ({ E: 0, N: 0 }), sbOf: () => 'x', geoAt: () => null, srcUpd: () => {}, dbg: (n, e) => { throw e }, window: {} };
  const P = load(src, ['XT', 'XD', 'dfXT', 'xXT'], env); P.dfXT();
  const D = P.XD; return P.XT.map(r => ({ src: r.vf ? 'vf' : r.df ? 'df' : 'xl', d: r.d, t: r.t, la: r.la, lo: r.lo, xy: r.xy, tm: D.tm[r.tm], ar: D.ar[r.ar], st: D.st[r.st], fr: D.fr[r.fr], rai: r.rai, cs: D.cs[r.cs], rp: D.rp[r.rp], fy: r.fy, dy: !P.xXT(r) }));
}
const TL = 'อุทยานแห่งชาติทับลาน', DY = 'เขตรักษาพันธุ์สัตว์ป่าดงใหญ่', d9 = day(2026, 12, 9), x0 = X.r.find(r => r[4] === 0);
const DF = [
  { d: d9, fy: 2570, t: 1430, la: 14.1, lo: 101.9, xy: 0, pv: 'ปราจีนบุรี', am: 'นาดี', tm: 'บุพราหมณ์', ar: TL, st: 'สถานีควบคุมไฟป่าปราจีนบุรี', rai: 125, cs: 'เผาไร่', rp: 'ดาวเทียม (Hotspot)', fr: TL },
  { d: d9, fy: 2570, t: 900, la: 14.3, lo: 102.5, xy: 0, ar: TL, st: 'สถานีควบคุมไฟป่าทับลาน', rai: 3, fr: TL },                              /* ซ้ำกับบันทึกเว็บ a */
  { d: d9, fy: 2570, t: 900, la: 14.25, lo: 102.75, xy: 0, ar: DY, st: 'สถานีควบคุมไฟป่าดงใหญ่', rai: 7, fr: DY },
  { d: d9, fy: 2570, t: -1, la: 0, lo: 0, xy: 2, ar: 'ไม่ทราบ (พิกัดใช้ไม่ได้)', st: 'ไม่ระบุ', rai: 2, fr: DY },                                  /* พิกัดใช้ไม่ได้ ดูพื้นที่ป่าตามรายงาน */
  { d: day(2026, 3, 1), fy: 2569, t: 800, la: 14.1, lo: 101.9, xy: 0, ar: TL, rai: 9 }];                                                    /* ปีงบที่มี Excel = ไม่เติม */
const REP = [
  { id: 'b', c: 20, res: 'out', hk: 'h1', hs: { t: ms(2026, 12, 20, 13), la: 14.4, lo: 102.1 }, rai: 4, rp: 81, cs: 2, ar: TL, st: 'ไม่มี', ag: TL, tm: 'ครบุรีใต้|ครบุรี|นครราชสีมา', fy: 2570 },
  { id: 'b2', c: 30, res: 'fire', hk: 'h1', hs: { t: ms(2026, 12, 20, 13), la: 14.4, lo: 102.1 }, rai: 4, rp: 81, cs: 2, ar: TL, fy: 2570 },      /* จุดความร้อนเดียวกัน */
  { id: 'a', c: 10, res: 'out', hk: null, hs: null, tn: ms(2026, 12, 9, 10), pos: [102.5, 14.301, 0], rai: 5, rp: 90, cs: null, csx: 'ฟ้าผ่า', ar: TL, st: 'สถานีควบคุมไฟป่าทับลาน', tm: '', fy: 2570 },
  { id: 'n', c: 40, res: 'none', tn: ms(2026, 12, 9, 14), pos: [101.9, 14.1, 0], rai: 0, rp: 81, ar: TL, fy: 2570 },                            /* ไม่พบไฟ = ไม่นับ */
  { id: 'd', c: 50, res: 'plan', tn: ms(2026, 12, 11, 23), pos: [102.8, 14.25, 0], rai: 1, rp: 3, cs: 1, ar: 'นอกพื้นที่อนุรักษ์', ag: 'สถานีควบคุมไฟป่าดงใหญ่', fy: 2570 },
  { id: 'x', c: 60, res: 'out', tn: x0[0] * 864e5, pos: [x0[3] / 1e5, x0[2] / 1e5, 0], rai: 1, rp: 81, ar: TL, fy: 2564 }];                      /* ซ้ำกับ Excel อส. */

test('แถวตรงกับหน้าเว็บทุกช่อง (Excel อส. + แบบรับแจ้งเหตุ + บันทึกผ่านเว็บ · ตัดซ้ำ · เปลี่ยนชื่อสถานีฯ · ธงดงใหญ่)', () => {
  const P = page(DF, REP), F = FX.rows(X, DF, REP);
  assert.equal(P.filter(r => r.src === 'df').length, 3); assert.equal(P.filter(r => r.src === 'vf').length, 3); assert.equal(P.filter(r => r.src !== 'xl' && r.dy).length, 3);
  assert.deepEqual(F, P);
});
test('บันทึกจากกลุ่ม LINE (1 ม.ค. 70): มีในแบบรับแจ้งเหตุแล้ว = ใช้แถวกรมฯ · ไม่มี = ขึ้นเว็บ · ผู้ตรวจยืนยันคนละเหตุ = นับทั้งคู่ · 1 ต่อ 1 · หน้าเว็บ = รายงานเดือน', () => {
  const N = 'จากรายงานกลุ่ม LINE 9 ธ.ค. 69 10:00 น.', V = (id, c, la, lo, o) => ({ id, c, res: 'out', hk: null, hs: null, tn: ms(2026, 12, 9, 10), pos: [lo, la, 0], rai: 1, rp: 81, ar: TL, tm: '', fy: 2570, note: N, ...o });
  const df = [{ ...DF[1] }], go = rep => { const P = page(df, rep), F = FX.rows(X, df, rep); assert.deepEqual(F, P); return P.filter(r => r.src !== 'xl').map(r => r.src + r.rai).sort().join() };
  assert.equal(go([V('a', 1, 14.301, 102.5)]), 'df3', 'ซ้ำ = เหลือแถวกรมฯ'); assert.equal(go([V('a', 1, 14.301, 102.5, { note: '' })]), 'vf1', 'กรอกบนเว็บ = ใช้ของเว็บตามเดิม');
  assert.equal(go([V('a', 1, 14.2, 102.3)]), 'df3,vf1', 'ไม่มีในกรมฯ = ขึ้นเว็บ'); assert.equal(go([V('a', 1, 14.301, 102.5, { note: N + ' · คนละเหตุกับระบบกรมฯ' })]), 'df3,vf1', 'คนละเหตุ');
  assert.equal(go([V('a', 1, 14.307, 102.5, { rai: 8 }), V('b', 2, 14.3005, 102.5)]), 'df3,vf8', '1 ต่อ 1 เลือกตัวใกล้สุด อีกเหตุยังนับ');
  const h = { hk: 'hz', hs: { t: ms(2026, 12, 9, 10), la: 14.301, lo: 102.5 } }; assert.equal(go([V('a', 1, 0, 0, h), V('b', 2, 0, 0, h)]), 'df3', 'จุดความร้อนเดียวกันบันทึกสองครั้ง = ไม่เหลือค้าง');
  const e = { tn: x0[0] * 864e5, pos: [x0[3] / 1e5, x0[2] / 1e5, 0], fy: 2564, rai: 77 }, q = n => page([], [V('a', 1, 0, 0, { ...e, note: n })]).filter(r => r.src === 'vf').length; assert.deepEqual([q(N), q(N + ' · คนละเหตุกับระบบกรมฯ')], [0, 1]);
});
test('ไม่มีข้อมูลจากเว็บ (null) = เหลือแถว Excel อส.', () => { assert.equal(FX.rows(X, null, null).length, X.r.length) });
test('รหัสช่องทางรับแจ้งตรงกับ FDRP ในหน้าเว็บ', () => {
  const L = load(grab(/(const FDRP=\[\[[\s\S]*?\]\];)/, HTML), ['FDRP']).FDRP;
  assert.deepEqual(FX.RPF, Object.fromEntries(L.map(x => [x[0], x[2]])));
});
