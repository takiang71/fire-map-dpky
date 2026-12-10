/* ดึงภาพตัวอย่างจากคลิปเป็นไฟล์แยก: node record/peek.mjs R1 [จำนวนภาพ=4]
   (ffmpeg ของ Remotion ไม่มีฟิลเตอร์ fps/select/tile จึงใช้ -ss ทีละภาพ) */
import { FFMPEG, ROOT } from './lib.mjs';
import { spawnSync } from 'child_process';
import path from 'path';
const n = process.argv[2], k = +(process.argv[3] || 4);
const f = path.join(ROOT, 'public/clips', n + '.mp4');
const d = +spawnSync(FFMPEG, ['-i', f], { encoding: 'utf8' }).stderr.match(/Duration: (\d+):(\d+):([\d.]+)/).slice(1).reduce((a, x) => a * 60 + +x, 0);
for (let i = 0; i < k; i++) {
  const t = (d * (i + .5) / k).toFixed(2), out = path.join(ROOT, 'record', `${n}-${i}.jpg`);
  const r = spawnSync(FFMPEG, ['-y', '-loglevel', 'error', '-ss', t, '-i', f, '-frames:v', '1', '-vf', 'scale=960:-1', out]);
  console.log(r.status ? String(r.stderr) : `${out} @${t}s`);
}
