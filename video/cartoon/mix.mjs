/* เสียงของการ์ตูน: รวมเสียงพูด (public/cartoon/C?-?.wav|mp3) + ดนตรีและเสียงประกอบที่สังเคราะห์เอง (ไม่มีลิขสิทธิ์ภายนอก)
   → public/cartoon/mix.wav (มีเสียงพูด) · mix-music.wav (ดนตรีอย่างเดียว) · src/cartoon-time.json (เวลาฉาก/ท่อนพูด)
   เปลี่ยนเสียงพูด: วางไฟล์ C1-1.mp3 … แทน .wav แล้วรันใหม่ เวลาฉากปรับตามเสียงเอง */
import { spawnSync } from 'child_process';
import fs from 'fs';
import { fileURLToPath } from 'url';
const R = fileURLToPath(new URL('../', import.meta.url)), SR = 44100, D = R + 'public/cartoon/';
const FF = R + 'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe';
const S = JSON.parse(fs.readFileSync(R + 'cartoon/script.json', 'utf8')).scenes;
/* keep = ใช้แค่กี่วลีแรกของไฟล์เสียง (ตัดท้ายทิ้ง) — อัดเสียงใหม่ตรงบทแล้วให้ลบ keep ออกจาก script.json */
const load = (id, keep) => {
  const f = [D + id + '.mp3', D + id + '.wav'].find(p => fs.existsSync(p)); if (!f) throw Error('ไม่มีเสียง ' + id);
  const b = spawnSync(FF, ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', '-f', 'wav', '-'], { maxBuffer: 1 << 28 }).stdout, o = b.indexOf('data') + 8;
  const a = new Float32Array((b.length - o) >> 1); for (let i = 0; i < a.length; i++) a[i] = b.readInt16LE(o + i * 2) / 32768;
  let s = 0, e = a.length - 1; while (s < e && Math.abs(a[s]) < .01) s++; while (e > s && Math.abs(a[e]) < .01) e--;
  const c = a.slice(Math.max(0, s - 900), e + 2600);
  /* ความดังเฉลี่ยช่วงที่พูดเท่ากันทุกท่อน + หาช่วงคำ (เว้น ≥0.24 วิ) ให้ปากและภาพขึ้นตรงคำ */
  const W = 882, R = []; for (let i = 0; i + W <= c.length; i += W) { let q = 0; for (let j = 0; j < W; j++) q += c[i + j] ** 2; R.push(Math.sqrt(q / W)); }
  const th = Math.max(...R) * .04, L = R.filter(v => v > th), rms = Math.sqrt(L.reduce((q, v) => q + v * v, 0) / L.length), p = []; let st = -1, z = 0;
  R.forEach((v, i) => { if (v > th) { if (st < 0) st = i; z = i; } else if (st >= 0 && i - z >= 12) { p.push([st, z + 1]); st = -1; } }); if (st >= 0) p.push([st, z + 1]);
  if (keep && p.length > keep) { const e = Math.round((p[keep - 1][1] + p[keep][0]) / 2 * W); p.length = keep; for (let i = e - 1300; i < e; i++) c[i] *= (e - i) / 1300; return { a: c.slice(0, e).map(v => v * .155 / rms), p: p.map(q => q.map(v => v * W / SR)) }; }
  return { a: c.map(v => v * .155 / rms), p: p.map(q => q.map(v => v * W / SR)) };
};
/* เวลา */
let t = 0; const V = [], T = S.map((sc, k) => {
  let u = k ? 1.0 : 1.5; const seg = sc.segs.map((g, i) => { const { a, p } = load(sc.id + '-' + (i + 1), g.keep), d = a.length / SR, x = { t: g.t, a: +u.toFixed(2), b: +(u + d).toFixed(2), p: p.map(q => q.map(v => +(u + v).toFixed(2))) }; if (g.t2) { x.t2 = g.t2; x.t2a = x.p[Math.min(g.t2at, x.p.length - 1)][0]; } /* กล่องคำพูดที่ 2 ขึ้นที่วลี t2at */ if (g.cue) x.cue = g.cue.map(v => +(x.p[0][0] + v).toFixed(2)); /* เวลาเริ่มคำที่วัดเอง (วินาทีนับจากเริ่มพูด) เมื่อเสียงไม่เว้นวรรค */ V.push([t + u, a]); u += d + .5; return x; });
  const len = Math.round((u - .5 + sc.tail) * 30) / 30, r = { id: sc.id, mood: sc.mood, at: +t.toFixed(4), len: +len.toFixed(4), seg }; t += len; return r;
});
fs.writeFileSync(R + 'src/cartoon-time.json', JSON.stringify({ total: +t.toFixed(3), scenes: T }, null, 1));
const N = Math.ceil(t * SR), M = new Float32Array(N), F = new Float32Array(N), VO = new Float32Array(N);
let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647 * 2 - 1;
const add = (B, at, n, fn) => { const o = Math.round(at * SR); for (let i = 0; i < n && o + i < N; i++) if (o + i >= 0) B[o + i] += fn(i / SR, i); };
const hz = m => 440 * 2 ** ((m - 69) / 12);
/* สายดีด (Karplus-Strong) */
const pluck = (at, m, g, d = 1.4) => { const L = Math.round(SR / hz(m)), b = Float32Array.from({ length: L }, rnd); for (let k = 0; k < 2; k++) for (let i = 0; i < L; i++) b[i] = (b[i] + b[(i + 1) % L]) / 2; let p = 0; add(M, at, d * SR, (x) => { const v = b[p], q = (p + 1) % L; b[p] = (v + b[q]) * .4975; p = q; return v * g * Math.min(1, (d - x) * 8); }); };
const bell = (B, at, m, g, d = .9) => add(B, at, d * SR, x => g * Math.exp(-x * 5) * (Math.sin(6.2832 * hz(m) * x) + .3 * Math.exp(-x * 9) * Math.sin(6.2832 * hz(m) * 4 * x)) * Math.min(1, x * 400));
const bass = (at, m, g, d) => add(M, at, d * SR, x => g * Math.min(1, x * 80) * Math.min(1, (d - x) * 20) * (Math.sin(6.2832 * hz(m) * x) + .25 * Math.sin(12.566 * hz(m) * x)));
const shake = (at, g) => { let l = 0; add(M, at, .07 * SR, x => { const n = rnd(), h = n - l; l = n; return h * g * Math.exp(-x * 60); }); };
const BT = 60 / 116, BAR = BT * 4;
const CH = { happy: [[60, 64, 67, 72], [67, 71, 74, 79], [69, 72, 76, 81], [65, 69, 72, 77]], danger: [[57, 60, 64, 69], [53, 57, 60, 65], [50, 57, 62, 65], [52, 56, 59, 64]], action: [[60, 64, 67, 72], [65, 69, 72, 77], [67, 71, 74, 79], [67, 71, 74, 77]] };
const MEL = [[0, 2, 3, null, 2, 3, 1, null], [3, null, 2, 1, 2, null, null, null], [0, null, 2, 3, null, 2, 1, 2], [3, 2, 1, null, 0, null, null, null]];
const END = t - 2.6; let bar = 0;
for (let a = 0; a < END; a += BAR, bar++) {
  const m = T.findLast(s => s.at <= a + BAR / 2).mood, c = CH[m][bar % 4], dg = m === 'danger';
  for (let i = 0; i < 8; i++) { const at = a + i * BT / 2; if (at > END) break;
    if (dg) { if (i % 2 === 0) pluck(at, c[(i / 2) % 4] - 12, .2, .5); }
    else { const dn = i % 2 === 0; if (i !== 4) c.forEach((n, k) => pluck(at + (dn ? k : 3 - k) * .012, n, dn ? .095 : .06, .8)); shake(at, dn ? .05 : .09); }
    const q = MEL[bar % 4][i]; if (!dg && q != null) bell(M, at, c[q] + 12, m === 'action' ? .06 : .05); }
  const r = c[0] - 24 + (c[0] < 60 ? 12 : 0); bass(a, r, .2, BT * 1.3); bass(a + BT * 2, dg ? r : r + 7, .17, BT * 1.2);
  if (m === 'action') for (let i = 0; i < 4; i++) add(M, a + i * BT, .16 * SR, x => .3 * Math.exp(-x * 22) * Math.sin(6.2832 * (50 * x + 5 * (1 - Math.exp(-x * 40)))));
}
[60, 64, 67, 72, 76, 84].forEach((n, i) => { pluck(END + i * .05, n, .16, 2.3); bell(M, END + i * .05, n + 12, .04, 2); });
/* เสียงประกอบ */
const pop = at => add(F, at, .12 * SR, x => .22 * Math.exp(-x * 30) * Math.sin(6.2832 * (380 * x + 1800 * x * x)));
const whoosh = (at, g = .16, d = .7) => { let l = 0; add(F, at, d * SR, x => { const e = Math.sin(Math.PI * x / d) ** 2; l += (rnd() - l) * (.04 + .22 * e); return l * g * e * 2.2; }); };
const beep = (at, m) => add(F, at, .13 * SR, x => .1 * Math.sin(6.2832 * hz(m) * x) * Math.min(1, x * 200) * Math.min(1, (.13 - x) * 60));
const fire = (at, d, g) => { let l = 0; add(F, at, d * SR, x => { l += (rnd() - l) * .06; const c = Math.abs(rnd()) > .9994 ? rnd() * 3 : 0; return (l * .6 + c * .2) * g * Math.min(1, x * 3, (d - x) * 3); }); };
const hiss = (at, d, g) => { let l = 0; add(F, at, d * SR, x => { const n = rnd(); l += (n - l) * .5; return (n - l) * g * Math.min(1, x * 5, (d - x) * 3); }); };
const E = Object.fromEntries(T.map(s => [s.id, s])), A = (id, i) => E[id].at + E[id].seg[i].a;
T.forEach((s, i) => { if (i) whoosh(s.at - .4); s.seg.forEach(g => pop(s.at + g.a - .12)); });
/* เสียงงวง */
add(F, .75, .55 * SR, x => { const f = 330 + 260 * Math.sin(Math.PI * x / .55), p = 6.2832 * f * x; return .07 * Math.sin(Math.PI * x / .55) * (Math.sin(p) + .5 * Math.sin(2 * p) + .4 * Math.sin(3 * p)); });
fire(E.C2.at + 1, E.C2.len - 1, .5); fire(E.C7.at + 3, A('C7', 1) - E.C7.at - 1.6, .4);
[0, .16, .32].forEach(d => beep(A('C3', 1) + d, 88)); [0, 1.6, 3.2].forEach(d => beep(E.C3.at + 1.2 + d, 81));
for (let i = 0; i < 7; i++) bell(F, E.C4.at + (i < 4 ? 1.4 + i * .28 : E.C4.seg[0].p.at(-1)[0] + .1 + (i - 4) * .3), 84 + [0, 2, 4, 7, 9, 12, 14][i], .07, .4);
pop(A('C4', 1) + .25); [0, .14].forEach(d => bell(F, E.C6.at + 1.15 + d, d ? 88 : 83, .2, .7));
whoosh(A('C5', 0) + .2, .2, 2.4); const WIN = E.C7.at + E.C7.seg[1].p.at(-1)[0]; hiss(A('C7', 1) - 1.4, WIN - A('C7', 1) + 1.4, .1); [72, 76, 79, 84].forEach((n, i) => bell(F, WIN + .1 + i * .09, n + 12, .1));
for (let i = 0; i < 9; i++) bell(F, E.C8.at + 1.1 + i * .16, 72 + [0, 2, 4, 5, 7, 9, 11, 12, 14, 16][i], .06, .3);
V.forEach(([at, a]) => { const o = Math.round(at * SR); for (let i = 0; i < a.length && o + i < N; i++) VO[o + i] += a[i]; });
/* ลดดนตรีขณะพูด */
const duck = new Float32Array(N).fill(1); { let g = 1; const on = new Uint8Array(N); V.forEach(([at, a]) => on.fill(1, Math.max(0, Math.round((at - .15) * SR)), Math.min(N, Math.round((at + .1) * SR) + a.length))); for (let i = 0; i < N; i++) { g += ((on[i] ? .42 : 1) - g) * .00008; duck[i] = g; } }
const out = (f, fn) => { const x = Float32Array.from({ length: N }, (_, i) => fn(i)); let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); const b = Buffer.alloc(44 + N * 2);
  b.write('RIFF'); b.writeUInt32LE(36 + N * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 2, 40);
  const lim = v => Math.abs(v) < .7 ? v : Math.sign(v) * (.7 + .28 * Math.tanh((Math.abs(v) - .7) / .28)); for (let i = 0; i < N; i++) b.writeInt16LE(Math.round(lim(x[i]) * 32767), 44 + i * 2); fs.writeFileSync(D + f, b); console.log(f, 'พีคก่อนลิมิต', pk.toFixed(2)); };
out('mix.wav', i => VO[i] * .85 + M[i] * .5 * duck[i] + F[i] * .7); out('mix-music.wav', i => M[i] * .8 + F[i] * .8);
console.log('รวม', t.toFixed(1), 'วิ'); T.forEach(s => console.log(s.id, s.at.toFixed(1), s.len.toFixed(1), s.seg.map(g => g.a + '–' + g.b).join('  ')));
