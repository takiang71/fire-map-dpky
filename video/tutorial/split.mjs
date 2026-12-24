/* ตัดไฟล์เสียงบรรยายยาว (ไฟล์เดียวหรือหลายไฟล์เรียงกัน) เป็นท่อนตามบทให้เอง
   node tutorial/split.mjs <ไฟล์เสียง> [ไฟล์ที่ 2 …] [--ch 1-6] [--fz]     (--ch = ไฟล์นี้มีเฉพาะบทไหน · 0 = เริ่มต้น · บทที่ 1 รวมช่วงเริ่มต้นให้)
   --only c4,f7 = ไฟล์นี้มีเฉพาะท่อนเหล่านี้ (แก้บางประโยค) เรียงตามบท
   วิธี: เทียบเนื้อเสียงกับเสียงร่างที่อ่านบทเดียวกัน (dtw.mjs) → รู้ว่าท่อนไหนอยู่ตรงไหน แล้วขยับไปช่วงเงียบที่ใกล้สุด · เสียงผิดบท = หยุด ไม่เขียนไฟล์
   ผล: <รหัส>.cut.wav ในโฟลเดอร์เสียง (ไม่ทับเสียงร่าง .wav หรือไฟล์แก้รายท่อน .mp3) */
import { spawnSync } from 'child_process'; import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url'; import { FFMPEG } from '../record/lib.mjs'; import { feat, dtw } from './dtw.mjs';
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
/* ref = เสียงร่างของแต่ละท่อน (Int16) · s = เสียงจริง → {seg:[{a,b,c,off}], total} · c ใกล้ .6 = ตรงบท, .77 ขึ้นไป = คนละเนื้อหา · off = ระยะที่ขยับไปหาช่วงเงียบ */
export function align(ref, s) {
  const z = new Int16Array(ref.reduce((a, x) => a + x.length, 0)), GG = [], end = []; let p = 0;
  for (const x of ref) { z.set(x, p); speech(x).forEach(([a, b]) => GG.push([a + p / SR, b + p / SR])); p += x.length; end.push(p / SR); }
  const G = speech(s), A = feat(z, GG), B = feat(s, G), { map, cost, total } = dtw(A, B), E = []; let i = 0; for (const e of end) { while (i < A.n && A.T[i] < e) i++; E.push(i); }
  const Q = G.slice(1).map((g, j) => [G[j][1], g[0]]), seg = []; let a = G[0][0], off = 0;
  E.forEach((e, n) => {
    const f = n ? E[n - 1] : 0; let c = 0; for (let q = f; q < e; q++) c += cost[q]; c /= e - f; if (n === E.length - 1) { seg.push({ a, b: G[G.length - 1][1], c, off: 0 }); return; }
    const u = B.T[map[e - 1]], v = B.T[map[e]], d = g => Math.max(0, g[0] - v, u - g[1]), g = Q.filter(g => g[0] > a).reduce((x, y) => d(y) - .3 * Math.min(1, y[1] - y[0]) < d(x) - .3 * Math.min(1, x[1] - x[0]) ? y : x); seg.push({ a, b: g[0], c, off: d(g), gap: g[1] - g[0] }); a = g[1];
  });
  return { seg, total };
}
export function cut(s, seg) { return seg.map((x, i) => { const p = i ? seg[i - 1].b : 0, q = i + 1 < seg.length ? seg[i + 1].a : s.length / SR, a = Math.max((p + x.a) / 2, x.a - .06, 0), b = Math.min((x.b + q) / 2, x.b + .12), o = s.slice(Math.round(a * SR), Math.round(b * SR)), f = SR * .008; for (let t = 0; t < f && t < o.length; t++) { o[t] *= t / f; o[o.length - 1 - t] *= t / f; } return o; }); }
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { STEPS, CH, sayOf, SET, ARGV } = await import("./set.mjs"), ci = ARGV.indexOf("--ch"), oi = ARGV.indexOf("--only"), F = ARGV.filter((x, i) => !x.startsWith("--") && (ci < 0 || i !== ci + 1) && (oi < 0 || i !== oi + 1)); if (!F.length) throw new Error("ใส่ไฟล์เสียงด้วย: node tutorial/split.mjs <ไฟล์เสียง> [--ch 1-6] [--fz]");
  let [c0, c1] = ci < 0 ? [0, 99] : ARGV[ci + 1].split("-").map(Number); c1 ??= c0; if (c0 === 1) c0 = 0;
  const K = new Set(oi >= 0 ? ARGV[oi + 1].split(",") : CH.filter(c => +c.id >= c0 && +c.id <= c1).flatMap(c => ["T" + c.id, ...c.parts.flatMap(p => p.steps.map(s => s.k))])), S = STEPS.filter(x => K.has(x.k)), D = S.map(x => path.join(SET.voice, x.k + ".wav"));
  if (D.some(f => !fs.existsSync(f))) throw new Error("ไม่มีเสียงร่างไว้เทียบ — รัน node tutorial/voice.mjs ก่อน");
  const s = join(F.map(pcm)), { seg, total } = align(D.map(pcm), s), T = x => `${x / 60 | 0}:${(x % 60).toFixed(1).padStart(4, "0")}`;
  console.log(`${S.length} ท่อน เสียง ${T(s.length / SR)} นาที · ความต่างของเนื้อเสียง ${total.toFixed(3)} (ตรงบท ≈ .30–.40)`);
  if (total > .44) { console.error("หยุด: เสียงไม่ตรงกับบทช่วงนี้ (ผิดวิดีโอ ผิดบท หรือขาด/สลับท่อน) — ไม่ได้เขียนไฟล์"); process.exit(1); }
  cut(s, seg).forEach((o, i) => wav(path.join(SET.voice, S[i].k + ".cut.wav"), o));
  const bad = seg.map((x, i) => ({ ...x, i })).filter(x => x.c > .77 || x.off > .3 || x.gap < .2);
  if (bad.length) { console.log("ท่อนที่ควรฟังตรวจ:"); bad.forEach(x => console.log(` [${S[x.i].k}] ${T(x.a)}–${T(x.b)} ต่าง ${x.c.toFixed(2)} ขยับ ${x.off.toFixed(2)} เว้นหลัง ${(x.gap ?? 0).toFixed(2)} · ${sayOf(S[x.i]).slice(0, 60)}`)); } else console.log("รอยต่อทุกจุดตรงช่วงเงียบ");
}
