/* แนวเขตพื้นที่อนุรักษ์จริงจากบล็อก geo ใน index.html → เส้นย่อสำหรับแผนที่การ์ตูน (src/cartoon-map.json) */
import fs from 'fs';
const R = new URL('../', import.meta.url);
const h = fs.readFileSync(new URL('../index.html', R), 'utf8');
const g = JSON.parse(h.match(/<script[^>]*id="geo"[^>]*>([\s\S]*?)<\/script>/)[1]);
const W = 1000, X0 = 101.08, X1 = 103.28, Y1 = 14.66, k = W / (X1 - X0), ky = k / Math.cos(14.2 * Math.PI / 180);
const P = ([x, y]) => [(x - X0) * k, (Y1 - y) * ky];
const dp = (p, e) => { if (p.length < 3) return p; const [a, b] = [p[0], p[p.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let m = 0, i = 0; p.forEach((q, j) => { const d = L ? Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / L : Math.hypot(q[0] - a[0], q[1] - a[1]); if (d > m) { m = d; i = j; } }); return m > e ? [...dp(p.slice(0, i + 1), e).slice(0, -1), ...dp(p.slice(i), e)] : [a, b]; };
const out = g.cons.features.map(f => ({ n: f.properties.name, d: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(c => dp(c[0].map(P), 1.6)).filter(r => r.length > 4).map(r => 'M' + r.map(q => q.map(v => v.toFixed(0)).join(' ')).join('L') + 'Z').join('') }));
const stn = g.stn.features.map(f => P(f.geometry.coordinates).map(v => +v.toFixed(0)));
fs.writeFileSync(new URL('src/cartoon-map.json', R), JSON.stringify({ w: W, h: Math.round((Y1 - 13.62) * ky), areas: out, stn }));
console.log(out.map(o => o.n + ' ' + o.d.length).join('\n'), Math.round((Y1 - 13.62) * ky));
