/* จับคู่เนื้อเสียงสองผู้พูดที่อ่านบทเดียวกัน (MFCC + DTW) → จุดแบ่งท่อนในเสียงจริง ไม่ต้องพึ่งการเว้นจังหวะ */
const HOP = .03, N = 512, MEL = 26, CEP = 13;
const R = 16000, win = Float64Array.from({ length: 400 }, (_, i) => .54 - .46 * Math.cos(2 * Math.PI * i / 399));
const mel = f => 2595 * Math.log10(1 + f / 700), inv = m => 700 * (10 ** (m / 2595) - 1), E = Array.from({ length: MEL + 2 }, (_, i) => inv(mel(80) + (mel(7000) - mel(80)) * i / (MEL + 1)) * N / R);
const cs = new Float64Array(N / 2), sn = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = Math.sin(2 * Math.PI * i / N); }
function fft(x, y) { for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [x[i], x[j]] = [x[j], x[i]]; [y[i], y[j]] = [y[j], y[i]]; } } for (let l = 2; l <= N; l <<= 1) { const h = l >> 1, s = N / l; for (let i = 0; i < N; i += l) for (let k = 0; k < h; k++) { const c = cs[k * s], d = -sn[k * s], a = i + k, b = a + h, u = x[b] * c - y[b] * d, v = x[b] * d + y[b] * c; x[b] = x[a] - u; y[b] = y[a] - v; x[a] += u; y[a] += v; } } }
/* s48 = Int16 48 kHz · G = ช่วงพูด → เฟรมเฉพาะช่วงพูด {t, f} (ตัดช่วงเงียบทิ้ง) */
export function feat(s48, G) {
  const n = s48.length / 3 | 0, s = new Float64Array(n); for (let i = 1; i < n; i++) s[i] = (s48[i * 3] + s48[i * 3 - 1] + s48[i * 3 + 1]) / 98304; const T = [], F = [], x = new Float64Array(N), y = new Float64Array(N);
  for (const [a, b] of G) for (let t = a; t < b; t += HOP) { const o = Math.round(t * R) - 200; x.fill(0); y.fill(0); for (let i = 0; i < 400; i++) { const p = o + i; if (p > 0 && p < n) x[i] = (s[p] - .97 * s[p - 1]) * win[i]; } fft(x, y);
    const L = new Float64Array(MEL); for (let m = 0; m < MEL; m++) { let q = 0; for (let k = Math.ceil(E[m]); k < E[m + 2]; k++) q += (x[k] * x[k] + y[k] * y[k]) * (k < E[m + 1] ? (k - E[m]) / (E[m + 1] - E[m]) : (E[m + 2] - k) / (E[m + 2] - E[m + 1])); L[m] = Math.log(q + 1e-9); }
    const c = new Float64Array(CEP); for (let i = 0; i < CEP; i++) for (let m = 0; m < MEL; m++) c[i] += L[m] * Math.cos(Math.PI * i * (m + .5) / MEL); T.push(t); F.push(c); }
  const mu = new Float64Array(CEP), v = new Float64Array(CEP); F.forEach(c => c.forEach((z, i) => mu[i] += z / F.length)); F.forEach(c => c.forEach((z, i) => v[i] += (z - mu[i]) ** 2 / F.length));
  const Z = F.map(c => c.map((z, i) => (z - mu[i]) / Math.sqrt(v[i]))), D = CEP * 2, out = new Float32Array(F.length * D);
  Z.forEach((c, i) => { const p = Z[Math.max(0, i - 2)], q = Z[Math.min(Z.length - 1, i + 2)]; let e = 0; for (let k = 0; k < CEP; k++) { const w = k ? 1 : .5; out[i * D + k] = c[k] * w; out[i * D + CEP + k] = (q[k] - p[k]) * .5 * w; } for (let k = 0; k < D; k++) e += out[i * D + k] ** 2; e = Math.sqrt(e) || 1; for (let k = 0; k < D; k++) out[i * D + k] /= e; });
  return { T, F: out, n: F.length, D };
}
/* A = อ้างอิง (เสียงร่างต่อกัน) · B = เสียงจริง → map[i] = เฟรมของ B ที่ตรงกับเฟรม i ของ A, cost[i] = ระยะ (0 เหมือน – 1 ไม่เกี่ยวกัน) */
export function dtw(A, B, pen = .15) {
  const n = A.n, m = B.n, D = A.D, P = new Uint8Array(n * m), pr = new Float32Array(m), cu = new Float32Array(m), dist = (i, j) => { let q = 0; const a = i * D, b = j * D; for (let k = 0; k < D; k++) q += A.F[a + k] * B.F[b + k]; return 1 - q; };
  for (let i = 0; i < n; i++) { for (let j = 0; j < m; j++) { const d = dist(i, j); let b, w = 0; if (!i && !j) b = 0; else { const x = i && j ? pr[j - 1] : Infinity, y = i ? pr[j] + pen + d * .5 : Infinity, z = j ? cu[j - 1] + pen + d * .5 : Infinity; b = x; if (y < b) { b = y; w = 1; } if (z < b) { b = z; w = 2; } if (w) b -= d * .5; } cu[j] = b + d; P[i * m + j] = w; } pr.set(cu); }
  const map = new Int32Array(n), cost = new Float32Array(n), run = new Int32Array(n); let i = n - 1, j = m - 1; for (;;) { map[i] = j; cost[i] = dist(i, j); run[i]++; if (!i && !j) break; const w = P[i * m + j]; if (w !== 1) j--; if (w !== 2) i--; }
  return { map, cost, run, total: pr[m - 1] / (n + m) };
}
