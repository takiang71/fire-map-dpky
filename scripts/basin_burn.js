#!/usr/bin/env node
// พื้นที่เผาไหม้รายลุ่มน้ำรายปีงบ (19 ธ.ค. 69 ผู้ใช้สั่ง): data/burn/rep.json (นับพิกเซลละครั้งต่อปีงบ) × data/basin/basin.json → data/burn/basin.json
//   {fy:[…], m|s:{รหัสลุ่ม:[[ไร่ทั้งหมด, ไร่ในส่วนดงใหญ่] ต่อปีงบ]}} รหัส "-" = นอกลุ่มน้ำที่แสดง · ไม่นับพื้นที่เฝ้าระวังพิเศษ (จปร.)
//   ปีงบที่มีชุดราย 7 วัน (b4) ใช้ b4 อย่างเดียว = ยอดเดียวกับการ์ด/ชั้นพื้นที่เผาไหม้ · ปีงบ 2567 มีแต่ชุดรายเดือน/รายฤดู (c) จึงใช้ c
//   burn_rep.js เรียกต่อท้ายทุกรอบ sync · รันเดี่ยว: node scripts/basin_burn.js
'use strict';
const fs = require('fs'), path = require('path'), D = path.join(__dirname, '..', 'data');
const { ras } = require('./build_basin'), { utm47 } = require('./import_river25'), { writeSafe, RAI, isWA } = require('./lib/tamroypao');
/* กติกาดงใหญ่ชุดเดียวกับ dyAS ในหน้าเว็บ */
const dyAS = (ar, st) => /ดงใหญ่/.test(ar || '') || ((!ar || ar === 'นอกพื้นที่อนุรักษ์') && /ดงใหญ่/.test(st || ''));
function basinBurn(rep, I, B, g = 0.0005) {
  const w = { x: 100.8, y: 13.2, g, W: Math.round(2.6 / g), H: Math.round(2 / g) }, n = rep.fy.length, out = { fy: rep.fy };
  let b4 = 0; for (const k in rep.g) for (let r = rep.g[k].r, i = 4; i < r.length; i += 8) b4 |= r[i];
  for (const l of ['m', 's']) {
    const L = B.filter(f => f.properties.l === l && !f.properties.t), m = ras(L.map(f => f.geometry.coordinates.flat()), w), N = {}, at = c => N[c] || (N[c] = Array.from({ length: n }, () => [0, 0]));
    L.forEach(f => at(f.properties.c)); at('-');
    for (const k in rep.g) { const o = rep.g[k], r = o.r; let y = 0, le = 0;
      for (let i = 0; i < r.length; i += 8) { let x; if (r[i]) { y += r[i]; x = r[i + 1] } else x = le + r[i + 1]; le = x + r[i + 2];
        const st = I.st[r[i + 6]]; if (isWA(st)) continue; const dy = dyAS(I.ar[r[i + 5]], st);
        for (let j = x; j < le; j++) { const [lo, la] = utm47(o.x0 + (j + 0.5) * o.px, o.y0 - (y + 0.5) * o.px), cx = Math.floor((lo + (o.z - 47) * 6 - w.x) / g), cy = Math.floor((la - w.y) / g), b = cx < 0 || cy < 0 || cx >= w.W || cy >= w.H ? -1 : m[cy * w.W + cx], q = at(b < 0 ? '-' : L[b].properties.c);
          for (let f = 0; f < n; f++) if (r[i + (b4 >> f & 1 ? 4 : 3)] >> f & 1) { q[f][0]++; if (dy) q[f][1]++ } } } }
    for (const c in N) N[c] = N[c].map(v => v.map(z => z * RAI)); out[l] = N;
  }
  return out;
}
function build() {
  const rd = f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), j = basinBurn(rd('burn/rep.json'), rd('burn/index.json'), rd('basin/basin.json').features);
  writeSafe(path.join(D, 'burn', 'basin.json'), JSON.stringify(j)); console.log('พื้นที่เผาไหม้รายลุ่มน้ำ:', j.fy.map((f, i) => f + ' ' + Math.round(Object.values(j.s).reduce((t, v) => t + v[i][0], 0)) + ' ไร่').join(' · '));
}
module.exports = { basinBurn, build, dyAS };
if (require.main === module) build();
