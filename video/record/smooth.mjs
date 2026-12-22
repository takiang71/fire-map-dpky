/* วัดความลื่นของช่วงกล้องเคลื่อน: ผลต่างภาพระหว่างเฟรมติดกัน (0 = เฟรมค้าง)
   ใช้: node record/smooth.mjs <วิดีโอ> จาก-ถึง [จาก-ถึง ...]   ค้าง = เฟรมที่ต่างน้อยกว่า 15% ของเพื่อนบ้าน · กระตุก = ต่างจากค่ากลาง 5 เฟรมเกิน 60% */
import { FFMPEG } from './lib.mjs';
import { spawnSync } from 'child_process';
const [file, ...seg] = process.argv.slice(2), W = 480, H = 270, N = W * H;
for (const s of seg) {
  const [a, b] = s.split('-').map(Number);
  const r = spawnSync(FFMPEG, ['-v', 'error', '-ss', String(a), '-i', file, '-t', String(b - a), '-vf', `scale=${W}:${H}`, '-pix_fmt', 'gray', '-c:v', 'rawvideo', '-f', 'image2pipe', '-'], { maxBuffer: 1 << 30 });
  const v = r.stdout, n = v.length / N | 0, d = [];
  /* เฉพาะกลางแผนที่ (ไม่รวมแผงขวา หัวข้อ และคำบรรยาย) */
  for (let i = 1; i < n; i++) { let t = 0, c = 0; for (let y = 60; y < 200; y += 2) for (let x = 20; x < 370; x += 2) { const p = y * W + x; t += Math.abs(v[i * N + p] - v[(i - 1) * N + p]); c++; } d.push(t / c); }
  let dup = 0, jerk = 0, mv = 0;
  d.forEach((x, i) => { const w = d.slice(Math.max(0, i - 3), i + 4), hi = Math.max(...w), m = [...w].sort((p, q) => p - q)[w.length >> 1]; if (hi < .8) return; mv++; if (x < hi * .15) dup++; else if (m > .5 && Math.abs(x - m) > m * .6) jerk++; });
  console.log(`${s}  เฟรม ${n} · เคลื่อน ${mv} · ค้าง ${dup} · กระตุก ${jerk}`);
  if (process.env.V) console.log('  ' + d.map(x => x.toFixed(1)).join(' '));
}
