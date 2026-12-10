/* เขียนความยาวคลิปทั้งหมดลง src/clips.json (ใช้ปรับความเร็วคลิปให้พอดีฉาก) */
import { FFMPEG, ROOT } from './lib.mjs';
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const dir = path.join(ROOT, 'public/clips'), o = {};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.mp4'))) {
  const m = spawnSync(FFMPEG, ['-i', path.join(dir, f)], { encoding: 'utf8' }).stderr.match(/Duration: (\d+):(\d+):([\d.]+)/);
  if (m) o[f.replace('.mp4', '')] = +m.slice(1).reduce((a, x) => a * 60 + +x, 0).toFixed(2);
}
fs.writeFileSync(path.join(ROOT, 'src/clips.json'), JSON.stringify(o, null, 1));
console.log(o);
