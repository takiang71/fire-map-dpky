// ระดับน้ำในแม่น้ำรอบกลุ่มป่า (scripts/lib/rvr.js) — รูปแบบข้อมูลตาม ThaiWater waterlevel_load / waterlevel_graph จริง 12 ธ.ค. 69 (ตัดเหลือไม่กี่แถว)
const test = require('node:test'), assert = require('node:assert/strict');
const V = require('../scripts/lib/rvr');
/* พื้นที่สมมติ: สี่เหลี่ยม lon 101.2–101.6 lat 14.2–14.5 */
const cons = { features: [{ properties: { name: 'อุทยานแห่งชาติทดสอบ' }, geometry: { type: 'MultiPolygon', coordinates: [[[[101.2, 14.2], [101.6, 14.2], [101.6, 14.5], [101.2, 14.5], [101.2, 14.2]]]] } }] };
const row = (id, la, lo, o = {}) => ({ waterlevel_datetime: '2026-12-12 15:00', waterlevel_msl: '4.33', waterlevel_msl_previous: '4.35', discharge: '17.90', storage_percent: '26.68',
  agency: { agency_name: { th: 'กรมชลประทาน ' }, agency_shortname: { en: 'RID' } }, geocode: { province_name: { th: 'นครนายก' } }, river_name: 'แม่น้ำนครนายก',
  station: { id, tele_station_name: { th: 'บ้านเขานางบวช ' }, tele_station_lat: la, tele_station_long: lo, tele_station_oldcode: 'Ny.1B', min_bank: 8.81, ground_level: 2.7, qmax: 266.899994 }, ...o });
const J = { waterlevel_data: { data: [
  row(2687, 14.3, 101.4),
  row(9, 14.15, 101.4, { waterlevel_msl: null, discharge: null, storage_percent: null, agency: { agency_name: { th: 'มูลนิธิ X' }, agency_shortname: { en: 'ZZ' } }, river_name: '' }),
  row(10, 14.25, 101.3, { storage_percent: null }),
  row(11, 18.8, 99.0),
  { station: { id: 12 } }] } };

test('stations: กรองระยะจากแนวเขต · หน่วยงานย่อ · % ความจุลำน้ำคำนวณเองเมื่อต้นทางไม่มี', () => {
  const o = V.stations(J, cons);
  assert.deepEqual(o.map(x => x.id), ['T2687', 'T9', 'T10']);
  const a = o[0];
  assert.equal(a.n, 'บ้านเขานางบวช'); assert.equal(a.c, 'Ny.1B'); assert.equal(a.rv, 'แม่น้ำนครนายก'); assert.equal(a.ag, 'กรมชลประทาน'); assert.equal(a.pv, 'นครนายก');
  assert.equal(a.wl, 4.33); assert.equal(a.wy, 4.35); assert.equal(a.q, 17.9); assert.equal(a.p, 26.68); assert.equal(a.qx, 266.9); assert.equal(a.km, 0); assert.equal(a.a, 'ทดสอบ'); assert.equal(a.t, '2026-12-12 15:00');
  assert.equal(o[1].wl, null); assert.equal(o[1].t, null); assert.equal(o[1].rv, null); assert.equal(o[1].ag, 'มูลนิธิ X'); assert.ok(o[1].km > 5 && o[1].km < 6);
  assert.equal(o[2].p, 26.68, 'คำนวณจาก (4.33−2.7)/(8.81−2.7)');
  assert.throws(() => V.stations({}, cons), /waterlevel_data/);
});

test('ews: เฉพาะสถานีวัดระดับน้ำ (wl) ในระยะ · วันที่ พ.ศ. 2 หลัก → ค.ศ. · ไม่มีค่า = t null · ตัด * ท้ายชื่อ', () => {
  const s = (stn, type, la, lo, o = {}) => ({ stn, name: 'บ้านหนองโสน*', stn_type: type, amphoe: 'ครบุรี', province: 'นครราชสีมา', sub_basin: 'ลำมูลบน', latitude: String(la), longitude: String(lo), status: '9', rain: '0.5', rain12h: '3.0', wl: '1.29', date: '12/12/69 17:45 น.', ...o });
  const o = V.ews([s('STN2018', 'wl', 14.3, 101.4), s('STN0779', 'RF', 14.3, 101.4), s('STN9', 'wl', 14.15, 101.4, { wl: 'N/A' }), s('STN1', 'wl', 18.8, 99), s('STN2', 'RF ', 14.3, 101.4)], cons);
  assert.deepEqual(o.map(x => x.id), ['ESTN2018', 'ESTN9']);
  const a = o[0]; assert.equal(a.k, 'E'); assert.equal(a.n, 'บ้านหนองโสน'); assert.equal(a.c, 'STN2018'); assert.equal(a.rv, 'ลำมูลบน'); assert.equal(a.ag, 'กรมทรัพยากรน้ำ');
  assert.equal(a.wl, 1.29); assert.equal(a.st, 9); assert.equal(a.r12, 3); assert.equal(a.p, null); assert.equal(a.t, '2026-12-12 17:45'); assert.equal(a.km, 0);
  assert.equal(o[1].wl, null); assert.equal(o[1].t, null);
  assert.equal(V.ewsT('05/01/70 08:30 น.'), '2027-01-05 08:30'); assert.equal(V.ewsT('N/A'), null);
  assert.throws(() => V.ews({}, cons), /EWS/);
});

