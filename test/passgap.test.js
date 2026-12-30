// รอบดาวเทียมที่ API ไทยขาด → เติมจาก NASA FIRMS (scripts/lib/passgap.js, 30 ธ.ค. 69) — จำลองเหตุการณ์จริง 28 ธ.ค. 69
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { ROOT } = require('./helpers.cjs');
const PG = require(path.join(ROOT, 'scripts', 'lib', 'passgap.js')), FM = require(path.join(ROOT, 'scripts', 'lib', 'firms.js'));
/* วงโคจรคงที่ (ธ.ค. 69) ไม่ใช้ data/tle.json ที่เปลี่ยนทุกวัน */
const TLE = {"sats":{"NOAA20":{"n":"NOAA-20","no":43013,"l1":"1 43013U 17073A   26363.80993169  .00000045  00000+0  42186-4 0  9997","l2":"2 43013  98.7408 301.4654 0001891  75.9654 284.1732 14.19556886472224","ep":"2026-12-29T19:26:18.098Z"},"NOAA21":{"n":"NOAA-21","no":54234,"l1":"1 54234U 22150A   26363.84005094  .00000011  00000+0  26103-4 0  9995","l2":"2 54234  98.7270 299.4996 0002058  26.0497 334.0782 14.19565061214309","ep":"2026-12-29T20:09:40.401Z"}}};
const H = 36e5, th = s => Date.parse(s + ':00+07:00'), S2 = ['NOAA20', 'NOAA21'];
/* เวลาสแกนทั้งประเทศที่ API ตอบจริง — รอบบ่าย 28 ธ.ค. ไม่มีทั้งสองดวง */
const API = [['NOAA21', '2026-12-28T01:11'], ['NOAA20', '2026-12-28T02:08'], ['NOAA21', '2026-12-28T02:50'], ['NOAA21', '2026-12-29T00:52'], ['NOAA20', '2026-12-29T01:50'], ['NOAA21', '2026-12-29T02:33'], ['NOAA20', '2026-12-29T12:57'], ['NOAA21', '2026-12-29T13:41']].map(([k, t]) => [k, th(t)]);
const G = PG.gaps(TLE, API, th('2026-12-28T00:30'), th('2026-12-29T16:00'), S2);
const csv = R => ['latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_ti5,frp,daynight'].concat(R.map(([la, lo, d, t]) => [la, lo, 0, 0, 0, d, t, 'N', 'VIIRS', 'n', '2', 0, 1, 'D'].join(','))).join('\n');
const rec = (k, s, la = 1430000, lo = 10180000) => { const x = new Date(th(s) + 7 * H); return { d: Math.floor(x / 864e5), t: x.getUTCHours() * 100 + x.getUTCMinutes(), la, lo, sat: k, src: 'firms' } };
const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pg-')), 'firms_gap.json');

