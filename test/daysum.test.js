// กล่องสรุปวันนี้ (DW, 30 ธ.ค. 69): scripts/lib/daysum.js + ข้อความในบล็อก lz-dw
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const { HTML } = require('./helpers.cjs');
const D = require('../scripts/lib/daysum');
const T = d => Array.from({ length: 24 }, (_, i) => `${d}T${String(i).padStart(2, '0')}:00`);
const pt = (time, o) => ({ time, ...Object.fromEntries(['t', 'h', 'g', 'r'].map(k => [k, time.map((_, i) => o[k](i))])) });

test('points: จุดในแนวเขตครบทุกพื้นที่ ไม่เกิน 100 จุด (โควตา Open-Meteo)', () => {
  const P = D.points(), n = new Set(P.map(p => p[2]));
  for (const k of ['เขาใหญ่', 'ทับลาน', 'ปางสีดา', 'ตาพระยา', 'ดงใหญ่']) assert.ok(n.has(k), k);
  assert.ok(P.length >= 40 && P.length <= 100, String(P.length));
});

test('dayStats: เฉลี่ยของค่าสุดรายจุด + จุดที่แย่ที่สุด + ช่วงแห้งสุด 3 ชม. · วันไม่ครบ 24 ชม. ถูกข้าม', () => {
  const time = [...T('2026-12-30'), ...T('2026-12-31').slice(0, 10)], P = [[1, 1, 'ก'], [1, 2, 'ข']];
  const h = i => 90 - (i >= 11 && i <= 14 ? 50 : 0);
  const R = D.dayStats(P, [pt(time, { t: i => i === 13 ? 30 : 20, h, g: () => 10, r: () => 0 }), pt(time, { t: i => i === 14 ? 34 : 20, h: i => h(i) - 4, g: () => 21, r: i => i === 3 ? 1.5 : 0 })]);
  assert.equal(R.length, 1);
  assert.deepEqual(R[0], { d: '2026-12-30', t: { m: 32, x: 34, p: 'ข' }, h: { m: 38, x: 36, p: 'ข' }, g: { m: 15.5, x: 21, p: 'ข' }, r: { m: .8, x: 1.5, p: 'ข' }, dry: [11, 14] });
});

test('dayStats: ค่าหายเกิน 1 ใน 5 ของจุด = ไม่แสดงค่านั้น (ไม่เฉลี่ยจากที่เหลือ)', () => {
  const time = T('2026-12-30'), ok = { t: () => 30, h: () => 50, g: () => 10, r: () => 0 };
  const [o] = D.dayStats([[1, 1, 'ก'], [1, 2, 'ข']], [pt(time, ok), pt(time, { ...ok, g: i => i === 5 ? null : 10 })]);
  assert.equal(o.g, undefined); assert.equal(o.t.m, 30);
});

test('vrBest: ค่าสดครบวัน > ค่าเก็บที่เริ่มเช้ากว่า > ค่าสดไม่ครบวัน · ไม่มีค่าสด (หลัง 19:00 น.) = ค่าเก็บ', () => {
  const a = { m: 1, f: 0, part: false }, b = { m: 2, f: 9, part: true }, c = { m: 3, f: 5, part: true };
  assert.equal(D.vrBest(a, b), a); assert.equal(D.vrBest(b, a), a); assert.equal(D.vrBest(b, c), c); assert.equal(D.vrBest(c, b), c); assert.equal(D.vrBest(null, a), a); assert.equal(D.vrBest(null, null), null);
});

