// ภาพก่อน/หลังไฟ (BA): รวมจุดเป็นเหตุการณ์ (scripts/lib/ba.js) + ความครบของ data/ba
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { events, addOff, dayPick, fyOf, autoPick, withWA, BP, burnMask, edge } = require('../scripts/lib/ba'), DIR = path.join(__dirname, '..', 'data', 'ba');
const d = s => Date.parse(s + 'T00:00:00Z') / 864e5;
const enc = r => ({ ar: ['อุทยานแห่งชาติทับลาน', 'เขตรักษาพันธุ์สัตว์ป่าดงใหญ่', 'นอกพื้นที่อนุรักษ์'], st: ['ส'], tm: ['ต|อ'], pv: ['จ'], sat: ['SNPP'], r: r.map(([day, la, lo, ar]) => [d(day), 100, la * 1e5, lo * 1e5, 0, 0, 0, 0, 0, ar || 0, 0, 0, 0]) });

test('events: ต่อกลุ่ม ≤1 กม. และ ≤3 วัน (ต่อเป็นทอดได้) · ตัดจุดเดี่ยว ดงใหญ่ นอกพื้นที่ และนอกปีงบ', () => {
  const E = events(enc([['2026-01-01', 14.5, 102], ['2026-01-04', 14.508, 102], ['2026-01-06', 14.516, 102], ['2026-01-20', 14.5, 102], ['2026-01-01', 14.6, 102.5, 1], ['2026-01-01', 14.6, 102.5, 1], ['2026-01-01', 14.7, 102.6, 2], ['2026-01-01', 14.7, 102.6, 2], ['2025-09-30', 14.9, 102], ['2025-09-30', 14.9, 102]]), 2569);
  assert.equal(E.length, 1); assert.equal(E[0].n, 3); assert.equal(E[0].d1 - E[0].d0, 5); assert.equal(E[0].id, '20260101-14508-102000');
  assert.equal(events(enc([['2026-01-01', 14.5, 102], ['2026-01-05', 14.5, 102]]), 2569).length, 0, 'ห่าง 4 วัน = คนละเหตุการณ์');
});

test('events grp/withWA: ดงใหญ่ และพื้นที่เฝ้าระวังพิเศษต่อกลุ่มแยก · จุดข้ามเขตไม่เปลี่ยนรหัสเหตุการณ์ สบอ.1', () => {
  const j = enc([['2026-01-01', 14.5, 102], ['2026-01-02', 14.505, 102], ['2026-01-02', 14.51, 102, 1], ['2026-01-03', 14.515, 102, 1]]);
  assert.deepEqual(events(j, 2569).map(e => [e.id, e.n]), [['20260101-14503-102000', 2]], 'สบอ.1 ไม่รวมจุดดงใหญ่ที่อยู่ติดกัน');
  assert.deepEqual(events(j, 2569, 2, 'dy').map(e => [e.id, e.n, e.ar]), [['20260102-14513-102000', 2, 'เขตรักษาพันธุ์สัตว์ป่าดงใหญ่']]);
  const wa = { ids: ['jpr'], sat: ['NOAA20'], tm: ['พรหมณี|เมืองนครนายก|นครนายก'], r: [[d('2026-02-01'), 130, 1430000, 10116000, 0, 0, 0, 0], [d('2026-02-02'), 140, 1430300, 10116000, 0, 0, 0, 0, 1]] };
  const J = withWA(j, wa, { jpr: 'โรงเรียนนายร้อยพระจุลจอมเกล้า' });
  assert.equal(j.r.length, 4, 'ไม่แก้ enc เดิม'); assert.equal(events(J, 2569).length, 1);
  const [w] = events(J, 2569, 2, 'wa'); assert.equal(w.n, 2); assert.equal(w.ar, 'พื้นที่เฝ้าระวังพิเศษ โรงเรียนนายร้อยพระจุลจอมเกล้า'); assert.equal(w.pv, 'นครนายก'); assert.equal(w.tm, 'พรหมณี|เมืองนครนายก'); assert.equal(w.pts[0].s, 'NOAA20');
});

test('burnMask: เริ่มจากรอยใกล้จุดความร้อน ขยายเฉพาะที่ติดกัน · ไม่ข้ามพิกเซลใช้ไม่ได้ · รอยไกลที่ไม่ต่อกันไม่นับ', () => {
  const n = 12, A = new Float32Array(n * n).fill(.5), B = new Float32Array(n * n).fill(.5), P = { ...BP, r: 2 };
  for (const i of [13, 14, 15, 16, 28]) B[i] = 0; B[17] = NaN; B[18] = 0; for (const i of [130, 131]) B[i] = 0; B[40] = .4;
  const r = burnMask(n, A, B, [[1, 1]], P);
  assert.deepEqual([...r.m].map((v, i) => v ? i : -1).filter(i => i >= 0), [13, 14, 15, 16, 28], 'NaN กั้น 18 · แปลงไกล 130/131 ไม่นับ · 40 dNBR 0.1 ต่ำกว่าเกณฑ์');
  assert.equal(r.c, 5); assert.equal(burnMask(n, A, B, [[3, 7]], P).c, 0, 'ไม่มีเมล็ดใกล้จุด = 0');
  const E = edge(r.m, n); assert.equal(E.filter(v => v === 2).length, 5); assert.equal(E.filter(v => v === 1).length, 0);
  const m = new Uint8Array(25).fill(1); assert.equal(edge(m, 5)[12], 1, 'ด้านในล้อมรอบ = 1');
});

