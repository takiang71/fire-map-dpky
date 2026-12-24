/* สร้างภาพประกอบแบบกระดาษตัด: ชั้นป่า 2 ช่วงเวลา (assets/f-*.svg) และแผนที่มองจากฟ้า (assets/top.svg จากพิกัดจอจริงใน shot.json) */
import fs from 'fs';
const H = new URL('../', import.meta.url), W = (f, s) => fs.writeFileSync(new URL('assets/' + f, H), s);
let sd = 11; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, r = (a, b) => a + (b - a) * R(), n = v => +v.toFixed(1);
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
/* ไม้ยืนต้นสูงเรือนยอดเป็นชั้น (ป่าเขตร้อน ไม่ใช่สน) */
const cone = (x, y, h, c, d) => { let s = `<path d="M${n(x - h * .03)} ${n(y)}L${n(x - h * .014)} ${n(y - h * .9)}h${n(h * .028)}L${n(x + h * .03)} ${n(y)}z" fill="${d}"/>`;
  for (const [k, o, w, q] of [[.62, -.15, .2, .085], [.74, .14, .22, .095], [.93, 0, .3, .13]]) { const X = x + o * h, Y = y - h * k; s += `<ellipse cx="${n(X)}" cy="${n(Y)}" rx="${n(w * h)}" ry="${n(q * h)}" fill="${c}"/><path d="M${n(X - w * h)} ${n(Y)}A${n(w * h)} ${n(q * h)} 0 0 0 ${n(X + w * h)} ${n(Y)}A${n(w * h)} ${n(q * h * .45)} 0 0 1 ${n(X - w * h)} ${n(Y)}Z" fill="${d}" opacity=".5"/>`; } return s; };
const round = (x, y, h, c, d) => { const q = h * .3, cy = y - h * .66; return `<path d="M${n(x - h * .035)} ${n(y)}L${n(x - h * .02)} ${n(y - h * .5)}h${n(h * .04)}L${n(x + h * .035)} ${n(y)}z" fill="${d}"/><ellipse cx="${n(x)}" cy="${n(cy)}" rx="${n(q * 1.05)}" ry="${n(q)}" fill="${c}"/><ellipse cx="${n(x - q * .55)}" cy="${n(cy + q * .35)}" rx="${n(q * .62)}" ry="${n(q * .55)}" fill="${c}"/><path d="M${n(x + q * .2)} ${n(cy - q * .9)}A${n(q)} ${n(q)} 0 0 1 ${n(x + q * .3)} ${n(cy + q * .95)}A${n(q * 1.3)} ${n(q * 1.3)} 0 0 0 ${n(x + q * .2)} ${n(cy - q * .9)}Z" fill="${d}" opacity=".5"/>`; };
const L = [ /* ฐานสันเขา, ความสูงคลื่น, ความสูงต้นไม้, ระยะห่าง */
  { y: 560, a: 70, h: 34, g: 17, f: .0031, p: 1.1 }, { y: 650, a: 55, h: 58, g: 29, f: .0037, p: 3.4 }, { y: 770, a: 34, h: 104, g: 54, f: .0029, p: 5.2 }, { y: 1000, a: 26, h: 210, g: 112, f: .0033, p: .4 }];
