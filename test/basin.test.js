'use strict';
// เทสต์ scripts/build_basin.js + data/basin/basin.json (ชั้นลุ่มน้ำ สทนช.)
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { ras, simplifyShared, toMulti } = require('../scripts/build_basin.js'), { dp, inside } = require('../scripts/build_twriv.js');

test('ras: ระบายรูปลงตาราง · รูกลางไม่ถูกระบาย', () => {
  const m = ras([[[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]]], { x: 0, y: 0, g: 1, W: 12, H: 12 });
  assert.equal(m.filter(v => v === 0).length, 96); assert.equal(m[5 * 12 + 5], -1); assert.equal(m[11], -1);
});

test('simplifyShared: เส้นร่วมของรูปข้างเคียงลดจุดแล้วยังตรงกัน', () => {
  const mid = []; for (let i = 0; i <= 20; i++) mid.push([5 + (i % 2) * 0.01 + (i === 10 ? 1 : 0), i / 2]);
  const A = [[0, 0], ...mid, [0, 10], [0, 0]], B = [[10, 0], [10, 10], ...mid.slice().reverse(), [10, 0]];
  const [[a], [b]] = simplifyShared([[A], [B]], 0.1, dp), on = r => r.filter(p => p[0] >= 5 && p[0] <= 6.1).map(String).sort().filter((v, i, x) => v !== x[i - 1]);
  assert.deepEqual(on(a), on(b)); assert.ok(a.length < A.length && on(a).includes('6,5'));
});

test('toMulti: วงนอก 2 วง + รู เข้าวงที่ครอบ', () => {
  const sq = (x, y, s, cw) => { const r = [[x, y], [x, y + s], [x + s, y + s], [x + s, y], [x, y]]; return cw ? r : r.reverse() };
  const M = toMulti([sq(0, 0, 10, true), sq(20, 0, 5, true), sq(2, 2, 2, false)], inside);
  assert.equal(M.length, 2); assert.equal(M.find(p => p[0][0][0] === 0 || p[0].some(q => q[0] === 10)).length, 2);
});

test('basinBurn: ปีที่มี b4 ใช้ b4 · ปีที่ไม่มีใช้ c · แยกดงใหญ่ · ไม่นับพื้นที่เฝ้าระวังพิเศษ · นอกลุ่ม = "-"', () => {
  const { basinBurn } = require('../scripts/basin_burn.js'), sq = (x0, x1) => ({ properties: { l: 's', c: 'A' }, geometry: { coordinates: [[[[x0, 14], [x0, 14.4], [x1, 14.4], [x1, 14], [x0, 14]]]] } });
  const I = { ar: ['นอกพื้นที่อนุรักษ์', 'อุทยานแห่งชาติทับลาน', 'เขตรักษาพันธุ์สัตว์ป่าดงใหญ่'], st: ['ไม่มี', 'พื้นที่เฝ้าระวังพิเศษ ก'] };
  /* โซน 47 E≈716,000 → ~101.0°E · y0 1,560,000 → ~14.1°N */
  const rep = { fy: [2567, 2568], g: { G: { z: 47, x0: 716000, y0: 1560000, px: 20, r: [0, 0, 4, 1, 0, 1, 0, 1, 0, 0, 8, 3, 2, 2, 0, 1, 1, 0, 2, 2, 0, 1, 0, 1, 1, 0, 2, 3, 2, 0, 1, 1] } } };
  const B = basinBurn(rep, I, [sq(100.9, 101.1)]); assert.deepEqual(B.s.A, [[3, 2], [2, 2]]); assert.deepEqual(B.s['-'], [[0, 0], [0, 0]]);
  assert.deepEqual(basinBurn(rep, I, [sq(102, 102.2)]).s['-'], [[3, 2], [2, 2]]);
});

test('data/burn/basin.json: ยอดลุ่มหลัก = ลุ่มสาขา ทุกปีงบ และครบปีงบใน rep.json', () => {
  const rd = f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'burn', f), 'utf8')), b = rd('basin.json'), r = rd('rep.json'), s = (l, i) => Object.values(b[l]).reduce((t, v) => t + v[i][0], 0);
  assert.deepEqual(b.fy, r.fy); b.fy.forEach((f, i) => assert.equal(s('m', i), s('s', i), 'ปีงบ ' + f));
});

test('basin.json: ลุ่มหลัก 4 สาขา 17 · พื้นที่ป่ารวมสองระดับตรงกัน · ป้ายครบและอยู่ในลุ่ม', () => {
  const F = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'basin', 'basin.json'), 'utf8')).features, P = l => F.filter(f => f.properties.l === l && !f.properties.t);
  assert.equal(P('m').length, 4); assert.equal(P('s').length, 17);
  const s = l => P(l).reduce((t, f) => t + f.properties.f, 0); assert.ok(Math.abs(s('m') - s('s')) < 15, s('m') + ' / ' + s('s'));
  for (const l of ['m', 's']) for (const f of P(l)) { const t = F.find(x => x.properties.t && x.properties.l === l && x.properties.n === f.properties.n); assert.ok(t && inside(f.geometry.coordinates)(t.geometry.coordinates), f.properties.n); assert.ok(f.properties.f <= f.properties.a) }
});