test('daySummary: วันตามเวลาไทย · ตำบลระดับสูงสุด · CDD เก่ากว่า 4 วัน/ไฟล์หาย = ไม่มีช่อง ไม่ล้ม', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-')); fs.mkdirSync(path.join(dir, 'cdd'));
  try {
    const now = Date.parse('2026-12-29T18:00:00Z'); /* 01:00 น. 30 ธ.ค. เวลาไทย */
    assert.deepEqual(D.daySummary(now, {}, dir).days.map(x => x.d), ['2026-12-30', '2026-12-31', '2027-01-01']);
    fs.writeFileSync(path.join(dir, 'cdd', 'index.json'), JSON.stringify({ last: '2026-12-28', st: { '2026-12-28': [[30, 60]] } }));
    const o = D.daySummary(now, { fwi: { days: [{ d: '2026-12-30', c: 2, sh: [0, 0, 1, 0], ffmc: { c: 2 } }] }, risk: { days: [{ d: '2026-12-30', tm: [['ก|ข|ค', 0, 0, 2, 1], ['ง|จ|ฉ', 0, 0, 4, 9]] }] } }, dir);
    assert.deepEqual(o.days[0], { d: '2026-12-30', fwi: { c: 2, ff: 2, sh: 100 }, rk: { t: 'ง', a: 'จ', l: 4 } }); assert.deepEqual(o.cdd, { d: '2026-12-28', n: 30 });
    assert.equal(D.daySummary(now + 5 * 864e5, {}, dir).cdd, undefined);
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
});

test('pmNear: เฉลี่ยเฉพาะสถานีในระยะ 55 กม. จากแนวเขต ค่าไม่เก่ากว่า 6 ชม. · สูงสุดพร้อมจังหวัด · ไม่ถึง 3 สถานี = ไม่มีค่า', () => {
  const now = Date.parse('2026-12-30T21:30:00+07:00'), s = (long, lat, value, areaTH, time = '21:00', date = '2026-12-30') => ({ long: String(long), lat: String(lat), areaTH, AQILast: { date, time, PM25: { value: String(value) } } });
  const A = [s(101.21, 14.2, 20, 'ต.ก อ.ข, นครนายก'), s(102.5, 13.69, 40, 'ต.ก อ.ข, สระแก้ว', '19:00'), s(102.1, 14.97, 61, 'ต.ก อ.ข, จ.นครราชสีมา'), s(101.6, 14.0, 99, 'ปราจีนบุรี', '18:00', '2026-12-25'), s(101.6, 14.0, -1, 'ปราจีนบุรี'), s(100.5, 13.75, 200, 'กรุงเทพฯ')];
  assert.deepEqual(D.pmNear({ stations: A }, now), { m: 40.3, x: 61, p: 'นครราชสีมา', n: 3, t: Date.parse('2026-12-30T21:00:00+07:00'), pv: [['นครราชสีมา', 61], ['สระแก้ว', 40], ['นครนายก', 20]] });
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'pmt-')), put = near => fs.writeFileSync(path.join(dir, 'air4thai.json'), JSON.stringify({ stations: [], near }));
  put(D.pmNear({ stations: A }, now)); const T = D.pmToday(now, dir); assert.deepEqual([T.near.m, T.c, T.pc, T.src.t], [40.3, 3, 3, Date.parse('2026-12-30T21:00:00+07:00')]);
  for (const late of [null, { m: 40, x: 61, p: 'ก', n: 3, t: now - 7 * 36e5, pv: [] }]) { put(late); const F = D.pmToday(now, dir); assert.ok(!F || !F.near && F.days, 'ไม่มี/เก่า = แบบจำลอง') }
  fs.rmSync(dir, { recursive: true, force: true });
  assert.equal(D.pmNear({ stations: A.slice(1) }, now), null); assert.equal(D.pmNear(null, now), null);
  assert.ok(D.boundKm(100.5, 13.75) > 60);
});

