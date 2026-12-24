/* หาเวลาของแต่ละวลี (phrases.txt) ในไฟล์อัดจริง โดยเทียบเนื้อเสียงกับเสียงร่าง voice-draft/V??.wav
   node tools/voice-cut.mjs <ไฟล์เสียง>  → tools/voice.json {วลี: เวลาเริ่ม} · เสียงไม่ตรงบท = หยุด ไม่เขียนไฟล์ */
import fs from 'fs'; import { pcm, speech, SR } from '../../tutorial/split.mjs'; import { feat, dtw } from '../../tutorial/dtw.mjs';
const L = fs.readFileSync('tools/phrases.txt', 'utf8').trim().split(/\r?\n/).map(l => [l.slice(0, 3), l.slice(4)]), s = pcm(process.argv[2]);
/* ตัดเงียบหัวท้ายเสียงร่างแล้วต่อกัน */
const R = L.map(([k]) => { const x = pcm(`voice-draft/${k}.wav`), g = speech(x); return x.slice(g[0][0] * SR, g.at(-1)[1] * SR); }), z = new Int16Array(R.reduce((a, x) => a + x.length, 0)), st = []; let p = 0; for (const x of R) { st.push(p / SR); z.set(x, p); p += x.length; }
const A = feat(z, [[0, z.length / SR]]), G = speech(s), B = feat(s, G), { map, cost, total } = dtw(A, B);
console.log('ยาว', (s.length / SR).toFixed(2), 'ความต่าง', total.toFixed(3)); if (total > .44) { console.error('หยุด: เสียงไม่ตรงบท'); process.exit(1); }
const W = .01, E = []; for (let i = 0; i + W * SR <= s.length; i += W * SR) { let q = 0; for (let k = i; k < i + W * SR; k++) q += s[k] * s[k]; E.push(20 * Math.log10(Math.sqrt(q / (W * SR)) + 1)); }
const sm = i => (E[i - 2] + E[i - 1] + E[i] + E[i + 1] + E[i + 2]) / 5 || 99, out = {};
L.forEach(([k, t], i) => {
  const j = A.T.findIndex(x => x >= st[i] - .001), raw = B.T[map[j]]; let v = raw, how = '~';
  const g = G.map(x => x[0]).filter(x => Math.abs(x - raw) < .4).sort((a, b) => Math.abs(a - raw) - Math.abs(b - raw))[0];
  if (g != null) { v = g; how = 'เงียบ'; } else { let m = 999, c = Math.round(raw / W); for (let q = c - 25; q <= c + 25; q++) { const e = sm(q) + Math.abs(q - c) * .15; if (e < m) { m = e; v = q * W; } } how = 'เบาสุด ' + m.toFixed(0) + 'dB'; }
  const e = i + 1 < L.length ? A.T.findIndex(x => x >= st[i + 1] - .001) : A.n; let c = 0; for (let q = j; q < e; q++) c += cost[q];
  out[k] = +v.toFixed(2); console.log(k, v.toFixed(2), `(ดิบ ${raw.toFixed(2)} ${how}) ต่าง ${(c / (e - j)).toFixed(2)}`, t);
});
out.end = +G.at(-1)[1].toFixed(2); out.quiet = G.slice(1).map((g, i) => [+G[i][1].toFixed(2), +g[0].toFixed(2)]); fs.writeFileSync('tools/voice.json', JSON.stringify(out)); console.log('เงียบ', JSON.stringify(out.quiet), 'จบ', out.end);
