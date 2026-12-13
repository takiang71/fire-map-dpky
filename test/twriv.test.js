'use strict';
// เทสต์ scripts/build_twriv.js (เส้นลำน้ำ ThaiWater + ไล่ทางน้ำออกทะเลบนกราฟ OSM)
const test = require('node:test'), assert = require('node:assert');
const { km, lenKm, inside, dp, graph, next, trace, toOutlet, seaOf } = require('../scripts/build_twriv.js');

const way = (id, t, nodes, xs, name = '') => ({ type: 'way', id, tags: { waterway: t, name }, nodes, geometry: xs.map(([lon, lat]) => ({ lon, lat })) });

test('km / lenKm ระยะทางคร่าวๆ', () => {
  assert.ok(Math.abs(km([101, 14], [101, 15]) - 110.57) < 0.01);
  assert.ok(Math.abs(lenKm([[101, 14], [101, 14.5], [101, 15]]) - 110.57) < 0.01);
});

test('inside: รูปหลายเหลี่ยมมีรู', () => {
  const sq = (a, b) => [[a, a], [b, a], [b, b], [a, b], [a, a]];
  const f = inside([[sq(0, 10), sq(4, 6)]]);
  assert.equal(f([1, 1]), true); assert.equal(f([5, 5]), false); assert.equal(f([11, 1]), false);
});

test('dp ตัดจุดบนเส้นตรง', () => {
  assert.deepEqual(dp([[0, 0], [1, 0.00001], [2, 0]], 0.001), [[0, 0], [2, 0]]);
  assert.equal(dp([[0, 0], [1, 1], [2, 0]], 0.001).length, 3);
});

test('graph: ข้ามที่ไม่ใช่ทางน้ำ/จำนวนโหนดไม่ตรง/ซ้ำ · ชื่อไทยก่อน', () => {
  const G = graph([
    way(1, 'stream', [1, 2], [[0, 0], [1, 0]]),
    way(1, 'stream', [1, 2], [[0, 0], [1, 0]]),
    way(2, 'riverbank', [3, 4], [[0, 0], [1, 0]]),
    { type: 'way', id: 3, tags: { waterway: 'river' }, nodes: [5, 6, 7], geometry: [{ lon: 0, lat: 0 }] },
    { type: 'way', id: 4, tags: { waterway: 'river', name: 'Mekong', 'name:th': 'แม่น้ำโขง' }, nodes: [8, 9], geometry: [{ lon: 0, lat: 0 }, { lon: 1, lat: 0 }] },
  ]);
  assert.equal(G.W.length, 2); assert.equal(G.W[1].n, 'แม่น้ำโขง');
  assert.deepEqual(G.occ.get(1), [[0, 0]]);
});

// ลำห้วย a (1→2) ไหลลงแม่น้ำ r กลางสาย (10→2→11) และมีคลอง c แยกออกที่โหนด 2 ด้วย → เลือกแม่น้ำ
const net = () => graph([
  way(1, 'stream', [1, 2], [[0, 1], [1, 0]]),
  way(2, 'river', [10, 2, 11], [[0, 0], [1, 0], [2, 0]], 'แม่น้ำ'),
  way(3, 'canal', [2, 20], [[1, 0], [1, -1]]),
  way(4, 'river', [11, 12], [[2, 0], [3, 0]]),
]);

test('next: ต่อกลางสายได้ · เลือกประเภทดีสุด (river ก่อน canal)', () => {
  const G = net();
  assert.deepEqual(next(G, 0), [[1, 1]]);
  assert.deepEqual(next(G, 1), [[3, 0]]);
  assert.deepEqual(next(G, 3), []);
});

test('trace + toOutlet: ไล่ถึงปลาย ระยะถึงปากน้ำ', () => {
  const G = net(), { best, ends, jmp } = trace(G, [[0, 0]]);
  assert.deepEqual([...best].sort(), [[0, 0], [1, 1], [3, 0]]);
  assert.deepEqual([...ends], [3]); assert.equal(jmp.size, 0);
  const { E, O } = toOutlet(G, best, ends, jmp);
  assert.equal(E.get(3), 0); assert.equal(O.get(0), 3);
  assert.ok(Math.abs(E.get(1) - km([2, 0], [3, 0])) < 1e-9);
  assert.ok(Math.abs(E.get(0) - (km([1, 0], [2, 0]) + km([2, 0], [3, 0]))) < 1e-9);
});

test('trace: วนไม่ค้าง · เริ่มซ้ำตำแหน่งต้นกว่าได้', () => {
  const G = graph([way(1, 'canal', [1, 2], [[0, 0], [1, 0]]), way(2, 'canal', [2, 1], [[1, 0], [0, 0]])]);
  const r = trace(G, [[0, 0], [1, 0]]);
  assert.equal(r.best.size, 2); assert.equal(r.ends.size, 0);
});

test('trace: ข้ามช่องว่างด้วย jump แล้วนับระยะช่วงข้าม', () => {
  const G = graph([way(1, 'river', [1, 2], [[0, 0], [0.1, 0]]), way(2, 'river', [3, 4], [[0.2, 0], [0.3, 0]])]);
  const r = trace(G, [[0, 0]], wi => wi === 0 ? [1, 0] : null);
  assert.deepEqual([...r.jmp], [[0, [1, 0]]]); assert.deepEqual([...r.ends], [1]);
  const { E, O } = toOutlet(G, r.best, r.ends, r.jmp);
  assert.equal(O.get(0), 1);
  assert.ok(Math.abs(E.get(0) - (km([0.1, 0], [0.2, 0]) + km([0.2, 0], [0.3, 0]))) < 1e-9);
});

test('seaOf: อ่าวไทย / ทะเลจีนใต้ / ในแผ่นดิน', () => {
  assert.equal(seaOf([100.97, 13.47]), 'อ่าวไทย');
  assert.equal(seaOf([100.59, 13.54]), 'อ่าวไทย');
  assert.equal(seaOf([106.30, 9.58]), 'ทะเลจีนใต้');
  assert.equal(seaOf([100.53, 13.91]), '');
  assert.equal(seaOf([103.70, 13.21]), '');
});