const code = /<script type="text\/x-lazy" id="lz-dw">([\s\S]*?)<\/script>/.exec(HTML)[1];
function view() { /* เฉพาะตัวแปลงข้อมูลเป็น HTML ของการ์ด/ป้าย */
  const a = code.indexOf('const DWI='), b = code.indexOf('function dwDraw()'), pick = (re, s = HTML) => re.exec(s)[0];
  const c = vm.createContext({ DW: { j: null }, S: {}, innerWidth: 1200, FWC: ['a', 'b', 'c', 'd'], FWTX: ['a', 'b', 'c', 'd'], FWN: ['ต่ำ', 'ปานกลาง', 'สูง', 'รุนแรง'], FWV: { FFMC: [0, 0, 0, ['ยาก', 'ปานกลาง', 'ง่าย', 'ง่ายมาก']] }, RISK: { LVN: ['ต่ำมาก', 'ต่ำ', 'ปานกลาง', 'สูง', 'สูงมาก'] }, VRC: [['', 'ไม่ดี'], ['', 'อ่อน']], PCD: [[15, 'ดีมาก', '#3BCCFF'], [25, 'ดี', '#92D050'], [75, 'เริ่มมีผลกระทบต่อสุขภาพ', '#FFA200']], pcdLv: v => v <= 15 ? 0 : v <= 25 ? 1 : 2, A4T_STALE: 216e5, vrCat: v => v >= 2000 ? 1 : 0, nf: (v, d = 0) => v.toFixed(d), thTime: () => '10:00', esc: s => String(s).replace(/</g, '&lt;'), Intl, Date });
  vm.runInContext(pick(/const DWN=\{[^}]*\};/, code) + code.slice(a, b) + ';this.card=dwCard;this.pill=dwPill', c); return c;
}
test('การ์ด/ป้าย: ไม่มีข้อมูล = ขึ้น "ไม่มีข้อมูล" ทุกแถว ไม่มี undefined/NaN', () => {
  const v = view();
  for (const D0 of [null, { d: 'x' }]) { const h = v.card(D0, null) + v.pill(D0); assert.doesNotMatch(h, /undefined|NaN|null/); assert.equal(h.split('ไม่มีข้อมูล').length - 1, 10) }
});
test('การ์ด: ค่าเฉลี่ยเป็นตัวใหญ่ + ค่าที่แย่ที่สุดพร้อมชื่อพื้นที่ · VR ไม่ครบวันบอกเวลาเริ่ม · ชื่อผ่าน esc', () => {
  const v = view(); v.DW.j = { cdd: { d: '2026-12-29', n: 30 } };
  const o = { fwi: { c: 2, ff: 2, sh: 100 }, wx: { t: { m: 28.8, x: 31.4, p: 'ทับลาน' }, h: { m: 37.9, x: 32, p: 'เขาใหญ่' }, g: { m: 22.7, x: 28.1, p: 'เขาใหญ่' }, r: { m: 0, x: 0, p: 'เขาใหญ่' }, dry: [9, 12] }, vr: { m: 320, a: null, z: null, f: 1, part: true }, rk: { t: '<b>', a: 'เสิงสาง', l: 4 } };
  v.DW.pm = { m: 15.2, x: 22.3, p: '<i>สระบุรี', n: 5, t: Date.now() - 36e5 };
  const h = v.card(o, { fwi: { c: 3 } });
  for (const s of ['อันตรายไฟป่า (FWI): สูง', 'ติดไฟง่าย (FFMC) · ', '<b>38<u> %</u></b>', 'ต่ำสุด 32% เขาใหญ่', 'สูงสุด 31° ทับลาน', 'ไม่มีฝนทุกจุด', '15.2 มคก./ลบ.ม.<small>ดี · สูงสุด 22.3 &lt;i>สระบุรี<br>วัดจริง 5 สถานี', 'ช่วงความชื้นต่ำสุด', '09:00–12:00 น.', 'ราว 30 วัน', 'นับตั้งแต่ 10:00 น.', 'ต.&lt;b>', 'อ.เสิงสาง · สูง', 'พรุ่งนี้<b>รุนแรง']) assert.ok(h.includes(s), s);
  const p = v.pill(o); for (const s of ['<s>อันตราย</s>ไฟ: สูง', '29°<u>C</u>', 'ชื้น 38%', 'ลม 23<u> กม./ชม.</u>', 'ฝน 0<u> มม.</u>']) assert.ok(p.includes(s), s);
});
