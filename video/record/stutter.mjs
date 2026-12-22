/* หาช่วงสะดุดทั้งไฟล์: ภาพขยับเป็นจังหวะสลับกับเฟรมค้าง ≥3 ครั้งติดกัน (ถ่ายไม่ทัน) — node record/stutter.mjs <วิดีโอ> */
import { FFMPEG } from './lib.mjs';
import { spawn } from 'child_process';
const W = 320, H = 180, N = W * H, d = [];
const c = spawn(FFMPEG, ['-v', 'error', '-i', process.argv[2], '-vf', `scale=${W}:${H}`, '-pix_fmt', 'gray', '-c:v', 'rawvideo', '-f', 'image2pipe', '-']);
let buf = Buffer.alloc(0), prev = null;
c.stdout.on('data', x => { buf = Buffer.concat([buf, x]); while (buf.length >= N) { const f = Buffer.from(buf.subarray(0, N)); buf = buf.subarray(N); if (prev) { let t = 0, k = 0; for (let y = 30; y < 140; y += 2) for (let i = 14; i < 245; i += 2) { t += Math.abs(f[y * W + i] - prev[y * W + i]); k++; } d.push(t / k); } prev = f; } });
c.on('close', () => {
  const big = d.map((v, i) => [i + 1, v]).filter(([, v]) => v > 1.2), run = []; let cur = [];
  const flush = () => { if (cur.length >= 3) run.push(cur); cur = []; };
  for (const [i, v] of big) { const g = cur.length ? i - cur.at(-1) : 0; if (cur.length && (g < 2 || g > 15)) flush(); cur.push(i); } flush();
  console.log(process.argv[2].split(/[\\/]/).pop(), d.length + 1, 'เฟรม ·', run.length ? run.map(r => `${(r[0] / 30).toFixed(1)}–${(r.at(-1) / 30).toFixed(1)} วิ (${r.length} จังหวะ)`).join(' · ') : 'ไม่พบช่วงสะดุด');
});
