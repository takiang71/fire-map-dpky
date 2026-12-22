/* ช่วงเงียบสั้น (≥0.1 วิ) ในไฟล์เสียง ใช้หาเวลาเริ่มคำ: node record/gaps.mjs <ไฟล์เสียงหรือวิดีโอ> [เงียบขั้นต่ำ วิ] */
import { FFMPEG } from './lib.mjs';
import { spawnSync } from 'child_process';
const [file, min = 0.1] = process.argv.slice(2), SR = 8000, W = 0.02;
const w = spawnSync(FFMPEG, ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', '-f', 'wav', '-'], { maxBuffer: 1 << 28 }).stdout;
const b = w.subarray(w.indexOf('data') + 8), n = b.length >> 1, step = SR * W, rms = [];
for (let i = 0; i + step <= n; i += step) { let s = 0; for (let k = 0; k < step; k++) { const v = b.readInt16LE((i + k) * 2) / 32768; s += v * v; } rms.push(Math.sqrt(s / step)); }
const th = Math.max(...rms) * 0.04, out = []; let q = 0;
[...rms, 1].forEach((v, i) => { if (v <= th) q++; else { if (q * W >= +min - 1e-9) out.push(`${((i - q) * W).toFixed(2)}-${(i * W).toFixed(2)}`); q = 0; } });
console.log((n / SR).toFixed(2), 'วิ · เงียบ', out.join('  '));