test('pct: ไม่มีท้องน้ำ/ตลิ่ง หรือตลิ่งต่ำกว่าท้องน้ำ = null', () => {
  assert.equal(V.pct(5, 0, 10), 50); assert.equal(V.pct(null, 0, 10), null); assert.equal(V.pct(5, null, 10), null); assert.equal(V.pct(5, 10, 10), null);
});

test('merge: สถานีที่รอบนี้ไม่มีค่าใช้ค่าล่าสุดพร้อมเวลาเดิม', () => {
  const now = V.stations(J, cons), m = V.merge(now, [{ id: 'T9', wl: 7, wy: 7.1, q: 1, p: 50, t: '2026-12-11 08:00' }]);
  assert.equal(m[1].wl, 7); assert.equal(m[1].t, '2026-12-11 08:00'); assert.equal(m[0].wl, 4.33);
});

test('daily: ค่าเฉลี่ยรายวันจากกราฟรายชั่วโมง ข้ามค่าว่าง · เรียงวันที่', () => {
  const g = { data: { graph_data: [{ datetime: '2026-11-02 01:00', value: 2 }, { datetime: '2026-11-01 00:00', value: null }, { datetime: '2026-11-01 01:00', value: 4.98 }, { datetime: '2026-11-01 02:00', value: 4.95 }, { datetime: '2026-11-03 00:00', value: null }] } };
  assert.deepEqual(V.daily(g), [['2026-11-01', 4.97], ['2026-11-02', 2]]);
  assert.throws(() => V.daily({ data: {} }), /graph_data/);
});

test('histSet/histTrim: แทรกวันที่ตามลำดับ เติม null ให้สถานีอื่น · ตัดวันเก่าและสถานีที่เลิกใช้', () => {
  let h = V.histSet(null, 'a', [['2026-12-11', 1]]);
  h = V.histSet(h, 'b', [['2026-12-01', 2], ['2026-12-11', 3]]);
  assert.deepEqual(h, { d: ['2026-12-01', '2026-12-11'], v: { a: [null, 1], b: [2, 3] } });
  h = V.histSet(h, 'a', [['2026-12-11', 5]]); assert.deepEqual(h.v.a, [null, 5]);
  assert.deepEqual(V.histTrim(h, '2026-12-05', ['a']), { d: ['2026-12-11'], v: { a: [5] } });
  assert.deepEqual(V.histTrim(h, '2027-01-01').d, []);
});
test('ewsPick: เฉพาะ wl ในกรอบรอบกลุ่มป่า + ฟิลด์ที่ใช้ (ไฟล์ ews.json จากเครื่องผู้ดูแล) แล้ว ews() อ่านต่อได้', () => {
  const s = (stn, t, la, lo) => ({ stn, name: 'บ้าน' + stn + '*', stn_type: t, latitude: String(la), longitude: String(lo), wl: '1.2', status: '0', date: '12/12/69 17:45 น.', soil: 'x' });
  const o = V.ewsPick([s('A', 'wl', 14.3, 101.4), s('B', 'RF', 14.3, 101.4), s('C', 'wl', 18.8, 99), s('D', ' WL', 14.2, 102.9)]);
  assert.deepEqual(o.map(x => x.stn), ['A', 'D']); assert.equal(o[0].soil, undefined); assert.equal(o[0].amphoe, null);
  assert.deepEqual(V.ewsPick(null), []);
});
test('inc: สถานีที่ผู้ใช้ระบุแสดงเสมอแม้ห่างเกิน KM (ไม่สนตัวพิมพ์/ช่องว่าง)', () => {
  assert.ok(V.inc('S.32') && V.inc(' kgt.13A ') && V.inc('prc004')); assert.ok(!V.inc('S.33') && !V.inc(null));
});