test('addOff: ปรับค่าคลังเก่าให้เท่า c1 · รุ่น 04.00 ดูจากค่าในภาพ ไม่เชื่อธง', () => {
  const lo = Uint16Array.from({ length: 2000 }, (_, i) => 200 + i % 300), hi = lo.map(v => v + 1000);
  assert.equal(addOff({ v0: false }, hi), 0);
  assert.equal(addOff({ v0: true, bl: 2.11, boa: false }, lo), 1000);
  assert.equal(addOff({ v0: true, bl: 5, boa: true }, lo), 1000);
  assert.equal(addOff({ v0: true, bl: 4, boa: false }, hi), 0);
  assert.equal(addOff({ v0: true, bl: 4, boa: false }, lo), 1000, 'ธงผิด: หักแล้วแต่บอกว่ายัง');
});

test('dayPick: วันเดียวกันใช้ c1 ก่อน แล้วรุ่นใหม่สุด · คนละกริดไม่ปนกัน', () => {
  const R = dayPick([{ g: 'A', d: 1, v0: true, bl: .01 }, { g: 'A', d: 1, v0: true, bl: 5 }, { g: 'B', d: 1, v0: false, bl: 5 }, { g: 'B', d: 1, v0: true, bl: 9 }, { g: 'A', d: 2, v0: true, bl: 2 }]);
  assert.deepEqual(R.map(s => [s.g, s.d, s.v0, s.bl]), [['A', 1, true, 5], ['B', 1, false, 5], ['A', 2, true, 2]]);
});

test('fyOf/autoPick: ปีงบ ต.ค. ขึ้นปีใหม่ · รอจุดสุดท้ายเกิน 3 วัน ไม่เกิน 70 วัน · ข้ามที่มีแล้ว/skip · เก่าก่อน', () => {
  assert.equal(fyOf(d('2026-09-30')), 2569); assert.equal(fyOf(d('2026-10-01')), 2570);
  const G = [['A', '2026-12-01'], ['B', '2026-12-10'], ['C', '2026-12-12'], ['D', '2026-09-20'], ['E', '2026-11-20'], ['F', '2026-11-25']].map(([id, x]) => ({ id, d1: d(x), n: 2 }));
  assert.deepEqual(autoPick(G, d('2026-12-14'), new Map([['E', 1]]), { F: 'x' }).map(g => g.id), ['A', 'B'], 'C ยังไม่ครบ 3 วัน · D เกิน 70 วัน');
});

test('data/ba: ทุกเหตุการณ์มีภาพครบ 4 ไฟล์ · มีป้ายผลครบ · ภาพก่อนอยู่ก่อนจุดแรก ภาพหลังอยู่หลังจุดสุดท้าย · ไม่มีนอกพื้นที่อนุรักษ์', () => {
  const I = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')), ids = new Set();
  for (const e of I.ev) { assert.ok(!ids.has(e.id)); ids.add(e.id); for (const k of ['ai', 'ac', 'bi', 'bc']) assert.ok(fs.statSync(path.join(DIR, e.id + '-' + k + '.jpg')).size > 2000, e.id + k);
    if (e.v || e.n) assert.ok(['a', 'b', 'c'].includes(e.v) && e.n, e.id + ' ป้ายไม่ครบ (verdict.json)'); else assert.ok(e.d0 >= '2026-10-01', e.id + ' เหตุการณ์ก่อนโหมดอัตโนมัติต้องมีป้าย'); assert.ok(e.a.slice(0, 10) < e.d0 && e.b.slice(0, 10) > e.d1, e.id); assert.ok(!/นอกพื้นที่/.test(e.ar)); assert.ok(e.p.length >= I.min) }
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.jpg')); assert.equal(files.length, I.ev.length * 4, 'มีภาพค้างที่ไม่อยู่ใน index');
  const AR = JSON.parse(fs.readFileSync(path.join(DIR, 'area.json'), 'utf8')); for (const e of I.ev) { if (e.rq) assert.ok(e.rq === 'x' || e.rq === 'o' && AR[e.id], e.id + ' ผลตรวจขอบเขตต้องมีค่าใน area.json'); if (e.ra != null) { assert.equal(e.rq, 'o'); assert.equal(e.ra, AR[e.id][0]) } if (e.ra > 0) assert.ok(fs.statSync(path.join(DIR, e.id + '-m.png')).size > 60, e.id + ' ไม่มีภาพเส้นขอบ') }
  for (const k in AR) assert.ok(ids.has(k), k + ' ใน area.json ไม่มีใน index');
  const sk = JSON.parse(fs.readFileSync(path.join(DIR, 'skip.json'), 'utf8')); for (const k in sk) assert.ok(!ids.has(k) && typeof sk[k] === 'string', k);
});
