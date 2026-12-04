// ฝนรายวันสถานีกรมอุตุฯ (scripts/lib/rain.js) — fixture = WeatherToday V2 จริง 4 ธ.ค. 69 07:00 น. ตัดเหลือ 3 สถานี
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const R = require('../scripts/lib/rain');
const J = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'tmd_weathertoday.json'), 'utf8'));

test('parse: วันที่ของฝน = วันตรวจวัด − 1, ค่าฝนรายสถานี', () => {
  const p = R.parse(J);
  assert.equal(p.obs, '2026-12-04'); assert.equal(p.day, '2026-12-03');
  assert.equal(p.v['48462'], 3.6); assert.equal(p.v['48417'], 0);
  assert.deepEqual(p.st['48462'], ['อรัญประเทศ', 13.7, 102.5833, 'สระแก้ว']);
  assert.throws(() => R.parse({}), /ไม่มี Stations/);
});

test('parse: ค่าว่าง/ติดลบ = ไม่มีข้อมูล, สถานีวันที่ไม่ตรงกับส่วนใหญ่ถูกข้าม', () => {
  const j = structuredClone(J), a = j.Stations.Station;
  a[0].Observation.Rainfall = ''; a[1].Observation.Rainfall = '-1';
  a.push({ WmoStationNumber: '99999', Observation: { DateTime: '2026-11-30 07:00:00.000', Rainfall: '5' } });
  const p = R.parse(j);
  assert.equal(p.v[a[0].WmoStationNumber], null); assert.equal(p.v[a[1].WmoStationNumber], null);
  assert.equal('99999' in p.v, false);
});

test('stCdd: นับวันฝน < 3 มม. ถอยหลัง หยุดที่วันฝนถึงเกณฑ์ / ชนต้นประวัติ / วันที่ขาด', () => {
  const D = { '2026-11-28': { a: 12, b: 0 }, '2026-11-29': { a: 2.9, b: 0 }, '2026-11-30': { a: 0, b: null }, '2026-12-01': { a: 0.4, b: 0 } };
  assert.deepEqual(R.stCdd(D, 'a', '2026-12-01'), { n: 3, ge: false, rain: '2026-11-28' });
  assert.deepEqual(R.stCdd(D, 'b', '2026-12-01'), { n: 1, ge: true, rain: null });
  assert.deepEqual(R.stCdd({ '2026-12-01': { a: 3 } }, 'a', '2026-12-01'), { n: 0, ge: false, rain: '2026-12-01' });
  assert.deepEqual(R.stCdd(D, 'zz', '2026-12-01'), { n: 0, ge: true, rain: null });
});
