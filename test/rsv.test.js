// อ่างเก็บน้ำรอบกลุ่มป่า (scripts/lib/rsv.js) — รูปแบบข้อมูลตาม API กรมชลประทานจริง 10–11 ธ.ค. 69 (ตัดเหลือไม่กี่แถว)
const test = require('node:test'), assert = require('node:assert/strict');
const V = require('../scripts/lib/rsv');
/* พื้นที่สมมติ: สี่เหลี่ยม lon 101.8–102.2 lat 14.3–14.6 */
const cons = { features: [{ properties: { name: 'อุทยานแห่งชาติทดสอบ' }, geometry: { type: 'MultiPolygon', coordinates: [[[[101.8, 14.3], [102.2, 14.3], [102.2, 14.6], [101.8, 14.6], [101.8, 14.3]]]] } }] };
const DAM = { date: '2026-12-11', total: 3, data: [{ region: 'ภาคตะวันออกเฉียงเหนือ', dam: [
  { id: '100209', name: 'เขื่อนมูลบน', capacity: 350, storage: 141, active_storage: 134, dead_storage: 7, volume: 91.68, percent_storage: 65.02, inflow: 0.099, outflow: 0.037 },
  { id: '100210', name: 'เขื่อนลำแชะ', capacity: 338, storage: 295, dead_storage: 14.25, volume: null, percent_storage: null, inflow: null, outflow: null },
  { id: '100104', name: 'เขื่อนแม่กวงอุดมธารา', capacity: 295, storage: 263, volume: 86.48, percent_storage: 32.88 }] }] };
const MID = { date: '2026-12-11', region: [{ region_name_th: 'ภาคตะวันออกเฉียงเหนือ', reservoir: [
  { cresv: 'rsv1', nresv: 'อ่างเก็บน้ำในเขต', cresv_lat: '14.4', cresv_lng: '102.0', tprov: 'นครราชสีมา', cap_resv: '5.000', low_qdisc: '0.2', qdisc_curr: '2.388', percent_resv_curr: '47.760', qdisc_prev: '3', percent_resv_prev: '60', q_info: '0.01', q_outfo: '0', date: '2026-12-11' },
  { cresv: 'rsv2', nresv: 'อ่างเก็บน้ำยังไม่รายงาน', cresv_lat: '14.25', cresv_lng: '102.0', tprov: 'ปราจีนบุรี', cap_resv: '1,200.5', qdisc_curr: null, percent_resv_curr: null, date: null },
  { cresv: 'rsv3', nresv: 'อ่างเก็บน้ำไกล', cresv_lat: '18.8', cresv_lng: '99.26', tprov: 'เชียงใหม่', cap_resv: '4.53', qdisc_curr: '3.6', percent_resv_curr: '79.78', date: '2026-12-11' }] }] };

test('nearCons: ในเขต = 0 กม. + ชื่อย่อ · นอกเขตวัดถึงขอบ', () => {
  assert.deepEqual(V.nearCons(102, 14.4, cons), [0, 'ทดสอบ']);
  const [d] = V.nearCons(102, 14.25, cons); assert.ok(Math.abs(d - 5.57) < 0.05, String(d));
});

test('dams: เฉพาะเขื่อนที่มีพิกัดและอยู่ในระยะ · ค่าว่าง = d null', () => {
  const o = V.dams(DAM, cons);
  assert.deepEqual(o.map(x => x.id), ['L100209', 'L100210']);
  assert.equal(o[0].cap, 141); assert.equal(o[0].max, 350); assert.equal(o[0].p, 65.02); assert.equal(o[0].d, '2026-12-11'); assert.equal(o[0].km, 0);
  assert.equal(o[1].v, null); assert.equal(o[1].d, null);
  assert.throws(() => V.dams({}, cons), /ไม่มี data/);
});

test('mids: กรองระยะ ตัวเลขมีจุลภาค · ยังไม่รายงาน = ค่า null', () => {
  const o = V.mids(MID, cons);
  assert.deepEqual(o.map(x => x.id), ['Mrsv1', 'Mrsv2']);
  assert.equal(o[0].v, 2.388); assert.equal(o[0].p, 47.76); assert.equal(o[0].py, 60); assert.equal(o[0].a, 'ทดสอบ');
  assert.equal(o[1].cap, 1200.5); assert.equal(o[1].v, null); assert.equal(o[1].d, null);
});

test('merge: อ่างที่ยังไม่รายงานใช้ค่าล่าสุดพร้อมวันที่เดิม', () => {
  const now = V.mids(MID, cons), old = [{ id: 'Mrsv2', v: 900, p: 75, i: 1, o: 2, d: '2026-12-10' }];
  const m = V.merge(now, old);
  assert.equal(m[1].v, 900); assert.equal(m[1].d, '2026-12-10'); assert.equal(m[0].v, 2.388);
});

test('histPut: แทรกวันที่ตามลำดับ เติม null ให้อ่างอื่น · วันเดิมเขียนทับ', () => {
  let h = V.histPut(null, '2026-12-11', [{ id: 'a', v: 1, d: '2026-12-11' }, { id: 'b', v: 5, d: '2026-12-10' }]);
  assert.deepEqual(h, { d: ['2026-12-11'], v: { a: [1] } });
  h = V.histPut(h, '2026-12-01', [{ id: 'b', v: 2, d: '2026-12-01' }]);
  assert.deepEqual(h, { d: ['2026-12-01', '2026-12-11'], v: { a: [null, 1], b: [2, null] } });
  h = V.histPut(h, '2026-12-11', [{ id: 'a', v: 3, d: '2026-12-11' }]);
  assert.deepEqual(h.v.a, [null, 3]);
});

test('รายการแสดงเสมอ: ป่าสักชลสิทธิ์/ลำตะคอง และอ่างกลางที่ผู้ใช้ระบุ ผ่านแม้ห่างเกินเกณฑ์', () => {
  const far = { date: '2026-12-11', data: [{ dam: [{ id: 100301, name: 'เขื่อนป่าสักชลสิทธิ์', storage: '960', volume: '830' }, { id: 100207, name: 'เขื่อนลำตะคอง', storage: '314', volume: '282' }] }] };
  assert.deepEqual(V.dams(far, cons).map(x => x.id), ['L100301', 'L100207']);
  const m = { region: [{ reservoir: [{ cresv: 'rsv470', nresv: 'มวกเหล็ก', cresv_lat: '14.80', cresv_lng: '101.15', date: '' }, { cresv: 'rsv9999', nresv: 'ไกล', cresv_lat: '14.80', cresv_lng: '101.15', date: '' }] }] };
  assert.deepEqual(V.mids(m, cons).map(x => x.id), ['Mrsv470']);
});
