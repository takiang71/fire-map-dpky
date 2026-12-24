/* ตรวจไฟล์ที่เรนเดอร์: เสียงพูดอยู่ตรงเวลาไหม (ค่าเหลื่อม ms ต่อช่วงพูด) และดังกว่าดนตรี/เสียงประกอบกี่ dB
   node tools/verify.mjs <วิดีโอ> */
import { pcm, SR } from '../../tutorial/split.mjs'; import fs from 'fs';
const S = JSON.parse(fs.readFileSync('tools/spoken.json')), z = pcm(process.argv[2]), [v, m, f] = ['voice', 'music', 'fx'].map(k => pcm(`assets/${k}.wav`));
const db = (x, a, b) => { let q = 0; for (let i = a * SR | 0; i < b * SR; i++) q += x[i] ** 2; return 10 * Math.log10(q / ((b - a) * SR) + 1); };
for (const [a, b] of S) { const i0 = a * SR | 0, n = Math.min(b - a, 1) * SR | 0; let best = -2, at = 0; for (let d = -4800; d <= 4800; d += 8) { let c = 0, p = 0, q = 0; for (let i = 0; i < n; i += 8) { const x = v[i0 + i], y = z[i0 + i + d] || 0; c += x * y; p += x * x; q += y * y; } c /= Math.sqrt(p * q) + 1; if (c > best) { best = c; at = d; } } console.log(`${a}–${b} เหลื่อม ${(at / SR * 1000).toFixed(1)} ms เหมือน ${best.toFixed(2)} · ดังกว่าดนตรี ${(db(v, a, b) - db(m, a, b)).toFixed(0)} dB เสียงประกอบ ${(db(v, a, b) - db(f, a, b)).toFixed(0)} dB`); }
