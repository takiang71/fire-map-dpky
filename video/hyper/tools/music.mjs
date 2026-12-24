/* ดนตรี + เสียงประกอบของวิดีโอ "ไฟกองเดียว" — ใช้เครื่องดนตรีสังเคราะห์ชุดเดียวกับการ์ตูน (cartoon/mix.mjs) ไม่มีเพลงของผู้อื่น
   → assets/music.wav, assets/fx.wav */
import fs from 'fs';
const src = fs.readFileSync(new URL('../../cartoon/mix.mjs', import.meta.url), 'utf8').split('\n');
const pick = re => src.filter(l => re.test(l)).join('\n');
const T = JSON.parse(fs.readFileSync(new URL('./time.json', import.meta.url), 'utf8'));
const code = `const SR=44100,N=Math.ceil(T.total*SR),M=new Float32Array(N),F=new Float32Array(N);
${pick(/^let sd = /)}
${pick(/^const (add|hz|pluck|bell|bass|shake|pop|whoosh|beep|fire|hiss) = /)}
return {SR,N,M,F,add,hz,pluck,bell,bass,shake,pop,whoosh,beep,fire,hiss,rnd}`;
const { SR, N, M, F, add, hz, pluck, bell, bass, shake, pop, whoosh, beep, fire, hiss } = new Function('T', code)(T);
const BT = 60 / T.bpm, BAR = BT * 4, END = T.end;
const CH = { calm: [[57, 60, 64, 69], [53, 57, 60, 65]], rise: [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]], go: [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]] };
const MEL = [[3, null, 2, 3, null, 1, 2, null], [2, null, 1, 2, null, 0, 1, null], [3, 2, null, 3, null, 2, 1, 2], [3, null, 2, null, 1, null, 2, null]];
let bar = 0;
for (let a = 0; a < END - .05; a += BAR, bar++) {
  const m = T.mood.findLast(s => s[0] <= a + .01)[1], c = CH[m][bar % CH[m].length];
  for (let i = 0; i < 8; i++) {
    const at = a + i * BT / 2; if (at > END - .05) break;
    if (m === 'calm') pluck(at, c[i % 4], .13, 1.6);
    else { pluck(at, c[[0, 2, 1, 3, 2, 3, 1, 2][i]] + (m === 'go' ? 0 : 0), .13, 1); if (m === 'go' && i % 4 !== 2) c.forEach((n, k) => pluck(at + k * .01, n, .045, .5)); shake(at, i % 2 ? .1 : .05); }
    const q = MEL[bar % 4][i]; if (m !== 'calm' && q != null) bell(M, at, c[q] + 12, m === 'go' ? .06 : .045);
  }
  bass(a, c[0] - 12, m === 'calm' ? .12 : .2, BT * 1.7); if (m !== 'calm') bass(a + BT * 2, c[0] - 12, .16, BT * 1.4);
  if (m !== 'calm') for (let i = 0; i < 4; i++) if (m === 'go' || i % 2 === 0) add(M, a + i * BT, .16 * SR, x => .3 * Math.exp(-x * 22) * Math.sin(6.2832 * (50 * x + 5 * (1 - Math.exp(-x * 40)))));
}
[60, 64, 67, 72, 76, 84].forEach((n, i) => { pluck(END + i * .05, n, .17, 2.6); bell(M, END + i * .05, n + 12, .045, 2.2); }); bass(END, 48, .22, 2);
for (const [k, at, ...o] of T.fx) ({ pop: () => pop(at), whoosh: () => whoosh(at, ...o), beep: () => beep(at, ...o), fire: () => fire(at, ...o), hiss: () => hiss(at, ...o), bell: () => bell(F, at, ...o) })[k]();
/* เบาลงขณะมีเสียงพูด: ช่วงพูดจาก voice.wav (tools/voice.mjs) ขยายหัวท้ายและไล่ระดับ .3 วิ */
const SPK = JSON.parse(fs.readFileSync(new URL('./spoken.json', import.meta.url), 'utf8')), duck = (t, lo) => { let d = 9; for (const [a, b] of SPK) d = Math.min(d, t < a ? a - t : t > b ? t - b : 0); return lo + (1 - lo) * Math.min(1, Math.max(0, d - .1) / .4); };
const out = (f, X, g, lo) => { const b = Buffer.alloc(44 + N * 2); let pk = 0; for (const v of X) pk = Math.max(pk, Math.abs(v)); const s = Math.min(g, .85 / pk);
  b.write('RIFF'); b.writeUInt32LE(36 + N * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 2, 40);
  for (let i = 0; i < N; i++) b.writeInt16LE(Math.round(X[i] * s * duck(i / SR, lo) * Math.min(1, (N - i) / SR / .8) * 32767), 44 + i * 2);
  fs.writeFileSync(new URL('../assets/' + f, import.meta.url), b); console.log(f, 'peak', pk.toFixed(2), 'gain', s.toFixed(2)); };
out('music.wav', M, 1.1, .3); out('fx.wav', F, 1.2, .5);
