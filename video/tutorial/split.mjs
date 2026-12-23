/* ตัดไฟล์เสียงบรรยายยาวไฟล์เดียว (หรือหลายไฟล์เรียงกัน) เป็นท่อนตามบทให้เอง
   node tutorial/split.mjs <ไฟล์เสียง> [ไฟล์ที่ 2 …] [--fz]
   วิธี: หาช่วงเงียบทั้งหมด แล้วเลือกจุดแบ่งชุดที่ความยาวเสียงพูดแต่ละท่อนใกล้เสียงร่างของท่อนนั้นที่สุด (ปรับตามความเร็วผู้พูด) + ชอบช่วงเงียบยาว
   ผล: <รหัส>.cut.wav ในโฟลเดอร์เสียง (ไม่ทับเสียงร่าง .wav หรือไฟล์แก้รายท่อน .mp3) */
import { spawnSync } from 'child_process'; import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url'; import { FFMPEG } from '../record/lib.mjs';
export const SR = 48000; const W = .01, MIN = .12;
export function pcm(f) {
  const r = spawnSync(FFMPEG, ['-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', '-f', 'wav', '-'], { maxBuffer: 2 ** 30 });
  if (r.status || !r.stdout.length) throw new Error('อ่านไฟล์เสียงไม่ได้: ' + f + ' ' + r.stderr);
  const w = r.stdout, b = Buffer.from(w.subarray(w.indexOf('data') + 8)); return new Int16Array(b.buffer, b.byteOffset, b.length >> 1);
}
export function wav(f, s) { const h = Buffer.alloc(44), n = s.length * 2; h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(n, 40); fs.writeFileSync(f, Buffer.concat([h, Buffer.from(s.buffer, s.byteOffset, n)])); }
export const join = L => { const n = L.reduce((a, x) => a + x.length + SR * .6, 0), o = new Int16Array(n); let p = 0; for (const x of L) { o.set(x, p); p += x.length + SR * .6; } return o; };
/* ช่วงพูด [เริ่ม, จบ] วินาที คั่นด้วยเงียบ ≥ MIN */
export function speech(s) {
  const st = SR * W, R = []; for (let i = 0; i + st <= s.length; i += st) { let q = 0; for (let k = i; k < i + st; k++) q += s[k] * s[k]; R.push(Math.sqrt(q / st)); }
  const o = [...R].sort((a, b) => a - b), hi = o[Math.floor(o.length * .95)], lo = o[Math.floor(o.length * .03)], th = Math.max(hi * .035, Math.min(lo * 2.5, hi * .12)), G = []; let a = -1, z = 0;
  R.forEach((v, i) => { if (v > th) { if (a < 0) a = i; z = i + 1; } else if (a >= 0 && i - z >= MIN / W - 1) { if (z - a > 3) G.push([a * W, z * W]); a = -1; } }); if (a >= 0) G.push([a * W, z * W]); return G;
}
const talk = G => G.reduce((a, [x, y]) => a + y - x, 0);
/* exp = เสียงพูดล้วนที่คาดของแต่ละท่อน (วิ) → ช่วงของแต่ละท่อน + ค่าต่างจากที่คาด */
export function align(G, exp, gw) {
  const N = exp.length, M = G.length; if (M < N) throw new Error(`พบช่วงพูดแค่ ${M} ช่วง แต่บทมี ${N} ท่อน — เสียงอาจไม่ครบ หรือแทบไม่มีการเว้นจังหวะ`);
  const P = [0]; G.forEach(([a, b]) => P.push(P[P.length - 1] + b - a)); const k = P[M] / exp.reduce((a, b) => a + b, 0), gap = i => i >= M ? 1 : G[i][0] - G[i - 1][1];
  const gs = G.slice(1).map((_, i) => gap(i + 1)).sort((a, b) => b - a), big = gs[Math.min(N - 2, gs.length - 1)] || .3, mid = gs[gs.length >> 1] || .1;
  /* เว้นระหว่างบรรทัดยาวกว่าเว้นในประโยคชัด = เชื่อช่วงเงียบมาก · แยกไม่ออก = เชื่อความยาวเสียงแทน */
  gw ??= big / mid >= 2.4 ? 12 : big / mid >= 1.7 ? 5 : 1.6;
  const cost = (n, i, j) => { const e = exp[n - 1] * k, d = P[j] - P[i]; return ((d - e) / (.1 * e + .25)) ** 2 - (j === M ? 0 : gw * Math.log(Math.min(1.5, gap(j) / big))); };
  const C = Array.from({ length: N + 1 }, () => new Float64Array(M + 1).fill(Infinity)), B = Array.from({ length: N + 1 }, () => new Int32Array(M + 1)); C[0][0] = 0;
  const far = (n, i, j) => P[j] - P[i] > exp[n - 1] * k * 2 + 2;
  for (let n = 1; n <= N; n++) for (let j = n; j <= M - (N - n); j++) for (let i = j - 1; i >= n - 1 && !far(n, i, j); i--) { const c = C[n - 1][i] + cost(n, i, j); if (c < C[n][j]) { C[n][j] = c; B[n][j] = i; } }
  if (!isFinite(C[N][M])) throw new Error('จับคู่เสียงกับบทไม่ได้ — ตรวจว่าเสียงตรงกับบทและครบทุกบรรทัด');
  /* ย้อนจากท้าย: ถ้าย้ายจุดแบ่งไปที่อื่นแล้วคะแนนแย่ลงแค่เล็กน้อย = ไม่แน่ใจ (m น้อย) */
  const D = Array.from({ length: N + 1 }, () => new Float64Array(M + 1).fill(Infinity)); D[N][M] = 0;
  for (let n = N; n >= 1; n--) for (let j = n; j <= M; j++) if (isFinite(D[n][j])) for (let i = j - 1; i >= n - 1 && !far(n, i, j); i--) D[n - 1][i] = Math.min(D[n - 1][i], D[n][j] + cost(n, i, j));
  const sure = (n, j) => { let m = Infinity; for (let x = 0; x <= M; x++) if (x !== j) m = Math.min(m, C[n][x] + D[n][x]); return m - C[N][M]; };
  const out = []; for (let n = N, j = M; n > 0; n--) { const i = B[n][j], e = exp[n - 1] * k; out.unshift({ a: G[i][0], b: G[j - 1][1], z: (P[j] - P[i] - e) / (.1 * e + .25), r: (P[j] - P[i]) / e, m: n < N ? sure(n, j) : 99 }); j = i; }
  return { seg: out, k, gw, ratio: big / mid };
}
export const expect = f => talk(speech(pcm(f)));
export function cut(s, seg) { return seg.map((x, i) => { const p = i ? seg[i - 1].b : 0, q = i + 1 < seg.length ? seg[i + 1].a : s.length / SR, a = Math.max((p + x.a) / 2, x.a - .06, 0), b = Math.min((x.b + q) / 2, x.b + .12), o = s.slice(Math.round(a * SR), Math.round(b * SR)), f = SR * .008; for (let t = 0; t < f && t < o.length; t++) { o[t] *= t / f; o[o.length - 1 - t] *= t / f; } return o; }); }
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { STEPS, sayOf, SET } = await import('./set.mjs'), F = process.argv.slice(2).filter(x => !x.startsWith('--')); if (!F.length) throw new Error('ใส่ไฟล์เสียงด้วย: node tutorial/split.mjs <ไฟล์เสียง> [--fz]');
  const D = STEPS.map(x => path.join(SET.voice, x.k + '.wav')), no = D.filter(f => !fs.existsSync(f)); if (no.length) throw new Error('ไม่มีเสียงร่างไว้เทียบ — รัน node tutorial/voice.mjs ก่อน');
  const s = join(F.map(pcm)), { seg, k, ratio } = align(speech(s), D.map(expect)); cut(s, seg).forEach((o, i) => wav(path.join(SET.voice, STEPS[i].k + '.cut.wav'), o));
  const T = x => `${x / 60 | 0}:${(x % 60).toFixed(1).padStart(4, '0')}`, bad = seg.map((x, i) => ({ ...x, i })).filter(x => Math.abs(x.z) > 2.5 || x.m < 3);
  console.log(`ตัดได้ ${seg.length} ท่อน จากเสียง ${T(s.length / SR)} นาที · ความยาวเสียงพูดเทียบเสียงร่าง ×${k.toFixed(2)} · การเว้นระหว่างบรรทัด${ratio >= 2.4 ? "ชัด" : ratio >= 1.7 ? "พอใช้" : "สั้น (ความแม่นลดลง ควรฟังตรวจ)"}`);
  if (bad.length) { console.log('ท่อนที่ควรฟังตรวจ (รอยต่อไม่ชัดหรือยาวผิดคาด):'); bad.forEach(x => console.log(` [${STEPS[x.i].k}] ${T(x.a)}–${T(x.b)} ×${x.r.toFixed(2)} ${sayOf(STEPS[x.i]).slice(0, 60)}`)); } else console.log('ไม่มีท่อนที่ความยาวผิดปกติ');
}