const PAL = { dusk: { sky: '#f7cf98', sun: '#fbe6bd', c: ['#cf9a78', '#93836a', '#4c6a57', '#274a3f'], k: '#17302b' }, day: { sky: '#cfe8e6', sun: '#fff3cf', c: ['#a3cbb4', '#6fae8a', '#3f8c66', '#1f6249'], k: '#0f3a2c' } };
for (const [nm, P] of Object.entries(PAL)) {
  W(`f-${nm}-0.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2400 1300"><rect width="2400" height="1300" fill="${P.sky}"/><circle cx="700" cy="420" r="250" fill="${P.sun}" opacity=".55"/><circle cx="700" cy="420" r="170" fill="${P.sun}"/></svg>`);
  L.forEach((l, i) => { sd = 101 + i * 977; const Y = x => l.y + l.a * Math.sin(x * l.f + l.p) + l.a * .45 * Math.sin(x * l.f * 2.3 + l.p * 2), c = P.c[i], d = mix(c, P.k, .38), hi = mix(c, '#ffffff', .1);
    let t = '', g = `M0 1300L0 ${n(Y(0))}`; for (let x = 0; x <= 2400; x += 40) g += `L${x} ${n(Y(x))}`;
    const rows = i < 2 ? 3 : i === 2 ? 3 : 1;
    let body = ''; for (let q = 0; q < rows; q++) for (let x = -20 + q * l.g * .5; x < 2420; x += l.g * r(.75, 1.25)) { const y = Y(x) + q * l.h * .75 + r(0, l.h * .15);
      if (i === 2 && Math.abs(x - 1420) < 150 - q * 8) continue; if (i === 3 && Math.abs(x - 1420) < 330) continue;
      const h = l.h * r(.75, 1.2); body += (R() < .55 ? round : cone)(x, y + 6, h, R() < .3 ? hi : c, d); }
    const under = i < 3 ? `<path d="${g}L2400 1300Z" fill="${c}"/>` : `<path d="${g}L2400 1300Z" fill="${c}"/>`;
    W(`f-${nm}-${i + 1}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2400 1300"><defs><filter id="s" x="-2%" y="-10%" width="104%" height="120%"><feDropShadow dx="0" dy="-5" stdDeviation="6" flood-color="${P.k}" flood-opacity=".28"/></filter></defs><g filter="url(#s)">${under}${body}</g></svg>`); });
}
/* แผนที่มองจากฟ้า */
const S = JSON.parse(fs.readFileSync(new URL('tools/shot.json', H), 'utf8')); sd = 5;
const D = S.areas.map(a => a.r.map(q => 'M' + q.filter((p, i) => i % 2 === 0 || q.length < 60).map(p => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z').join(''));
const inP = (x, y, q) => { let k = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) k = !k; return k; };
let tr = ''; const all = S.areas.flatMap(a => a.r);
for (let y = 200; y < 760; y += 13) for (let x = 520; x < 1900; x += 15) { const X = x + r(-6, 6), Y = y + r(-5, 5); if (all.some(q => inP(X, Y, q))) { const z = r(5, 9.5); tr += `<circle cx="${n(X)}" cy="${n(Y)}" r="${n(z)}" fill="${['#2f7d58', '#3a8f66', '#27704e', '#4a9c71'][Math.floor(R() * 4)]}"/>`; } }
const field = Array.from({ length: 90 }, () => { const x = r(-60, 1920), y = r(-60, 1080), w = r(90, 260), h = r(60, 150); return `<path d="M${n(x)} ${n(y)}l${n(w)} ${n(r(-24, 24))}l${n(r(-20, 20))} ${n(h)}l${n(-w)} ${n(r(-20, 20))}z" fill="${['#ecdcb4', '#e2cf9f', '#d9d3a0', '#efe3c4', '#cfd2a0'][Math.floor(R() * 5)]}"/>`; }).join('');
W('top.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080"><defs><filter id="s" x="-5%" y="-10%" width="110%" height="125%"><feDropShadow dx="6" dy="12" stdDeviation="9" flood-color="#4a4420" flood-opacity=".42"/></filter></defs><rect width="1920" height="1080" fill="#e7d9b2"/>${field}<g filter="url(#s)">${D.map(d => `<path d="${d}" fill="#1f5e43" stroke="#17513a" stroke-width="5" stroke-linejoin="round"/>`).join('')}</g>${tr}</svg>`);
W('outline.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">${D.map(d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`).join('')}</svg>`);
console.log(fs.readdirSync(new URL('assets/', H)).filter(f => /svg/.test(f)).map(f => f + ' ' + (fs.statSync(new URL('assets/' + f, H)).size / 1024 | 0) + 'KB').join(', '));
