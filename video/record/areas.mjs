/* ตรวจป้ายชื่อพื้นที่อนุรักษ์ในฉากผืนป่า (src/areas.json) กับแนวเขตจริง: ปลายเส้นอยู่ในพื้นที่ถูกแห่ง · ป้ายไม่ทับแนวเขต · มุมกล้องเดียวกับ pbOpen() */
import fs from 'fs';
const A = JSON.parse(fs.readFileSync('src/areas.json')), g = JSON.parse(fs.readFileSync('../index.html', 'utf8').match(/<script[^>]*id="geo"[^>]*>([\s\S]*?)<\/script>/)[1]).cons;
const Z = 512 * 2 ** 8.82, X = l => (l + 180) / 360, Y = a => (1 - Math.asinh(Math.tan(a * Math.PI / 180)) / Math.PI) / 2, px = ([o, a]) => [960 + (X(o) - X(101.97)) * Z, 540 + (Y(a) - Y(14.12)) * Z];
const P = g.features.map(f => ({ n: f.properties.name, r: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat().map(r => r.map(px)) }));
const inn = (p, r) => r.reduce((c, q) => { for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i][1] > p[1] !== q[j][1] > p[1] && p[0] < (q[j][0] - q[i][0]) * (p[1] - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; }, false);
let bad = 0;
for (const a of A) {
  const at = P.filter(p => inn(a.to, p.r)).map(p => p.n), [x, y, w] = a.box, h = 60, hit = new Set();
  for (let i = 0; i <= w; i += 5) for (let j = 0; j <= h; j += 5) P.forEach(p => inn([x + i, y + j], p.r) && hit.add(p.n));
  const cross = new Set(); for (let t = 0; t < 1; t += .01) P.forEach(p => p.n !== a.name && inn([0, 1].map(k => a.from[k] + (a.to[k] - a.from[k]) * t), p.r) && cross.add(p.n));
  const ok = at.length === 1 && at[0] === a.name && !hit.size && !cross.size; bad += !ok; console.log(ok ? '✅' : '❌', a.name, '· ปลายเส้นใน:', at.join(',') || '-', '· ป้ายทับ:', [...hit].join(',') || '-', '· เส้นผ่าน:', [...cross].join(',') || '-');
}
process.exitCode = bad ? 1 : 0;
