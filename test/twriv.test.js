'use strict';
// เทสต์ scripts/build_twriv.js (เส้นลำน้ำ ThaiWater + ไล่ทางน้ำออกทะเลบนกราฟ OSM)
const test = require('node:test'), assert = require('node:assert');
const { km, lenKm, inside, dp, graph, next, trace, toOutlet, seaOf, follow } = require('../scripts/build_twriv.js');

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

// ---- ใช้เส้น ThaiWater ต่อจากแนวเขต (14 ธ.ค. 69) ----
const { segIndex, twGraph, twPath, twTree, twDown, twGaps, densify, runs, abroad } = require('../scripts/build_twriv.js');

test('segIndex: ระยะถึงส่วนของเส้นใกล้สุด + ตำแหน่ง t · เกินรัศมี = null', () => {
  const near = segIndex([[[101, 14], [101.1, 14]], [[101, 14.5], [101.1, 14.5]]]);
  const h = near([101.05, 14.001], 0.5);
  assert.equal(h.l, 0); assert.equal(h.s, 0); assert.ok(Math.abs(h.t - 0.5) < 1e-6); assert.ok(Math.abs(h.d - 0.11057) < 1e-3);
  assert.equal(near([101.05, 14.2], 0.5), null);
});

test('twGraph + twPath: สาขาบรรจบกลางเส้น · ปลายห่าง ≤ 200 ม. เชื่อมให้ · ห่างกว่านั้นไม่เชื่อม', () => {
  const main = [[101, 14], [101.01, 14], [101.02, 14], [101.03, 14]];
  const trib = [[101.01, 14.02], [101.01, 14.01], [101.01, 14]];         /* บรรจบที่จุดยอดภายในของ main */
  const gap = [[101.03, 14.0015], [101.05, 14.0015]];                    /* ปลายห่าง main ~170 ม. */
  const far = [[101.06, 14.01], [101.08, 14.01]];                        /* ห่าง > 1 กม. */
  const TG = twGraph([main, trib, gap, far]);
  const r = twPath(TG, [101.01, 14.02], [101.05, 14.0015], 50, 0.05);
  assert.ok(r, 'ต้องเดินถึง'); assert.deepEqual(r[1].sort(), [0, 1, 2]);
  assert.deepEqual(r[0][0], [101.01, 14.02]); assert.deepEqual(r[0][r[0].length - 1], [101.05, 14.0015]);
  assert.equal(twPath(TG, [101.01, 14.02], [101.08, 14.01], 50, 0.05), null);
  assert.equal(twPath(TG, [101.01, 14.02], [101.05, 14.0015], 1, 0.05), null, 'เกินระยะสูงสุด');
  assert.equal(twPath(TG, [102, 14], [101.05, 14.0015], 50), null, 'จุดเริ่มไม่อยู่ใกล้เส้น');
});

test('densify / runs: แบ่งเส้นถี่ขึ้น · ช่วงที่ไม่ทับต่อปลายเข้าจุดข้างเคียง', () => {
  const d = densify([[101, 14], [101, 14.01]], 0.2);
  assert.equal(d.length, 7); assert.deepEqual(d[6], [101, 14.01]);
  const c = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]];
  assert.deepEqual(runs(c, [true, false, false, true, true]), [[[0, 0], [1, 0], [2, 0], [3, 0]]]);
  assert.deepEqual(runs(c, [true, true, true, true, true]), []);
  assert.deepEqual(runs(c, [false, false, true, true, false]), [[[0, 0], [1, 0], [2, 0]], [[3, 0], [4, 0]]]);
});

test('abroad: ไทย / ลาว-เวียดนาม / กัมพูชา', () => {
  assert.equal(abroad([101.5, 14.3]), false); assert.equal(abroad([100.6, 13.6]), false); assert.equal(abroad([105.5, 15.3]), false);
  assert.equal(abroad([106.3, 9.6]), true); assert.equal(abroad([103.7, 13.2]), true); assert.equal(abroad([105.8, 15.5]), true);
});