test('gaps: พบเฉพาะรอบบ่าย 28 ธ.ค. ทั้งสองดวง รอบที่ API มีไม่นับ', () => {
  assert.deepEqual(G.map(PG.label), ['NOAA-20 28 ธ.ค. 13:17 น.', 'NOAA-21 28 ธ.ค. 14:00 น.']);
  assert.deepEqual(PG.gaps(TLE, API, th('2026-12-28T00:30'), th('2026-12-29T16:00'), ['NOAA21']).map(p => p.k), ['NOAA21']);
});
test('gaps: ดวงอื่นที่ผ่านเวลาใกล้กันแทนกันไม่ได้ · ไม่มีวงโคจร = ไม่ตรวจ', () => {
  const A = API.concat([['NOAA21', th('2026-12-28T13:17')]]);
  assert.equal(PG.gaps(TLE, A, th('2026-12-28T12:00'), th('2026-12-28T13:50'), S2).length, 1);
  assert.deepEqual(PG.gaps(null, API, 0, 1e12, S2), []);
});
test('LATE: ต้นทางช้าปกติ (≤53 นาที) ไม่ถือว่าขาด', () => {
  const now = th('2026-12-28T14:10'), g = PG.gaps(TLE, API, now - 12 * H, now - PG.LATE, S2);
  assert.equal(g.length, 0);
  assert.equal(PG.gaps(TLE, API, now - 12 * H, now + 40 * 6e4 - PG.LATE, S2).length, 1);
});
test('due: ถามทันทีเมื่อมีรอบใหม่ · 15 นาทีเมื่อ NASA ยังไม่มี · 30 เมื่อมีแล้ว · 3 ชม. เมื่อเก่า', () => {
  const g = [G[0]], k = PG.id(g[0]), t = g[0].t + 2 * H, m = 6e4;
  assert.equal(PG.due(null, g, t), true);
  assert.equal(PG.due({ at: t, box: {} }, g, t), true);
  assert.deepEqual([14, 15].map(x => PG.due({ at: t, box: { [k]: 0 } }, g, t + x * m)), [false, true]);
  assert.deepEqual([29, 30].map(x => PG.due({ at: t, box: { [k]: 5 } }, g, t + x * m)), [false, true]);
  const o = g[0].t + 10 * H; assert.deepEqual([179, 180].map(x => PG.due({ at: o, box: { [k]: 0 } }, g, o + x * m)), [false, true]);
});
test('fill: เก็บเฉพาะจุดของรอบที่ขาด ใช้แคชรอบถัดไป และ NASA ล่ม = ใช้ผลเดิม', async () => {
  const file = tmp(), now = th('2026-12-28T17:00'); let n = 0;
  const recent = async (sats, st) => { n++; assert.deepEqual(sats, S2); for (const t of ['13:16', '13:18']) st.ok('NOAA20', th('2026-12-28T' + t)); st.ok('NOAA20', th('2026-12-29T01:50')); return [rec('NOAA20', '2026-12-28T13:18'), rec('NOAA20', '2026-12-29T01:50'), rec('NOAA21', '2026-12-28T13:18')] };
  const F = await PG.fill({ G, now, recent, file });
  assert.equal(F.recs.length, 1); assert.deepEqual(PG.boxSat(F), { NOAA20: 2, NOAA21: 0 }); assert.equal(F.err, null);
  assert.equal(PG.why(F), 'ต้นทางไม่มีข้อมูลรอบดาวเทียม NOAA-20 28 ธ.ค. 13:17 น.'); /* NOAA-21 NASA ก็ไม่มี = ไม่กล่าวหา */
  const F2 = await PG.fill({ G, now: now + 5 * 6e4, recent, file }); assert.equal(n, 1); assert.equal(F2.recs.length, 1);
  const F3 = await PG.fill({ G, now: now + 60 * 6e4, recent: async () => { throw new Error('HTTP 503') }, file }); assert.equal(F3.recs.length, 1); assert.equal(F3.err, null);
  const F4 = await PG.fill({ G, now, recent: async () => { throw new Error('HTTP 503') }, file: tmp() }); assert.equal(F4.err, 'HTTP 503'); assert.equal(F4.recs.length, 0);
  assert.equal(await PG.fill({ G: [], now, recent, file }), null); /* ต้นทางส่งรอบนั้นมาแล้ว = เลิกเติม */
});
test('FM.recent + stat.ok: นับในกรอบเฉพาะรอบที่ขาด', async () => {
  const old = global.fetch, T = csv([[14.4, 101.4, '2026-12-28', '0618'], [14.4, 101.4, '2026-12-28', '1850'], [18, 99, '2026-12-28', '0618']]);
  global.fetch = async () => ({ ok: true, status: 200, text: async () => T });
  try { const F = await PG.fill({ G: [G[0]], now: th('2026-12-28T17:00'), recent: FM.recent, file: tmp() }); assert.deepEqual(PG.boxSat(F), { NOAA20: 1 }); assert.equal(F.recs.length, 1); assert.equal(F.recs[0].t, 1318) } finally { global.fetch = old }
});
test('stale + scans: คลังไม่ลบจุด NASA ของรอบที่ API ยังไม่มี · API ส่งรอบนั้นมา = ลบ', () => {
  const r = rec('NOAA20', '2026-12-28T13:18'), s = new Set(['NOAA20']);
  assert.equal(FM.stale(r, s, [r], API), false);
  assert.equal(FM.stale(r, s, [r], API.concat([['NOAA20', th('2026-12-28T13:17')]])), true);
  assert.equal(FM.stale(r, s, [r]), true); /* ไม่ส่ง scans = พฤติกรรมเดิม */
});