test('twTree / twDown: ไล่ทวนน้ำจากราก ทุกแขนง · ไม่เดินผ่านโหนดที่ห้าม (ในป่า) · ทางลงตามน้ำถึงราก', () => {
  const main = [[101, 14], [101.01, 14], [101.02, 14]];
  const a = [[101.01, 14.03], [101.01, 14.02], [101.01, 14.01], [101.01, 14]];  /* สาขาบรรจบกลาง main */
  const b = [[101.02, 14.02], [101.02, 14.01], [101.02, 14]];                    /* สาขาบรรจบปลาย main */
  const TG = twGraph([main, a, b], 0), k = TG.nk;
  const roots = new Map([[k([101, 14]), { o: 3, d: 100 }]]);
  const block = k([101.01, 14.02]);                                               /* โหนดในป่า */
  const T = twTree(TG, roots, 50, z => z !== block);
  assert.equal(T.root.get(k([101.02, 14.02])).o, 3);
  assert.ok(T.dist.has(k([101.01, 14.01])) && !T.dist.has(k([101.01, 14.03])), 'ห้ามผ่านโหนดในป่า');
  const [ks, es] = twDown(T, k([101.02, 14.02]));
  assert.deepEqual(ks.map(z => TG.pos.get(z)), [[101.02, 14.02], [101.02, 14.01], [101.02, 14], [101.01, 14], [101, 14]]);
  assert.deepEqual(es, [2, 2, 0, 0]);
  assert.equal(twTree(TG, roots, 1, () => true).dist.has(k([101.02, 14.02])), false, 'เกินระยะสูงสุด');
});

test('twTree: cost เพิ่มค่าผ่านทางขึ้นที่สูง → เลือกทางอ้อมที่ไหลลง · len = กม. จริง', () => {
  const short = [[101, 14], [101.01, 14.01], [101.02, 14]], long = [[101, 14], [101.01, 13.98], [101.02, 14]];
  const TG = twGraph([short, long], 0), k = TG.nk, roots = new Map([[k([101, 14]), { o: 0, d: 0 }]]), hill = k([101.01, 14.01]);
  const T = twTree(TG, roots, 99, () => true, (a, b, L) => L + (b === hill || a === hill ? 10 : 0));
  assert.equal(T.prev.get(k([101.02, 14]))[0], k([101.01, 13.98]));
  assert.ok(Math.abs(T.len.get(k([101.02, 14])) - lenKm(long)) < 0.01);
});

test('twGaps: ปลายเส้นขาดเชื่อมกลุ่มอื่นในระยะ (ลำดับ -2) · เกินระยะ/กลุ่มสั้นเกินไม่เชื่อม', () => {
  const a = [[101, 14], [101.02, 14]], b = [[101.03, 14], [101.05, 14]], tiny = [[101.025, 14.003], [101.026, 14.003]], far = [[101.2, 14], [101.22, 14]];
  const TG = twGraph([a, b, tiny, far], 0), k = TG.nk;
  assert.ok(twGaps(TG, 2) > 0);
  assert.ok(TG.adj.get(k([101.02, 14])).some(e => e[0] === k([101.03, 14]) && e[2] === -2));
  assert.ok(!TG.adj.get(k([101.025, 14.003])).some(e => e[2] === -2));
  assert.ok(!TG.adj.get(k([101.2, 14])).some(e => e[2] === -2));
});

test('import_river25 utm47: พิกัด UTM 47N → lon/lat', () => {
  const { utm47 } = require('../scripts/import_river25.js');
  const p = utm47(500000, 1547000); assert.ok(Math.abs(p[0] - 99) < 1e-9); assert.ok(km(p, [99, 13.9937]) < 0.05);
  const q = utm47(756100.99, 1520000); assert.ok(q[0] > 101.3 && q[0] < 101.4 && q[1] > 13.7 && q[1] < 13.8);
});

test('twGaps: กลุ่มเส้นปิดเป็นวง (ไม่มีปลาย) ต่อจากจุดต่ำสุดเมื่อส่งความสูงมาให้', () => {
  const ring = x => [[x, 14], [x + 0.01, 14], [x + 0.01, 14.01], [x, 14.01], [x, 14]], mk = () => twGraph([ring(101), ring(101.02)], 0);
  assert.equal(twGaps(mk(), 2), 0);
  const TG = mk(), low = TG.nk([101.01, 14]);
  assert.ok(twGaps(TG, 2, 1, 3, k => k === low ? 10 : 20) > 0);
  assert.ok(TG.adj.get(low).some(e => e[2] === -2));
});

test('runs: pad กว้างขึ้นต่อปลายเข้าจุดที่ทับหลายจุด', () => {
  const c = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]];
  assert.deepEqual(runs(c, [true, true, false, true, true], 2), [c]);
});

test('riv.json: ทางน้ำของลุ่มน้ำหลักมีครบ 3 ปากน้ำ · พิกัดใช้ได้ · มีลำนางรองที่ไหลต่อจากป่า', () => {
  const j = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'data', 'twriv', 'riv.json'), 'utf8'));
  assert.equal(j.outlets.length, 3);
  assert.ok(j.features.every(f => f.geometry.coordinates.length >= 2));
  assert.ok(j.features.some(f => f.properties.k === 'f' && f.properties.n === 'ลำนางรอง'));
  /* 20 ธ.ค. 69: ลำชี (แนวเขตสุรินทร์/บุรีรัมย์) และ 3 สายที่ไหลข้ามแดนสระแก้วต้องถูกวาด ไม่ขาดช่วง — ทุกจุดมีเส้นทางน้ำในระยะ 1.5 กม. */
  const near = segIndex(j.features.filter(f => f.properties.k === 'f').map(f => f.geometry.coordinates));
  for (const [n, p] of [['ลำชี', [103.226, 14.62]], ['ลำชี', [103.296, 14.807]], ['ลำชีลงมูล', [103.43, 15.10]], ['สวายเจก', [102.925, 14.006]], ['สวายเจก', [102.98, 13.87]], ['โอปะเจือน', [102.80, 13.737]], ['โอปะเจือน', [102.90, 13.66]], ['พรมโหด', [102.59, 13.625]], ['สตึงธม', [102.80, 13.583]],
    ['พรมโหดน้อย ต้นน้ำใกล้ปางสีดา', [102.465, 13.938]], ['พรมโหดน้อย', [102.357, 13.84]], ['พรมโหด', [102.421, 13.757]], ['พรมโหด', [102.45, 13.74]],
    ['คลองเพรียวลงป่าสัก', [100.928, 14.531]], ['ห้วยผีหลอก', [101.150, 14.546]], ['ห้วยกุดนกเปล้า', [100.985, 14.5025]], ['คลองใหญ่ตาสา', [101.09, 14.476]]]) assert.ok(near(p, 1.5), n + ' ' + p);
  assert.ok(lenKm([].concat(...j.features.filter(f => f.properties.n === 'ลำชี' && f.properties.k === 'f').map(f => f.geometry.coordinates))) > 80);
});

test('follow: ทางแยกเลือกชื่อเดิม > แม่น้ำ > ใกล้ปากน้ำ · ไม่ไปสายที่ไม่ถึงทะเล · ข้ามช่องว่างตาม jmp', () => {
  const W = (id, n, nodes, x) => ({ type: 'way', id, tags: { waterway: 'river', 'name:th': n }, nodes, geometry: nodes.map((_, i) => ({ lon: x + i * 0.01, lat: 14 })) });
  const G = graph([W(1, 'แม่น้ำก', [1, 2], 101), W(2, 'คลองลัด', [2, 3], 101.01), W(3, 'แม่น้ำก', [2, 4], 101.01), W(4, 'ตัน', [2, 5], 101.01), W(5, 'แม่น้ำข', [9, 10], 101.03)]);
  const D = [30, 1, 20, Infinity, 5], r = follow(G, [[0, 0]], new Map([[2, [4, 0]]]), i => D[i]);
  assert.deepEqual([...r.best.keys()], [0, 2, 4]); assert.equal(r.last(0), 4);
});

test('abroad: ต้นน้ำลำชีฝั่งบ้านกรวดอยู่ในไทย · ใต้พนมดงรัก/สวายเจกอยู่นอกประเทศ', () => {
  assert.equal(abroad([103.1, 14.3]), false); assert.equal(abroad([103.2, 14.4]), false);
  assert.equal(abroad([103.1, 14.2]), true); assert.equal(abroad([102.98, 13.87]), true); assert.equal(abroad([103.5, 14.2]), true);
});

test('build_twriv_trace: UTM 48N ไป-กลับ · ทางค่าผ่านต่ำสุดอ้อมสิ่งกีดขวาง · ไฟล์ลากเส้นต่อกับโหนด OSM', () => {
  const { utm48, inv48, lcp } = require('../scripts/build_twriv_trace.js');
  const q = inv48(...utm48(102.75, 13.7)); assert.ok(km(q, [102.75, 13.7]) < 0.001); assert.ok(Math.abs(utm48(105, 13.7)[0] - 5e5) < 1e-6);
  assert.deepEqual(lcp(3, 3, i => i === 4 ? 99 : 1, 3, 5).includes(4), false); assert.equal(lcp(3, 1, i => i === 1 ? Infinity : 1, 0, 2), null);
  const j = require('../scripts/twriv_trace.json'), t = j.elements.filter(e => e.id < 0);
  assert.equal(t.length, 5); assert.ok(t.every(e => e.nodes.length === e.geometry.length && e.nodes[0] > 0 && e.nodes[e.nodes.length - 1] > 0));
});

test('patchSH: ตั้งชื่อห้วยกุดนกเปล้า + เติมคลองเพรียวช่วงผ่านอ่างเก็บน้ำ · ไม่แตะเส้นอื่น', () => {
  const { patchSH } = require('../scripts/build_twriv.js'), o = patchSH([{ n: '', c: [[100.9581, 14.5288], [101.0, 14.4978]] }, { n: '', c: [[100.9581, 14.5288], [100.9, 14.4]] }]);
  assert.deepEqual(o.map(f => f.n), ['ห้วยกุดนกเปล้า', '', 'คลองเพรียว']); assert.equal(o[2].s, 'c');
});
